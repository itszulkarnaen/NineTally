"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Eye,
  EyeOff,
  Plus,
  ArrowRight,
  Wallet as WalletIcon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  X,
  Search,
  Check,
} from "lucide-react";
import { BudgetPeriodItem, CashflowUnit, Wallet } from "@/types";

type HomeCardKey = "balance" | "cashflow" | "pending" | "overbudget";

const COLLAPSED_STORAGE_KEY = "scf_home_collapsed_cards";
const HIDDEN_UNITS_STORAGE_KEY = "scf_home_hidden_unit_ids";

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
    remainingPendingExpenses: number;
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
  const [collapsedCards, setCollapsedCards] = useState<Record<HomeCardKey, boolean>>({
    balance: false,
    cashflow: false,
    pending: false,
    overbudget: false,
  });
  const [hiddenUnitIds, setHiddenUnitIds] = useState<string[]>([]);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [filterSearch, setFilterSearch] = useState("");

  useEffect(() => {
    try {
      const savedCollapsed = localStorage.getItem(COLLAPSED_STORAGE_KEY);
      if (savedCollapsed) {
        const parsed = JSON.parse(savedCollapsed);
        setCollapsedCards((prev) => ({ ...prev, ...parsed }));
      }
      const savedHidden = localStorage.getItem(HIDDEN_UNITS_STORAGE_KEY);
      if (savedHidden) {
        const parsed = JSON.parse(savedHidden);
        if (Array.isArray(parsed)) setHiddenUnitIds(parsed);
      }
    } catch {}
  }, []);

  const toggleCardCollapse = (key: HomeCardKey) => {
    setCollapsedCards((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const updateHiddenUnits = (nextIds: string[]) => {
    setHiddenUnitIds(nextIds);
    try {
      localStorage.setItem(HIDDEN_UNITS_STORAGE_KEY, JSON.stringify(nextIds));
    } catch {}
  };

  const toggleUnitVisibility = (unitId: string) => {
    const exists = hiddenUnitIds.includes(unitId);
    const next = exists
      ? hiddenUnitIds.filter((id) => id !== unitId)
      : [...hiddenUnitIds, unitId];
    updateHiddenUnits(next);
  };

  const hiddenUnitSet = useMemo(() => new Set(hiddenUnitIds), [hiddenUnitIds]);

  const activeWallets = wallets.filter((w) => w.is_active);
  const spendPct =
    cashflowMetrics.totalIncome > 0
      ? Math.round((cashflowMetrics.realizedSum / cashflowMetrics.totalIncome) * 100)
      : 0;
  const isOverbudget = cashflowMetrics.sisaAnggaran < 0;

  // Outflow CF Units for Home visibility settings (current month items first, then other active outflow units)
  const configurableUnits = useMemo(() => {
    const monthUnitIds = new Set(budgetItems.map((i) => i.cashflow_unit_id));
    const outflowUnits = cashflowUnits.filter((u) => u.is_active && u.unit_type !== "INCOME");
    const q = filterSearch.trim().toLowerCase();

    return outflowUnits
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.code.toLowerCase().includes(q) ||
          (u.category || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aInMonth = monthUnitIds.has(a.id) ? 0 : 1;
        const bInMonth = monthUnitIds.has(b.id) ? 0 : 1;
        if (aInMonth !== bInMonth) return aInMonth - bInMonth;
        return a.name.localeCompare(b.name);
      })
      .map((u) => ({
        unit: u,
        inCurrentMonth: monthUnitIds.has(u.id),
      }));
  }, [cashflowUnits, budgetItems, filterSearch]);

  const { pendingItems, hiddenPendingCount, totalPendingRemaining, overItems, totalOverAmount } =
    useMemo(() => {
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
      let hiddenCount = 0;
      let pendingRemaining = 0;
      let overTotal = 0;

      budgetItems.forEach((item) => {
        const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
        if (unit?.unit_type === "INCOME") return;

        const spent = item.realization_amount ?? item.projection_amount ?? 0;
        const budget = item.budget_amount;
        const isOver = (budget > 0 && spent > budget) || (budget === 0 && spent > 0);
        const isDone = Boolean(item.is_realized) || (budget > 0 && spent >= budget);

        if (isOver) {
          const diff = spent - budget;
          overTotal += diff;
          over.push({
            item,
            name: unit?.name || "Cashflow Item",
            category: unit?.category,
            spent,
            overAmount: diff,
          });
        } else if (!isDone) {
          if (hiddenUnitSet.has(item.cashflow_unit_id)) {
            hiddenCount += 1;
            return;
          }
          pendingRemaining += Math.max(0, budget - spent);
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
      return {
        pendingItems: pending,
        hiddenPendingCount: hiddenCount,
        totalPendingRemaining: pendingRemaining,
        overItems: over,
        totalOverAmount: overTotal,
      };
    }, [budgetItems, cashflowUnits, hiddenUnitSet]);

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
      <div className="bg-[#FFFFFF] rounded-3xl p-5 border border-[#E2E7FF] shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleCardCollapse("balance")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleCardCollapse("balance");
            }
          }}
          className="flex items-center justify-between cursor-pointer select-none"
        >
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
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleHideBalance();
              }}
              className="p-1.5 rounded-full bg-[#F2F3FF] text-[#464555] hover:text-[#131B2E] cursor-pointer"
              aria-label="Toggle saldo"
            >
              {isBalanceHidden ? (
                <EyeOff className="w-4 h-4 text-[#3525CD]" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
            <span className="p-1.5 rounded-full bg-[#F2F3FF] text-[#464555]">
              {collapsedCards.balance ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </span>
          </div>
        </div>

        {/* Always visible important data: Total Kas Likuid */}
        <div className="flex items-end justify-between gap-2">
          <div>
            <h3 className="text-2xl font-extrabold text-[#131B2E] tracking-tight">
              {maskNominal(cashflowMetrics.realTotalCash)}
            </h3>
            <span className="text-[11px] font-semibold text-[#006E4B] inline-flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#006E4B]" />
              Total Kas Likuid Siap Pakai
            </span>
          </div>
          {collapsedCards.balance && (
            <button
              type="button"
              onClick={onOpenBankModal}
              className="text-[11px] font-bold text-[#3525CD] bg-[#F2F3FF] hover:bg-[#EAEDFF] px-3 py-1.5 rounded-full cursor-pointer shrink-0"
            >
              Kelola
            </button>
          )}
        </div>

        {!collapsedCards.balance && (
          <>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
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
          </>
        )}
      </div>

      {/* 2. CASHFLOW UNIT SUMMARY */}
      <div className="bg-[#FFFFFF] rounded-3xl p-5 border border-[#E2E7FF] shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleCardCollapse("cashflow")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleCardCollapse("cashflow");
            }
          }}
          className="flex items-center justify-between cursor-pointer select-none"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-extrabold text-[#131B2E]">Cashflow Unit</span>
            <span
              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                isOverbudget
                  ? "bg-[#FFDAD6] text-[#93000A]"
                  : "bg-[#6FFBBF]/60 text-[#005236]"
              }`}
            >
              {isOverbudget && <AlertTriangle className="w-3 h-3" />}
              {isOverbudget ? "Overbudget" : "Aman"}
            </span>
          </div>
          <span className="p-1.5 rounded-full bg-[#F2F3FF] text-[#464555]">
            {collapsedCards.cashflow ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </span>
        </div>

        {collapsedCards.cashflow ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#464555] font-semibold">
                Sisa Pengeluaran:{" "}
                <strong className="text-[#131B2E]">
                  {maskNominal(cashflowMetrics.remainingPendingExpenses)}
                </strong>
              </span>
              <span className={`font-extrabold ${isOverbudget ? "text-[#BA1A1A]" : "text-[#3525CD]"}`}>
                {spendPct}% terpakai
              </span>
            </div>
            <div className="h-1.5 w-full bg-[#EAEDFF] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isOverbudget
                    ? "bg-gradient-to-r from-[#3525CD] to-[#BA1A1A]"
                    : "bg-gradient-to-r from-[#3525CD] to-[#00687A]"
                }`}
                style={{ width: `${Math.min(100, spendPct)}%` }}
              />
            </div>
          </div>
        ) : (
          <>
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
              <span className="text-[#3525CD] font-bold">
                Sisa Pengeluaran: {maskNominal(cashflowMetrics.remainingPendingExpenses)}
              </span>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <span className="text-[10px] font-semibold bg-[#F2F3FF] text-[#464555] px-2.5 py-1 rounded-full">
                {cashflowMetrics.outcomeCount} Transaksi Dicatat
              </span>
            </div>
          </>
        )}
      </div>

      {/* 3. POS / CATEGORY BELUM DONE */}
      <div className="bg-[#FFFFFF] rounded-3xl p-5 border border-[#E2E7FF] shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleCardCollapse("pending")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleCardCollapse("pending");
            }
          }}
          className="flex items-center justify-between gap-2 cursor-pointer select-none"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-[#131B2E]">Belum Done</h3>
              <span className="text-[10px] font-bold bg-[#EAEDFF] text-[#3525CD] px-2 py-0.5 rounded-full shrink-0">
                {pendingItems.length} Pos
              </span>
            </div>
            {!collapsedCards.pending && (
              <p className="text-[11px] text-[#464555]">
                Pos budget yang belum 100% / belum ditandai selesai
                {hiddenPendingCount > 0 ? ` • ${hiddenPendingCount} disembunyikan` : ""}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFilterSearch("");
                setIsFilterModalOpen(true);
              }}
              className={`p-1.5 rounded-full transition cursor-pointer ${
                hiddenUnitIds.length > 0
                  ? "bg-[#3525CD] text-white"
                  : "bg-[#F2F3FF] text-[#464555] hover:text-[#131B2E]"
              }`}
              title="Atur CF Item yang ditampilkan di Home"
              aria-label="Setting CF Item Home"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <span className="p-1.5 rounded-full bg-[#F2F3FF] text-[#464555]">
              {collapsedCards.pending ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </span>
          </div>
        </div>

        {collapsedCards.pending ? (
          <div className="flex items-center justify-between text-xs">
            {pendingItems.length === 0 ? (
              <span className="text-[#006E4B] font-semibold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Semua pos tampil sudah done!
              </span>
            ) : (
              <span className="text-[#464555] font-semibold">
                Total sisa budget pos:{" "}
                <strong className="text-[#131B2E]">{maskNominal(totalPendingRemaining)}</strong>
              </span>
            )}
            {hiddenPendingCount > 0 && (
              <span className="text-[10px] font-semibold text-[#777587]">
                {hiddenPendingCount} hidden
              </span>
            )}
          </div>
        ) : pendingItems.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#6FFBBF]/25 text-[#005236] text-xs font-semibold flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {hiddenPendingCount > 0
                  ? `Semua pos yang ditampilkan sudah done (${hiddenPendingCount} pos disembunyikan).`
                  : "Semua pos budget bulan ini sudah done!"}
              </span>
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            {pendingItems.map(({ item, name, category, spent, pct }) => {
              const remaining = Math.max(0, item.budget_amount - spent);
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-2xl bg-[#F2F3FF]/70 border border-[#E2E7FF]/80 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-[#131B2E] truncate block">
                        {name}
                      </span>
                      {category && (
                        <span className="text-[10px] text-[#464555] block">
                          {category}
                        </span>
                      )}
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
                  <div className="relative h-5 w-full bg-[#EAEDFF] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#3525CD] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                    <span
                      className={`absolute inset-0 flex items-center justify-center text-[10px] font-extrabold ${
                        pct >= 55 ? "text-white" : "text-[#3525CD]"
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#464555] font-medium">Sisa Pengeluaran</span>
                    <strong className="text-[#131B2E] font-extrabold">
                      {maskNominal(remaining)}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. POS / CATEGORY OVERBUDGET */}
      <div className="bg-[#FFFFFF] rounded-3xl p-5 border border-[#E2E7FF] shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleCardCollapse("overbudget")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleCardCollapse("overbudget");
            }
          }}
          className="flex items-center justify-between gap-2 cursor-pointer select-none"
        >
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-[#131B2E]">Over Budget</h3>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                  overItems.length > 0
                    ? "bg-[#FFDAD6] text-[#93000A]"
                    : "bg-[#6FFBBF]/40 text-[#005236]"
                }`}
              >
                {overItems.length > 0 ? `${overItems.length} Pos` : "Aman"}
              </span>
            </div>
            {!collapsedCards.overbudget && (
              <p className="text-[11px] text-[#464555]">
                Pos yang realisasinya melewati batas budget
              </p>
            )}
          </div>
          <span className="p-1.5 rounded-full bg-[#F2F3FF] text-[#464555] shrink-0">
            {collapsedCards.overbudget ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </span>
        </div>

        {collapsedCards.overbudget ? (
          <div className="text-xs font-semibold">
            {overItems.length === 0 ? (
              <span className="text-[#006E4B] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Tidak ada pos over budget bulan ini.
              </span>
            ) : (
              <span className="text-[#BA1A1A]">
                Total kelebihan: +{maskNominal(totalOverAmount)} ({overItems.length} pos)
              </span>
            )}
          </div>
        ) : overItems.length === 0 ? (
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

      {/* Modal: Setting CF Item yang Ditampilkan di Home (Belum Done) */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#131B2E]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#FFFFFF] w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#131B2E]">
                  Atur CF Item di Home
                </h3>
                <p className="text-[11px] text-[#464555] mt-0.5">
                  Pilih pos yang ingin dimunculkan di bagian &quot;Belum Done&quot; pada Home.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F2F3FF] hover:bg-[#EAEDFF] text-[#464555] flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#777587]" />
              <input
                type="text"
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
                placeholder="Cari CF Item..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#F2F3FF] rounded-2xl text-[#131B2E] font-semibold placeholder:text-[#777587] focus:outline-hidden focus:ring-2 focus:ring-[#3525CD]/30"
              />
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#464555]">
                {hiddenUnitIds.length === 0
                  ? "Semua item ditampilkan"
                  : `${hiddenUnitIds.length} item disembunyikan`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateHiddenUnits([])}
                  className="font-bold text-[#3525CD] hover:underline cursor-pointer"
                >
                  Tampilkan Semua
                </button>
                <span className="text-[#C7C4D8]">•</span>
                <button
                  type="button"
                  onClick={() =>
                    updateHiddenUnits(
                      cashflowUnits
                        .filter((u) => u.is_active && u.unit_type !== "INCOME")
                        .map((u) => u.id)
                    )
                  }
                  className="font-bold text-[#464555] hover:underline cursor-pointer"
                >
                  Sembunyikan Semua
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {configurableUnits.length === 0 ? (
                <p className="text-center text-xs text-[#777587] py-6">
                  Tidak ada CF Item yang cocok.
                </p>
              ) : (
                configurableUnits.map(({ unit, inCurrentMonth }) => {
                  const isVisible = !hiddenUnitSet.has(unit.id);
                  return (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => toggleUnitVisibility(unit.id)}
                      className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-left transition cursor-pointer ${
                        isVisible
                          ? "bg-[#F2F3FF]/70 border-[#3525CD]/25"
                          : "bg-[#FAF8FF] border-[#E2E7FF] opacity-70"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#131B2E] truncate">
                            {unit.name}
                          </span>
                          {inCurrentMonth && (
                            <span className="text-[9px] font-bold bg-[#EAEDFF] text-[#3525CD] px-1.5 py-0.5 rounded-full shrink-0">
                              Bulan Ini
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#464555]">
                          {unit.code}
                          {unit.category ? ` • ${unit.category}` : ""}
                        </span>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 transition ${
                          isVisible
                            ? "bg-[#3525CD] text-white"
                            : "bg-[#FFFFFF] border border-[#C7C4D8] text-transparent"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsFilterModalOpen(false)}
              className="w-full py-2.5 rounded-2xl bg-[#3525CD] text-white text-xs font-bold cursor-pointer hover:bg-[#2A1CB3] transition"
            >
              Selesai
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
