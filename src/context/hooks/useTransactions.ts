"use client";

import { useState } from "react";
import { CashflowTransaction, CashflowUnit, Asset } from "@/types";
import { initialTransactions } from "@/lib/mockData";
import { MonthPeriodData } from "../types";
import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { computeAssetValues, isUnitBasedAsset } from "@/lib/utils";

function applyAssetAmountDelta(targetAsset: Asset, deltaAmount: number): Partial<Asset> {
  const newMain = Math.max(0, targetAsset.main_value + deltaAmount);
  let nextQty = targetAsset.unit_quantity;
  if (isUnitBasedAsset(targetAsset) && targetAsset.price_per_unit && targetAsset.price_per_unit > 0) {
    const deltaQty = deltaAmount / targetAsset.price_per_unit;
    nextQty = Math.max(0, Number(((targetAsset.unit_quantity || 0) + deltaQty).toFixed(4)));
  }
  const computed = computeAssetValues({
    ...targetAsset,
    main_value: newMain,
    unit_quantity: nextQty,
  });
  return {
    main_value: newMain,
    unit_quantity: nextQty,
    income_generated: computed.income_generated,
    generating_rate: computed.generating_rate,
    total_value: computed.total_value,
  };
}

async function syncAssetToSupabase(assetId: string, updatedAsset: Asset) {
  if (!isSupabaseConfigured) return;
  try {
    const corePayload = {
      main_value: updatedAsset.main_value,
      generating_rate: updatedAsset.generating_rate,
      income_generated: updatedAsset.income_generated,
      total_value: updatedAsset.total_value,
    };
    const extendedPayload = {
      ...corePayload,
      unit_quantity: updatedAsset.unit_quantity ?? null,
    };
    let { error } = await supabase.from("assets").update(extendedPayload).eq("id", assetId);
    if (error && (error.message?.toLowerCase().includes("column") || error.code === "42703")) {
      const retry = await supabase.from("assets").update(corePayload).eq("id", assetId);
      error = retry.error;
    }
    if (error) {
      console.error("Supabase sync asset on tx error:", error.message);
    }
  } catch (err) {
    console.error("Supabase sync asset on tx exception:", err);
  }
}

interface UseTransactionsOptions {
  isCurrentMonthLocked?: boolean;
  cashflowUnits: CashflowUnit[];
  assets: Asset[];
  setAssets: React.Dispatch<React.SetStateAction<Asset[]>>;
  periodsMap: Record<string, MonthPeriodData>;
  setPeriodsMap: React.Dispatch<React.SetStateAction<Record<string, MonthPeriodData>>>;
  currentMonthData: MonthPeriodData;
  applyWalletDelta?: (walletId: string, delta: number) => void;
  broadcastSync: (payload: any) => void;
}

