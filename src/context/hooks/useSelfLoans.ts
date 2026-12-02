"use client";

import { useState } from "react";
import {
  Asset,
  CashflowTransaction,
  CashflowUnit,
  SelfLoan,
  SelfLoanPayment,
  SelfLoanTargetBank,
  Wallet,
} from "@/types";
import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { applyAssetLoanDisbursement, applyAssetLoanRepayment } from "@/lib/utils";
import { MonthPeriodData } from "../types";

interface UseSelfLoansOptions {
  assets: Asset[];
  updateAsset: (id: string, asset: Partial<Asset>) => Promise<{ success: boolean; message?: string }>;
  cashflowUnits: CashflowUnit[];
  wallets: Wallet[];
  applyWalletDelta?: (walletId: string, delta: number) => void;
  transactions: CashflowTransaction[];
  addTransaction: (
    tx: Omit<CashflowTransaction, "id" | "created_at">,
    options?: { markSettled?: boolean }
  ) => void;
  updateTransaction: (
    txId: string,
    data: Partial<Omit<CashflowTransaction, "id" | "created_at">>,
    options?: { markSettled?: boolean }
  ) => void;
  deleteTransaction: (txId: string) => void;
  currentMonthData: MonthPeriodData;
  updateBankBalance: (bcaBalance: number, jagoBalance: number) => void;
  broadcastSync: (payload: Record<string, unknown>) => void;
}

function resolveLoanIncomeUnitId(cashflowUnits: CashflowUnit[]): string | null {
  const incomeUnits = cashflowUnits.filter((u) => u.unit_type === "INCOME" && u.is_active);
  const preferred = incomeUnits.find((u) =>
    /self-loan|pinjaman|lainnya/i.test(u.name)
  );
  return preferred?.id || incomeUnits[0]?.id || null;
}

function resolveLoanWalletId(targetBank: SelfLoanTargetBank, wallets: Wallet[]): string {
  if (targetBank === "JAGO") {
    const jago = wallets.find(
      (w) => w.is_active && w.is_operational && w.name.toLowerCase().includes("jago")
    );
    return jago?.id || "w-jago-main";
  }
  return "w-bca";
}

function findLinkedLoanTransaction(
  loan: SelfLoan,
  transactions: CashflowTransaction[]
): CashflowTransaction | undefined {
  const expectedNote = `Self-Loan: ${loan.title}`;
  return (
    transactions.find(
      (t) => t.tag === "Self-Loan" && t.notes === expectedNote && t.date === loan.loan_date
    ) ||
    transactions.find(
      (t) =>
        t.tag === "Self-Loan" &&
        t.date === loan.loan_date &&
        t.amount === loan.principal_amount
    )
  );
}

const isMissingSelfLoansTableError = (err: { code?: string; message?: string }) =>
  err.code === "42P01" ||
  err.code === "PGRST205" ||
  Boolean(
    err.message &&
      (err.message.includes("self_loans") ||
        err.message.includes("self_loan_payments") ||
        err.message.includes("schema cache") ||
        err.message.includes("does not exist"))
  );

function formatSelfLoanDbError(
  err: { code?: string; message?: string },
  fallbackPrefix: string
): string {
  if (isMissingSelfLoansTableError(err)) {
    return "Tabel self_loans / self_loan_payments belum ada di Supabase. Jalankan supabase/self_loans_upgrade.sql di SQL Editor terlebih dahulu.";
  }
  return `${fallbackPrefix}: ${err.message || "Error tidak diketahui"}`;
}

