"use client";

import React from "react";
import { Eye, EyeOff, Plus, ArrowRight, Wallet as WalletIcon, AlertTriangle, CheckCircle2 } from "lucide-react";
import { BudgetPeriodItem, CashflowUnit, Wallet } from "@/types";

interface HomeMobileTabProps {
  wallets: Wallet[];
  isBalanceHidden: boolean;
  toggleHideBalance: () => void;
  maskNominal: (amount: number, hideSymbol?: boolean) => string;
  onOpenBankModal: () => void;
  cashflowMetrics: {
    totalIncome: number;
    realizedSum: number;
    outcomeCount: number;
    sisaAnggaran: number;
    realTotalCash: number;
  };
  budgetItems: BudgetPeriodItem[];
  cashflowUnits: CashflowUnit[];
  onToggleItemRealized: (itemId: string) => void;
}

export const HomeMobileTab: React.FC<HomeMobileTabProps> = ({
  wallets,
  isBalanceHidden,
  toggleHideBalance,
  maskNominal,
  onOpenBankModal,
  cashflowMetrics,
  budgetItems,
  cashflowUnits,
  onToggleItemRealized,
}) => {
  const activeWallets = wallets.filter((w) => w.is_active);
  const spendPct =
    cashflowMetrics.totalIncome > 0
      ? Math.round((cashflowMetrics.realizedSum / cashflowMetrics.totalIncome) * 100)
      : 0;
  const isOverbudget = cashflowMetrics.sisaAnggaran < 0;

  const { pendingItems, overItems } = React.useMemo(() => {
    const pending: Array<{
      item: BudgetPeriodItem;
      name: string;
      category?: string;
      spent: number;
      pct: number;
    }> = [];
    const over: Array<{
      item: BudgetPeriodItem;
      name: string;
      category?: string;
      spent: number;
      overAmount: number;
    }> = [];

    budgetItems.forEach((item) => {
      const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") return;

      const spent = item.realization_amount ?? item.projection_amount ?? 0;
      const budget = item.budget_amount;
      const isOver = (budget > 0 && spent > budget) || (budget === 0 && spent > 0);
      const isDone = Boolean(item.is_realized) || (budget > 0 && spent >= budget);

      if (isOver) {
        over.push({
          item,
          name: unit?.name || "Cashflow Item",
          category: unit?.category,
          spent,
          overAmount: spent - budget,
        });
      } else if (!isDone) {
        const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
        pending.push({
          item,
          name: unit?.name || "Cashflow Item",
          category: unit?.category,
          spent,
          pct,
        });
      }
    });

    over.sort((a, b) => b.overAmount - a.overAmount);
    return { pendingItems: pending, overItems: over };
  }, [budgetItems, cashflowUnits]);

  return (
    <div className="space-y-4">
      {/* Greeting */}
      <div className="px-0.5">
        <h2 className="text-xl font-extrabold text-[#131B2E] tracking-tight">
          Halo, Dar 👋
        </h2>
        <p className="text-xs text-[#464555]">Ringkasan finansial & cashflow bulan ini</p>
      </div>

      {/* 1. TOTAL SALDO AKUN + MULTI-WALLET GRID */}
      <div className="bg-[#FFFFFF] rounded-3xl p-5 border border-[#E2E7FF] shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#F2F3FF] text-[#3525CD] flex items-center justify-center">
              <WalletIcon className="w-3.5 h-3.5" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#464555]">
              Total Saldo Akun
            </span>
            <span className="text-[10px] font-bold bg-[#EAEDFF] text-[#3525CD] px-2 py-0.5 rounded-full">
              {activeWallets.length} Akun
            </span>
          </div>
          <button
            type="button"
            onClick={toggleHideBalance}
            className="p-1.5 rounded-full bg-[#F2F3FF] text-[#464555] hover:text-[#131B2E] cursor-pointer"
            aria-label="Toggle saldo"
          >
            {isBalanceHidden ? <EyeOff className="w-4 h-4 text-[#3525CD]" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <div>
          <h3 className="text-2xl font-extrabold text-[#131B2E] tracking-tight">
            {maskNominal(cashflowMetrics.realTotalCash)}
          </h3>
          <span className="text-[11px] font-semibold text-[#006E4B] inline-flex items-center gap-1.5 mt-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#006E4B]" />
            Total Kas Likuid Siap Pakai
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {activeWallets.map((w) => {
            const dotColor =
              w.wallet_group === "BANK"
                ? "bg-[#4F46E5]"
                : w.wallet_group === "EWALLET"
                ? "bg-[#006E4B]"
                : "bg-[#464555]";
            const badgeCls =
              w.wallet_group === "BANK"
                ? "bg-[#E2DFFF] text-[#3323CC]"
                : w.wallet_group === "EWALLET"
                ? "bg-[#6FFBBF]/60 text-[#005236]"
                : "bg-[#EAEDFF] text-[#464555]";

            return (
              <button
                key={w.id}
                type="button"
                onClick={onOpenBankModal}
                className="text-left p-3 rounded-2xl bg-[#F2F3FF]/70 hover:bg-[#EAEDFF] transition space-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#131B2E] truncate">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                    <span className="truncate">{w.name}</span>
                  </span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${badgeCls}`}>
                    {w.wallet_group}
                  </span>
                </div>
                <span className="text-sm font-extrabold text-[#131B2E] block">
                  {maskNominal(w.balance)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t border-[#EAEDFF] flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onOpenBankModal}
            className="font-bold text-[#3525CD] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Update / Transfer Saldo</span>
          </button>
          <button
            type="button"
            onClick={onOpenBankModal}
            className="text-[11px] font-semibold text-[#464555] inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Kelola</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* 2. CASHFLOW UNIT SUMMARY */}
      <div className="bg-[#FFFFFF] rounded-3xl p-5 border border-[#E2E7FF] shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-extrabold text-[#131B2E]">Cashflow Unit</span>
          <span
            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
              isOverbudget
                ? "bg-[#FFDAD6] text-[#93000A]"
                : "bg-[#6FFBME]/60 bg-[#6FFBBF]/60 text-[#005236]"
            }`}
          >
            {isOverbudget && <AlertTriangle className="w-3 h-3" />}
            {isOverbudget ? "Overbudget" : "Aman"}
          </span>
        </div>

        <div className="bg-[#F2F3FF]/70 rounded-2xl p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-[#464555] block">Total Budget</span>
            <span className="text-sm font-extrabold text-[#131B2E]">
              {maskNominal(cashflowMetrics.totalIncome)}
            </span>
          </div>
          <span
            className={`text-sm font-extrabold ${
              isOverbudget ? "text-[#BA1A1A]" : "text-[#3525CD]"
            }`}
          >
            {spendPct}%
          </span>
        </div>

        <div className="h-2 w-full bg-[#EAEDFF] rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOverbudget
                ? "bg-gradient-to-r from-[#3525CD] to-[#BA1A1A]"
                : "bg-gradient-to-r from-[#3525CD] to-[#00687A]"
            }`}
            style={{ width: `${Math.min(100, spendPct)}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span className="text-[#464555]">
            Terpakai: <strong className="text-[#131B2E]">{maskNominal(cashflowMetrics.realizedSum)}</strong>
          </span>
          <span className={isOverbudget ? "text-[#BA1A1A] font-bold" : "text-[#006E4B] font-bold"}>
            Sisa Budget: {maskNominal(cashflowMetrics.sisaAnggaran)}
          </span>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <span className="text-[10px] font-semibold bg-[#F2F3FF] text-[#464555] px-2.5 py-1 rounded-full">
            {cashflowMetrics.outcomeCount} Transaksi Dicatat
          </span>
        </div>
      </div>

      {/* 3. POS / CATEGORY BELUM DONE */}
      <div className="bg-[#FFFFFF] rounded-3xl p-5 border border-[#E2E7FF] shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#131B2E]">Belum Done</h3>
            <p className="text-[11px] text-[#464555]">
              Pos budget yang belum 100% / belum ditandai selesai
            </p>
          </div>
          <span className="text-[10px] font-bold bg-[#EAEDFF] text-[#3525CD] px-2.5 py-1 rounded-full shrink-0">
            {pendingItems.length} Pos
          </span>
        </div>

        {pendingItems.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#6FFBBF]/25 text-[#005236] text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Semua pos budget bulan ini sudah done!</span>
          </div>
        ) : (
          <div className="space-y-2">
            {pendingItems.map(({ item, name, category, spent, pct }) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-[#F2F3FF]/70 border border-[#E2E7FF]/80 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-[#131B2E] truncate block">
                      {name}
                    </span>
                    <span className="text-[10px] text-[#464555]">
                      {maskNominal(spent)} / {maskNominal(item.budget_amount)} ({pct}%)
                      {category ? ` • ${category}` : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleItemRealized(item.id)}
                    className="px-2.5 py-1.5 rounded-full bg-[#FFFFFF] hover:bg-[#6FFBBF]/40 border border-[#C7C4D8] hover:border-[#006E4B]/40 text-[#006E4B] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
                    title="Tandai selesai walau belum 100%"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Done</span>
                  </button>
                </div>
                <div className="h-1.5 w-full bg-[#EAEDFF] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#3525CD] rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. POS / CATEGORY OVERBUDGET */}
      <div className="bg-[#FFFFFF] rounded-3xl p-5 border border-[#E2E7FF] shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#131B2E]">Over Budget</h3>
            <p className="text-[11px] text-[#464555]">
              Pos yang realisasinya melewati batas budget
            </p>
          </div>
          <span
            className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
              overItems.length > 0
                ? "bg-[#FFDAD6] text-[#93000A]"
                : "bg-[#6FFBBF]/40 text-[#005236]"
            }`}
          >
            {overItems.length > 0 ? `${overItems.length} Pos` : "Aman"}
          </span>
        </div>

        {overItems.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#6FFBBF]/25 text-[#005236] text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Belum ada pos yang over budget bulan ini.</span>
          </div>
        ) : (
          <div className="space-y-2">
            {overItems.map(({ item, name, category, spent, overAmount }) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-[#FFF5F5] border border-[#FFDAD6] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[#131B2E] truncate block">
                    {name}
                  </span>
                  <span className="text-[10px] text-[#464555]">
                    Terpakai {maskNominal(spent)} / {maskNominal(item.budget_amount)}
                    {category ? ` • ${category}` : ""}
                  </span>
                </div>
                <span className="text-[10px] font-extrabold bg-[#FFDAD6] text-[#93000A] px-2.5 py-1 rounded-full shrink-0">
                  +{maskNominal(overAmount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