export function useTransactions({
  cashflowUnits,
  assets,
  setAssets,
  periodsMap,
  setPeriodsMap,
  currentMonthData,
  applyWalletDelta,
  broadcastSync,
}: UseTransactionsOptions) {
  const [transactions, setTransactions] = useState<CashflowTransaction[]>(initialTransactions);

  const addTransaction = (
    tx: Omit<CashflowTransaction, "id" | "created_at">,
    options?: { markSettled?: boolean }
  ) => {

    const newTx: CashflowTransaction = {
      ...tx,
      id: `tx-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      created_at: new Date().toISOString(),
    };

    const updatedTransactions = [newTx, ...transactions];
    setTransactions(updatedTransactions);

    // Calculate sum of transactions for this cashflow unit in this period
    const unitTotal = updatedTransactions
      .filter((t) => t.period_id === tx.period_id && t.cashflow_unit_id === tx.cashflow_unit_id)
      .reduce((sum, t) => sum + t.amount, 0);

    // Auto-sync with linked Asset if unit is ASSET
    let linkedAssetUpdate: ({ id: string } & Partial<Asset>) | undefined;
    const unit = cashflowUnits.find((u) => u.id === tx.cashflow_unit_id);
    if (unit?.unit_type === "ASSET" && unit.linked_asset_id) {
      const targetAsset = assets.find((a) => a.id === unit.linked_asset_id);
      if (targetAsset) {
        const patch = applyAssetAmountDelta(targetAsset, tx.amount);
        const nextAsset = { ...targetAsset, ...patch };
        linkedAssetUpdate = { id: targetAsset.id, ...patch };
        setAssets((prevAssets) =>
          prevAssets.map((ast) => (ast.id === targetAsset.id ? nextAsset : ast))
        );
        void syncAssetToSupabase(targetAsset.id, nextAsset);
      }
    }

    // Auto-sync wallet & bank balance: Deduct expense, or add income
    const walletId = tx.wallet_id || "w-bca";
    const currentPeriod = periodsMap[tx.period_id] || currentMonthData;
    const currentBca = currentPeriod.real_bca_balance || 0;
    const isIncome = unit?.unit_type === "INCOME";
    const delta = isIncome ? tx.amount : -tx.amount;
    const newBcaBalance = walletId === "w-bca" ? currentBca + delta : currentBca;
    if (applyWalletDelta) {
      applyWalletDelta(walletId, delta);
    }

    const targetBudgetItem = currentPeriod.items.find((i) => i.cashflow_unit_id === tx.cashflow_unit_id);
    const wasAlreadyRealized = targetBudgetItem?.is_realized ?? false;
    const isTargetItemRealized =
      options?.markSettled !== undefined
        ? options.markSettled
        : wasAlreadyRealized ||
          (targetBudgetItem && targetBudgetItem.budget_amount > 0
            ? unitTotal >= targetBudgetItem.budget_amount
            : unitTotal > 0);

    setPeriodsMap((prev) => {
      const current = prev[tx.period_id] || currentMonthData;
      return {
        ...prev,
        [tx.period_id]: {
          ...current,
          real_bca_balance: newBcaBalance,
          items: current.items.map((i) =>
            i.cashflow_unit_id === tx.cashflow_unit_id
              ? {
                  ...i,
                  realization_amount: unitTotal,
                  projection_amount: unitTotal,
                  actual_amount: unitTotal,
                  is_realized: isTargetItemRealized,
                }
              : i
          ),
        },
      };
    });

    if (isSupabaseConfigured) {
      supabase
        .from("cashflow_transactions")
        .insert({
          id: newTx.id,
          period_id: newTx.period_id,
          cashflow_unit_id: newTx.cashflow_unit_id,
          amount: newTx.amount,
          date: newTx.date,
          notes: newTx.notes || null,
          tag: newTx.tag || null,
          wallet_id: walletId,
        })
        .then(({ error }) => {
          if (error) console.error("Supabase insert tx error:", error.message);
        });

      supabase
        .from("budget_period_items")
        .update({
          realization_amount: unitTotal,
          projection_amount: unitTotal,
          actual_amount: unitTotal,
          is_realized: isTargetItemRealized,
        })
        .eq("period_id", tx.period_id)
        .eq("cashflow_unit_id", tx.cashflow_unit_id)
        .then(({ error }) => {
          if (error) console.error("Supabase sync item realization error:", error.message);
        });

      supabase
        .from("budget_periods")
        .update({
          real_bca_balance: newBcaBalance,
        })
        .eq("period_month", tx.period_id)
        .then(({ error }) => {
          if (error) console.error("Supabase update bank balance on tx error:", error.message);
        });
    }

    broadcastSync({
      type: "TX_ADDED",
      newTx,
      periodId: tx.period_id,
      cashflowUnitId: tx.cashflow_unit_id,
      unitTotal,
      newBcaBalance,
      linkedAssetUpdate,
      isTargetItemRealized,
    });
  };

  const deleteTransaction = (txId: string) => {
    const targetTx = transactions.find((t) => t.id === txId);
    if (!targetTx) return;

    const updatedTransactions = transactions.filter((t) => t.id !== txId);
    setTransactions(updatedTransactions);

    // Recalculate sum
    const unitTotal = updatedTransactions
      .filter((t) => t.period_id === targetTx.period_id && t.cashflow_unit_id === targetTx.cashflow_unit_id)
      .reduce((sum, t) => sum + t.amount, 0);

    // Revert asset sync if ASSET
    let linkedAssetUpdate: ({ id: string } & Partial<Asset>) | undefined;
    const unit = cashflowUnits.find((u) => u.id === targetTx.cashflow_unit_id);
    if (unit?.unit_type === "ASSET" && unit.linked_asset_id) {
      const targetAsset = assets.find((a) => a.id === unit.linked_asset_id);
      if (targetAsset) {
        const patch = applyAssetAmountDelta(targetAsset, -targetTx.amount);
        const nextAsset = { ...targetAsset, ...patch };
        linkedAssetUpdate = { id: targetAsset.id, ...patch };
        setAssets((prevAssets) =>
          prevAssets.map((ast) => (ast.id === targetAsset.id ? nextAsset : ast))
        );
        void syncAssetToSupabase(targetAsset.id, nextAsset);
      }
    }

    // Refund / restore wallet & bank balance on delete transaction
    const walletId = targetTx.wallet_id || "w-bca";
    const currentPeriod = periodsMap[targetTx.period_id] || currentMonthData;
    const currentBca = currentPeriod.real_bca_balance || 0;
    const isIncome = unit?.unit_type === "INCOME";
    const refundDelta = isIncome ? -targetTx.amount : targetTx.amount;
    const newBcaBalance = walletId === "w-bca" ? currentBca + refundDelta : currentBca;
    if (applyWalletDelta) {
      applyWalletDelta(walletId, refundDelta);
    }

    const targetBudgetItem = currentPeriod.items.find((i) => i.cashflow_unit_id === targetTx.cashflow_unit_id);
    const isTargetItemRealized =
      targetBudgetItem && targetBudgetItem.budget_amount > 0
        ? unitTotal >= targetBudgetItem.budget_amount
        : unitTotal > 0;

    setPeriodsMap((prev) => {
      const current = prev[targetTx.period_id] || currentMonthData;
      return {
        ...prev,
        [targetTx.period_id]: {
          ...current,
          real_bca_balance: newBcaBalance,
          items: current.items.map((i) =>
            i.cashflow_unit_id === targetTx.cashflow_unit_id
              ? {
                  ...i,
                  realization_amount: unitTotal,
                  projection_amount: unitTotal,
                  actual_amount: unitTotal,
                  is_realized: i.budget_amount > 0 ? unitTotal >= i.budget_amount : unitTotal > 0,
                }
              : i
          ),
        },
      };
    });

    if (isSupabaseConfigured) {
      supabase
        .from("cashflow_transactions")
        .delete()
        .eq("id", txId)
        .then(({ error }) => {
          if (error) console.error("Supabase delete tx error:", error.message);
        });

      supabase
        .from("budget_period_items")
        .update({
          realization_amount: unitTotal,
          projection_amount: unitTotal,
          actual_amount: unitTotal,
          is_realized: isTargetItemRealized,
        })
        .eq("period_id", targetTx.period_id)
        .eq("cashflow_unit_id", targetTx.cashflow_unit_id)
        .then(({ error }) => {
          if (error) console.error("Supabase sync item realization on delete error:", error.message);
        });

      supabase
        .from("budget_periods")
        .update({
          real_bca_balance: newBcaBalance,
        })
        .eq("period_month", targetTx.period_id)
        .then(({ error }) => {
          if (error) console.error("Supabase update bank balance on delete error:", error.message);
        });
    }

    broadcastSync({
      type: "TX_DELETED",
      txId,
      periodId: targetTx.period_id,
      cashflowUnitId: targetTx.cashflow_unit_id,
      unitTotal,
      newBcaBalance,
      linkedAssetUpdate,
    });
  };

  const updateTransaction = (
    txId: string,
    data: Partial<Omit<CashflowTransaction, "id" | "created_at">>,
    options?: { markSettled?: boolean }
  ) => {
    const oldTx = transactions.find((t) => t.id === txId);
    if (!oldTx) return;

    const updatedTx: CashflowTransaction = {
      ...oldTx,
      ...data,
    };

    const nextTransactions = transactions.map((t) => (t.id === txId ? updatedTx : t));
    setTransactions(nextTransactions);

    // 1. Bank Balance Calculation:
    const oldUnit = cashflowUnits.find((u) => u.id === oldTx.cashflow_unit_id);
    const newUnit = cashflowUnits.find((u) => u.id === updatedTx.cashflow_unit_id);

    const oldIsIncome = oldUnit?.unit_type === "INCOME";
    const newIsIncome = newUnit?.unit_type === "INCOME";

    const revertOldDelta = oldIsIncome ? -oldTx.amount : oldTx.amount;
    const applyNewDelta = newIsIncome ? updatedTx.amount : -updatedTx.amount;

    const oldWalletId = oldTx.wallet_id || "w-bca";
    const newWalletId = updatedTx.wallet_id || "w-bca";
    if (applyWalletDelta) {
      if (oldWalletId === newWalletId) {
        applyWalletDelta(newWalletId, revertOldDelta + applyNewDelta);
      } else {
        applyWalletDelta(oldWalletId, revertOldDelta);
        applyWalletDelta(newWalletId, applyNewDelta);
      }
    }

    const currentPeriod = periodsMap[updatedTx.period_id] || currentMonthData;
    const currentBca = currentPeriod.real_bca_balance || 0;
    const bcaDelta =
      (oldWalletId === "w-bca" ? revertOldDelta : 0) +
      (newWalletId === "w-bca" ? applyNewDelta : 0);
    const newBcaBalance = currentBca + bcaDelta;

    // 2. Asset Sync (if old was ASSET or new is ASSET)
    let linkedAssetUpdate: ({ id: string } & Partial<Asset>) | undefined;
    let oldLinkedAssetUpdate: ({ id: string } & Partial<Asset>) | undefined;
    const oldAssetId = oldUnit?.unit_type === "ASSET" ? oldUnit.linked_asset_id : undefined;
    const newAssetId = newUnit?.unit_type === "ASSET" ? newUnit.linked_asset_id : undefined;

    if (oldAssetId && newAssetId && oldAssetId === newAssetId) {
      const targetAsset = assets.find((a) => a.id === newAssetId);
      if (targetAsset) {
        const netDelta = updatedTx.amount - oldTx.amount;
        const patch = applyAssetAmountDelta(targetAsset, netDelta);
        const nextAsset = { ...targetAsset, ...patch };
        linkedAssetUpdate = { id: targetAsset.id, ...patch };
        setAssets((prev) =>
          prev.map((a) => (a.id === targetAsset.id ? nextAsset : a))
        );
        void syncAssetToSupabase(targetAsset.id, nextAsset);
      }
    } else {
      if (oldAssetId) {
        const oldAsset = assets.find((a) => a.id === oldAssetId);
        if (oldAsset) {
          const revertPatch = applyAssetAmountDelta(oldAsset, -oldTx.amount);
          const nextOldAsset = { ...oldAsset, ...revertPatch };
          oldLinkedAssetUpdate = { id: oldAsset.id, ...revertPatch };
          setAssets((prev) =>
            prev.map((a) => (a.id === oldAsset.id ? nextOldAsset : a))
          );
          void syncAssetToSupabase(oldAsset.id, nextOldAsset);
        }
      }
      if (newAssetId) {
        const newAsset = assets.find((a) => a.id === newAssetId);
        if (newAsset) {
          const patch = applyAssetAmountDelta(newAsset, updatedTx.amount);
          const nextNewAsset = { ...newAsset, ...patch };
          linkedAssetUpdate = { id: newAsset.id, ...patch };
          setAssets((prev) =>
            prev.map((a) => (a.id === newAsset.id ? nextNewAsset : a))
          );
          void syncAssetToSupabase(newAsset.id, nextNewAsset);
        }
      }
    }

    // 3. Recalculate Cashflow Unit Realization:
    const isUnitChanged = oldTx.cashflow_unit_id !== updatedTx.cashflow_unit_id;

    const updatedUnitTotal = nextTransactions
      .filter((t) => t.period_id === updatedTx.period_id && t.cashflow_unit_id === updatedTx.cashflow_unit_id)
      .reduce((sum, t) => sum + t.amount, 0);

    const oldUnitTotal = isUnitChanged
      ? nextTransactions
          .filter((t) => t.period_id === oldTx.period_id && t.cashflow_unit_id === oldTx.cashflow_unit_id)
          .reduce((sum, t) => sum + t.amount, 0)
      : 0;

    const targetBudgetItem = currentPeriod.items.find((i) => i.cashflow_unit_id === updatedTx.cashflow_unit_id);
    const wasAlreadyRealized = targetBudgetItem?.is_realized ?? false;
    const isTargetItemRealized =
      options?.markSettled !== undefined
        ? options.markSettled
        : wasAlreadyRealized ||
          (targetBudgetItem && targetBudgetItem.budget_amount > 0
            ? updatedUnitTotal >= targetBudgetItem.budget_amount
            : updatedUnitTotal > 0);

    setPeriodsMap((prev) => {
      const current = prev[updatedTx.period_id] || currentMonthData;
      return {
        ...prev,
        [updatedTx.period_id]: {
          ...current,
          real_bca_balance: newBcaBalance,
          items: current.items.map((i) => {
            if (i.cashflow_unit_id === updatedTx.cashflow_unit_id) {
              return {
                ...i,
                realization_amount: updatedUnitTotal,
                projection_amount: updatedUnitTotal,
                actual_amount: updatedUnitTotal,
                is_realized: isTargetItemRealized,
              };
            }
            if (isUnitChanged && i.cashflow_unit_id === oldTx.cashflow_unit_id) {
              const oldItemRealized = i.budget_amount > 0 ? oldUnitTotal >= i.budget_amount : oldUnitTotal > 0;
              return {
                ...i,
                realization_amount: oldUnitTotal,
                projection_amount: oldUnitTotal,
                actual_amount: oldUnitTotal,
                is_realized: oldItemRealized,
              };
            }
            return i;
          }),
        },
      };
    });

    // 4. Supabase Sync
    if (isSupabaseConfigured) {
      supabase
        .from("cashflow_transactions")
        .update({
          period_id: updatedTx.period_id,
          cashflow_unit_id: updatedTx.cashflow_unit_id,
          amount: updatedTx.amount,
          date: updatedTx.date,
          notes: updatedTx.notes || null,
          tag: updatedTx.tag || null,
          wallet_id: newWalletId,
        })
        .eq("id", txId)
        .then(({ error }) => {
          if (error) console.error("Supabase update tx error:", error.message);
        });

      supabase
        .from("budget_period_items")
        .update({
          realization_amount: updatedUnitTotal,
          projection_amount: updatedUnitTotal,
          actual_amount: updatedUnitTotal,
          is_realized: isTargetItemRealized,
        })
        .eq("period_id", updatedTx.period_id)
        .eq("cashflow_unit_id", updatedTx.cashflow_unit_id)
        .then(({ error }) => {
          if (error) console.error("Supabase sync item realization on update error:", error.message);
        });

      if (isUnitChanged) {
        const oldItemRealized = oldUnitTotal > 0;
        supabase
          .from("budget_period_items")
          .update({
            realization_amount: oldUnitTotal,
            projection_amount: oldUnitTotal,
            actual_amount: oldUnitTotal,
            is_realized: oldItemRealized,
          })
          .eq("period_id", oldTx.period_id)
          .eq("cashflow_unit_id", oldTx.cashflow_unit_id)
          .then(({ error }) => {
            if (error) console.error("Supabase sync old item realization on update error:", error.message);
          });
      }

      supabase
        .from("budget_periods")
        .update({ real_bca_balance: newBcaBalance })
        .eq("period_month", updatedTx.period_id)
        .then(({ error }) => {
          if (error) console.error("Supabase update bank balance on tx update error:", error.message);
        });
    }

    broadcastSync({
      type: "TX_UPDATED",
      updatedTx,
      periodId: updatedTx.period_id,
      cashflowUnitId: updatedTx.cashflow_unit_id,
      unitTotal: updatedUnitTotal,
      oldCashflowUnitId: isUnitChanged ? oldTx.cashflow_unit_id : undefined,
      oldUnitTotal: isUnitChanged ? oldUnitTotal : undefined,
      newBcaBalance,
      linkedAssetUpdate,
      oldLinkedAssetUpdate,
      isTargetItemRealized,
    });
  };

  return {
    transactions,
    setTransactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  };
}