export function useSelfLoans({
  assets,
  updateAsset,
  cashflowUnits,
  wallets,
  applyWalletDelta,
  transactions,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  currentMonthData,
  updateBankBalance,
  broadcastSync,
}: UseSelfLoansOptions) {
  const [selfLoans, setSelfLoans] = useState<SelfLoan[]>([]);
  const [selfLoanPayments, setSelfLoanPayments] = useState<SelfLoanPayment[]>([]);

  const createSelfLoan = async (input: {
    asset_id: string;
    title: string;
    principal_amount: number;
    target_bank: SelfLoanTargetBank;
    loan_date: string;
    due_date?: string;
    notes?: string;
  }): Promise<{ success: boolean; message?: string }> => {
    const cleanTitle = input.title.trim();
    const amount = Math.round(Number(input.principal_amount) || 0);

    if (!cleanTitle) {
      return { success: false, message: "Nama/keperluan Self-Loan tidak boleh kosong." };
    }
    if (amount <= 0) {
      return { success: false, message: "Nominal pinjaman harus lebih besar dari Rp 0." };
    }

    const asset = assets.find((a) => a.id === input.asset_id);
    if (!asset) {
      return { success: false, message: "Aset sumber tidak ditemukan." };
    }
    if (asset.is_external) {
      return {
        success: false,
        message: "Aset eksternal (seperti BPJS TK) tidak dapat dicairkan langsung menjadi Self-Loan.",
      };
    }
    if (amount > asset.total_value) {
      return {
        success: false,
        message: `Nominal pinjaman melebihi nilai aset '${asset.name}' yang tersedia.`,
      };
    }

    const { patch, unitsSold } = applyAssetLoanDisbursement(asset, amount);
    const nowIso = new Date().toISOString();
    const newLoan: SelfLoan = {
      id: `loan-${Date.now()}`,
      asset_id: asset.id,
      asset_name: asset.name,
      title: cleanTitle,
      principal_amount: amount,
      paid_amount: 0,
      remaining_amount: amount,
      disbursed_units: unitsSold,
      returned_units: unitsSold !== undefined ? 0 : undefined,
      target_bank: input.target_bank,
      status: "ACTIVE",
      loan_date: input.loan_date,
      due_date: input.due_date?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      created_at: nowIso,
    };

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from("self_loans").insert({
          id: newLoan.id,
          asset_id: newLoan.asset_id,
          asset_name: newLoan.asset_name,
          title: newLoan.title,
          principal_amount: newLoan.principal_amount,
          paid_amount: 0,
          remaining_amount: newLoan.remaining_amount,
          disbursed_units: newLoan.disbursed_units ?? null,
          returned_units: newLoan.returned_units ?? null,
          target_bank: newLoan.target_bank,
          status: newLoan.status,
          loan_date: newLoan.loan_date,
          due_date: newLoan.due_date || null,
          notes: newLoan.notes || null,
          created_at: nowIso,
        });

        if (error) {
          return {
            success: false,
            message: formatSelfLoanDbError(error, "Gagal menyimpan Self-Loan ke database"),
          };
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Gagal menghubungi server";
        return { success: false, message: `Koneksi database bermasalah: ${msg}` };
      }
    }

    // 1. Cut asset value (and grams if unit-based)
    const assetRes = await updateAsset(asset.id, patch);
    if (!assetRes.success) {
      return assetRes;
    }

    // 2. Record as INCOME transaction & credit operational wallet/bank balance
    const incomeUnitId = resolveLoanIncomeUnitId(cashflowUnits);
    const walletId = resolveLoanWalletId(input.target_bank, wallets);
    if (incomeUnitId) {
      addTransaction({
        period_id: input.loan_date.slice(0, 7),
        cashflow_unit_id: incomeUnitId,
        amount,
        date: input.loan_date,
        notes: `Self-Loan: ${cleanTitle}`,
        tag: "Self-Loan",
        wallet_id: walletId,
      });
      if (input.target_bank === "JAGO") {
        updateBankBalance(
          currentMonthData.real_bca_balance || 0,
          (currentMonthData.real_jago_balance || 0) + amount
        );
      }
    } else {
      const nextBca =
        (currentMonthData.real_bca_balance || 0) + (input.target_bank === "BCA" ? amount : 0);
      const nextJago =
        (currentMonthData.real_jago_balance || 0) + (input.target_bank === "JAGO" ? amount : 0);
      updateBankBalance(nextBca, nextJago);
    }

    setSelfLoans((prev) => [newLoan, ...prev]);
    broadcastSync({ type: "SELF_LOAN_CHANGED" });
    return { success: true };
  };

  const updateSelfLoan = async (
    id: string,
    input: {
      title: string;
      principal_amount: number;
      target_bank: SelfLoanTargetBank;
      loan_date: string;
      due_date?: string;
      notes?: string;
    }
  ): Promise<{ success: boolean; message?: string }> => {
    const oldLoan = selfLoans.find((l) => l.id === id);
    if (!oldLoan) {
      return { success: false, message: "Data Self-Loan tidak ditemukan." };
    }

    const cleanTitle = input.title.trim();
    const amount = Math.round(Number(input.principal_amount) || 0);
    if (!cleanTitle) {
      return { success: false, message: "Nama/keperluan Self-Loan tidak boleh kosong." };
    }
    if (amount <= 0) {
      return { success: false, message: "Nominal pinjaman harus lebih besar dari Rp 0." };
    }
    if (amount < oldLoan.paid_amount) {
      return {
        success: false,
        message: `Nominal pokok tidak boleh lebih kecil dari yang sudah dicicil (${oldLoan.paid_amount.toLocaleString("id-ID")}).`,
      };
    }

    const deltaPrincipal = amount - oldLoan.principal_amount;
    const asset = assets.find((a) => a.id === oldLoan.asset_id);
    if (deltaPrincipal > 0 && asset && deltaPrincipal > asset.total_value) {
      return {
        success: false,
        message: `Tambahan pinjaman melebihi nilai aset '${asset.name}' yang tersedia.`,
      };
    }

    let nextDisbursedUnits = oldLoan.disbursed_units;
    let assetPatch: Partial<Asset> | null = null;
    if (asset && deltaPrincipal !== 0) {
      if (deltaPrincipal > 0) {
        const res = applyAssetLoanDisbursement(asset, deltaPrincipal);
        assetPatch = res.patch;
        if (res.unitsSold !== undefined) {
          nextDisbursedUnits = Number(((oldLoan.disbursed_units || 0) + res.unitsSold).toFixed(4));
        }
      } else {
        const res = applyAssetLoanRepayment(asset, Math.abs(deltaPrincipal));
        assetPatch = res.patch;
        if (res.unitsRestored !== undefined && oldLoan.disbursed_units !== undefined) {
          nextDisbursedUnits = Math.max(
            0,
            Number((oldLoan.disbursed_units - res.unitsRestored).toFixed(4))
          );
        }
      }
    }

    const newRemaining = Math.max(0, amount - oldLoan.paid_amount);
    const newStatus = newRemaining === 0 ? "PAID" : "ACTIVE";
    const updatedLoan: SelfLoan = {
      ...oldLoan,
      title: cleanTitle,
      principal_amount: amount,
      remaining_amount: newRemaining,
      disbursed_units: nextDisbursedUnits,
      target_bank: input.target_bank,
      status: newStatus,
      loan_date: input.loan_date,
      due_date: input.due_date?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
    };

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase
          .from("self_loans")
          .update({
            title: updatedLoan.title,
            principal_amount: updatedLoan.principal_amount,
            remaining_amount: updatedLoan.remaining_amount,
            disbursed_units: updatedLoan.disbursed_units ?? null,
            target_bank: updatedLoan.target_bank,
            status: updatedLoan.status,
            loan_date: updatedLoan.loan_date,
            due_date: updatedLoan.due_date || null,
            notes: updatedLoan.notes || null,
          })
          .eq("id", id);

        if (error) {
          return {
            success: false,
            message: formatSelfLoanDbError(error, "Gagal memperbarui Self-Loan di database"),
          };
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Gagal menghubungi server";
        return { success: false, message: `Koneksi database bermasalah: ${msg}` };
      }
    }

    if (asset && assetPatch) {
      const assetRes = await updateAsset(asset.id, assetPatch);
      if (!assetRes.success) return assetRes;
    }

    // Sync linked transaction
    const linkedTx = findLinkedLoanTransaction(oldLoan, transactions);
    const newWalletId = resolveLoanWalletId(input.target_bank, wallets);
    const incomeUnitId = resolveLoanIncomeUnitId(cashflowUnits);
    if (linkedTx) {
      updateTransaction(linkedTx.id, {
        period_id: input.loan_date.slice(0, 7),
        amount,
        date: input.loan_date,
        notes: `Self-Loan: ${cleanTitle}`,
        tag: "Self-Loan",
        wallet_id: newWalletId,
      });
    } else if (incomeUnitId) {
      addTransaction({
        period_id: input.loan_date.slice(0, 7),
        cashflow_unit_id: incomeUnitId,
        amount,
        date: input.loan_date,
        notes: `Self-Loan: ${cleanTitle}`,
        tag: "Self-Loan",
        wallet_id: newWalletId,
      });
    }

    // Sync JAGO period field if JAGO was involved
    if (oldLoan.target_bank === "JAGO" || input.target_bank === "JAGO") {
      const revertOldJago = oldLoan.target_bank === "JAGO" ? -oldLoan.principal_amount : 0;
      const applyNewJago = input.target_bank === "JAGO" ? amount : 0;
      updateBankBalance(
        currentMonthData.real_bca_balance || 0,
        Math.max(0, (currentMonthData.real_jago_balance || 0) + revertOldJago + applyNewJago)
      );
    }

    setSelfLoans((prev) => prev.map((l) => (l.id === id ? updatedLoan : l)));
    broadcastSync({ type: "SELF_LOAN_CHANGED" });
    return { success: true };
  };

  const repaySelfLoan = async (input: {
    loan_id: string;
    amount: number;
    source_bank: SelfLoanTargetBank;
    payment_date: string;
    notes?: string;
  }): Promise<{ success: boolean; message?: string }> => {
    const loan = selfLoans.find((l) => l.id === input.loan_id);
    if (!loan) {
      return { success: false, message: "Data Self-Loan tidak ditemukan." };
    }
    if (loan.status === "PAID" || loan.remaining_amount <= 0) {
      return { success: false, message: "Pinjaman ini sudah lunas." };
    }

    const amount = Math.round(Number(input.amount) || 0);
    if (amount <= 0) {
      return { success: false, message: "Nominal cicilan harus lebih besar dari Rp 0." };
    }
    if (amount > loan.remaining_amount) {
      return {
        success: false,
        message: "Nominal cicilan tidak boleh melebihi sisa utang pokok.",
      };
    }

    const asset = assets.find((a) => a.id === loan.asset_id);
    const repaymentResult = asset ? applyAssetLoanRepayment(asset, amount) : null;
    const unitsRestored = repaymentResult?.unitsRestored;

    const newPaid = loan.paid_amount + amount;
    const newRemaining = Math.max(0, loan.principal_amount - newPaid);
    const newStatus = newRemaining === 0 ? "PAID" : "ACTIVE";
    const newReturnedUnits =
      loan.disbursed_units !== undefined
        ? Number(((loan.returned_units || 0) + (unitsRestored || 0)).toFixed(4))
        : undefined;

    const nowIso = new Date().toISOString();
    const newPayment: SelfLoanPayment = {
      id: `slp-${Date.now()}`,
      loan_id: loan.id,
      amount,
      units_restored: unitsRestored,
      source_bank: input.source_bank,
      payment_date: input.payment_date,
      notes: input.notes?.trim() || undefined,
      created_at: nowIso,
    };

    if (isSupabaseConfigured) {
      try {
        const { error: payErr } = await supabase.from("self_loan_payments").insert({
          id: newPayment.id,
          loan_id: newPayment.loan_id,
          amount: newPayment.amount,
          units_restored: newPayment.units_restored ?? null,
          source_bank: newPayment.source_bank,
          payment_date: newPayment.payment_date,
          notes: newPayment.notes || null,
          created_at: nowIso,
        });

        if (payErr) {
          return {
            success: false,
            message: formatSelfLoanDbError(payErr, "Gagal mencatat pembayaran cicilan ke database"),
          };
        }

        const { error: loanErr } = await supabase
          .from("self_loans")
          .update({
            paid_amount: newPaid,
            remaining_amount: newRemaining,
            returned_units: newReturnedUnits ?? null,
            status: newStatus,
          })
          .eq("id", loan.id);

        if (loanErr) {
          return {
            success: false,
            message: formatSelfLoanDbError(loanErr, "Gagal memperbarui status pinjaman di database"),
          };
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Gagal menghubungi server";
        return { success: false, message: `Koneksi database bermasalah: ${msg}` };
      }
    }

    // 1. Restore value/grams to source asset if it still exists
    if (asset && repaymentResult) {
      const assetRes = await updateAsset(asset.id, repaymentResult.patch);
      if (!assetRes.success) return assetRes;
    }

    // 2. Deduct operational wallet & bank balance for active month
    const sourceWalletId = resolveLoanWalletId(input.source_bank, wallets);
    if (applyWalletDelta) {
      applyWalletDelta(sourceWalletId, -amount);
    }
    const nextBca =
      (currentMonthData.real_bca_balance || 0) - (input.source_bank === "BCA" ? amount : 0);
    const nextJago =
      (currentMonthData.real_jago_balance || 0) - (input.source_bank === "JAGO" ? amount : 0);
    updateBankBalance(nextBca, nextJago);

    setSelfLoanPayments((prev) => [newPayment, ...prev]);
    setSelfLoans((prev) =>
      prev.map((l) =>
        l.id === loan.id
          ? {
              ...l,
              paid_amount: newPaid,
              remaining_amount: newRemaining,
              returned_units: newReturnedUnits,
              status: newStatus,
            }
          : l
      )
    );
    broadcastSync({ type: "SELF_LOAN_CHANGED" });
    return { success: true };
  };

  const deleteSelfLoan = async (
    id: string
  ): Promise<{ success: boolean; message?: string }> => {
    const loan = selfLoans.find((l) => l.id === id);
    if (!loan) {
      return { success: false, message: "Data Self-Loan tidak ditemukan." };
    }

    if (isSupabaseConfigured) {
      try {
        await supabase.from("self_loan_payments").delete().eq("loan_id", id);
        const { error } = await supabase.from("self_loans").delete().eq("id", id);
        if (error) {
          return {
            success: false,
            message: formatSelfLoanDbError(error, "Gagal menghapus riwayat Self-Loan dari database"),
          };
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Gagal menghubungi server";
        return { success: false, message: `Koneksi database bermasalah: ${msg}` };
      }
    }

    // Revert asset & linked transaction if loan still has unpaid principal
    if (loan.remaining_amount > 0) {
      const asset = assets.find((a) => a.id === loan.asset_id);
      if (asset) {
        const { patch } = applyAssetLoanRepayment(asset, loan.remaining_amount);
        await updateAsset(asset.id, patch);
      }
    }

    const linkedTx = findLinkedLoanTransaction(loan, transactions);
    if (linkedTx) {
      deleteTransaction(linkedTx.id);
    }

    if (loan.remaining_amount > 0 && loan.target_bank === "JAGO") {
      updateBankBalance(
        currentMonthData.real_bca_balance || 0,
        Math.max(0, (currentMonthData.real_jago_balance || 0) - loan.remaining_amount)
      );
    }

    setSelfLoans((prev) => prev.filter((l) => l.id !== id));
    setSelfLoanPayments((prev) => prev.filter((p) => p.loan_id !== id));
    broadcastSync({ type: "SELF_LOAN_CHANGED" });
    return { success: true };
  };

  return {
    selfLoans,
    setSelfLoans,
    selfLoanPayments,
    setSelfLoanPayments,
    createSelfLoan,
    updateSelfLoan,
    repaySelfLoan,
    deleteSelfLoan,
  };
}

