"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { formatRupiah } from "@/lib/utils";
import {
  Search,
  X,
  ChevronDown,
  Plus,
  Loader2,
  Receipt,
  ArrowDownLeft,
  Trash2,
  Pencil,
  CheckCircle2,
  Landmark,
  Smartphone,
  Banknote,
} from "lucide-react";
import { BudgetPeriodItem, CashflowUnit, CashflowTransaction, UrgencyLevel, Wallet } from "@/types";
import { TransactionView } from "../types";
import { ConfirmDeleteModal } from "@/components/common/ConfirmDeleteModal";

function getWalletVisual(wallet?: Wallet) {
  const name = (wallet?.name || "").toLowerCase();
  if (name.includes("bca")) {
    return { label: "BCA", bg: "bg-[#E0F2FE]", text: "text-[#0060AF]", Icon: Landmark };
  }
  if (name.includes("jago")) {
    return { label: "JAGO", bg: "bg-[#FEF3C7]", text: "text-[#B45309]", Icon: Landmark };
  }
  if (name.includes("gopay")) {
    return { label: "GP", bg: "bg-[#E0F7FA]", text: "text-[#00838F]", Icon: Smartphone };
  }
  if (name.includes("shopee")) {
    return { label: "SP", bg: "bg-[#FFEDD5]", text: "text-[#EA580C]", Icon: Smartphone };
  }
  if (wallet?.wallet_group === "CASH" || name.includes("cash") || name.includes("dompet")) {
    return { label: "CASH", bg: "bg-[#ECFDF5]", text: "text-[#006E4B]", Icon: Banknote };
  }
  if (wallet?.wallet_group === "EWALLET") {
    return { label: "EW", bg: "bg-[#F3E8FF]", text: "text-[#7E22CE]", Icon: Smartphone };
  }
  return { label: "BANK", bg: "bg-[#F2F3FF]", text: "text-[#3525CD]", Icon: Landmark };
}

interface TransactionsTabProps {
  budgetItems: BudgetPeriodItem[];
  cashflowUnits: CashflowUnit[];
  wallets?: Wallet[];
  monthTransactions: CashflowTransaction[];
  selectedMonth: string;
  monthlyIncome?: number;
  onOpenTxModal: (preselectedUnitId?: string) => void;
  onEditTransaction: (tx: CashflowTransaction) => void;
  onDeleteTransaction: (id: string) => void;
  onToggleItemRealized?: (itemId: string) => void;
}

export const TransactionsTab: React.FC<TransactionsTabProps> = ({
  budgetItems,
  cashflowUnits,
  wallets = [],
  monthTransactions,
  selectedMonth,
  monthlyIncome = 0,
  onOpenTxModal,
  onEditTransaction,
  onDeleteTransaction,
  onToggleItemRealized,
}) => {
  const [transactionView, setTransactionView] = useState<TransactionView>("history");
  const [selectedPosFilter, setSelectedPosFilter] = useState<string>("ALL");
  const [historySearchQuery, setHistorySearchQuery] = useState("");
  const [pendingDeleteTx, setPendingDeleteTx] = useState<{
    id: string;
    label: string;
    amount: number;
  } | null>(null);

  // Search & Infinite Scroll pagination for Cashflow Items
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleItemLimit, setVisibleItemLimit] = useState(10);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Accordion expansion state for Cashflow Unit items (default collapsed = 1 baris)
  const [expandedItemIds, setExpandedItemIds] = useState<Record<string, boolean>>({});
  const toggleItemExpand = (id: string) => {
    setExpandedItemIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Sort budget items by Priority (HIGHEST > HIGH > NORMAL), then sort_order, then name
  const sortedBudgetItems = useMemo(() => {
    const urgencyRank: Record<string, number> = {
      HIGHEST: 1,
      HIGH: 2,
      NORMAL: 3,
    };

    return [...budgetItems].sort((a, b) => {
      const rankA = a.urgency ? (urgencyRank[a.urgency] ?? 99) : 99;
      const rankB = b.urgency ? (urgencyRank[b.urgency] ?? 99) : 99;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      if ((a.sort_order ?? 0) !== (b.sort_order ?? 0)) {
        return (a.sort_order ?? 0) - (b.sort_order ?? 0);
      }
      const unitA = cashflowUnits.find((u) => u.id === a.cashflow_unit_id)?.name || "";
      const unitB = cashflowUnits.find((u) => u.id === b.cashflow_unit_id)?.name || "";
      return unitA.localeCompare(unitB);
    });
  }, [budgetItems, cashflowUnits]);

  // Filter and search Cashflow Items
  const filteredBudgetItems = useMemo(() => {
    if (!searchQuery.trim()) return sortedBudgetItems;
    const q = searchQuery.toLowerCase().trim();
    return sortedBudgetItems.filter((item) => {
      const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
      return (
        unit?.name.toLowerCase().includes(q) ||
        unit?.code.toLowerCase().includes(q) ||
        unit?.category?.toLowerCase().includes(q)
      );
    });
  }, [sortedBudgetItems, cashflowUnits, searchQuery]);

  // Paginated visible Cashflow Items
  const displayedBudgetItems = useMemo(() => {
    return filteredBudgetItems.slice(0, visibleItemLimit);
  }, [filteredBudgetItems, visibleItemLimit]);

  // Reset pagination limit & accordion when search query or month changes
  useEffect(() => {
    setVisibleItemLimit(10);
  }, [searchQuery]);

  useEffect(() => {
    setVisibleItemLimit(10);
    setExpandedItemIds({});
  }, [selectedMonth]);

  // Infinite Scroll IntersectionObserver trigger
  useEffect(() => {
    if (!sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleItemLimit((prev) => {
            if (prev < filteredBudgetItems.length) {
              return prev + 10;
            }
            return prev;
          });
        }
      },
      { threshold: 0.1, rootMargin: "150px" }
    );

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [filteredBudgetItems.length]);

  // Filtered transactions by pos filter and search query (note, category, tag)
  const filteredTransactions = useMemo(() => {
    const q = historySearchQuery.toLowerCase().trim();
    return monthTransactions.filter((t) => {
      if (selectedPosFilter !== "ALL" && t.cashflow_unit_id !== selectedPosFilter) {
        return false;
      }
      if (!q) return true;
      const unit = cashflowUnits.find((u) => u.id === t.cashflow_unit_id);
      return (
        t.notes?.toLowerCase().includes(q) ||
        t.tag?.toLowerCase().includes(q) ||
        unit?.category?.toLowerCase().includes(q) ||
        unit?.name.toLowerCase().includes(q)
      );
    });
  }, [monthTransactions, selectedPosFilter, historySearchQuery, cashflowUnits]);

  const getUrgencyPill = (urgency: UrgencyLevel) => {
    switch (urgency) {
      case "HIGHEST":
        return <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200">HIGHEST</span>;
      case "HIGH":
        return <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">HIGH</span>;
      case "NORMAL":
        return <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#2196F3]/15 text-[#2196F3] border border-[#2196F3]/30">NORMAL</span>;
    }
  };

  const totalSpent = useMemo(() => {
    return budgetItems.reduce((acc, item) => {
      const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") return acc;
      return acc + (item.realization_amount ?? item.projection_amount ?? 0);
    }, 0);
  }, [budgetItems, cashflowUnits]);

  const totalRealizedIncome = useMemo(() => {
    return monthTransactions.reduce((acc, tx) => {
      const unit = cashflowUnits.find((u) => u.id === tx.cashflow_unit_id);
      return unit?.unit_type === "INCOME" ? acc + tx.amount : acc;
    }, 0);
  }, [monthTransactions, cashflowUnits]);

  const sisaBudget = monthlyIncome - totalSpent;
  const spendPct = monthlyIncome > 0 ? Math.min(100, Math.round((totalSpent / monthlyIncome) * 100)) : 0;

  return (
    <div className="space-y-3.5">
      {/* Top Compact Income & Budget Card (Precision Flow) */}
      <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-3xl p-4 shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold text-[#464555] block">Target Pemasukan</span>
            <span className="text-base font-extrabold text-[#131B2E]">
              {formatRupiah(monthlyIncome)}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-semibold text-[#464555] block">Pemasukan Riil</span>
            <span className="text-base font-extrabold text-[#131B2E]">
              {formatRupiah(totalRealizedIncome)}
            </span>
          </div>
        </div>
        <div className="h-2 w-full bg-[#EAEDFF] rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              sisaBudget < 0 ? "bg-[#BA1A1A]" : "bg-gradient-to-r from-[#3525CD] to-[#4F46E5]"
            }`}
            style={{ width: `${spendPct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span className="text-[#464555]">
            Terpakai: <strong className="text-[#131B2E]">{formatRupiah(totalSpent)}</strong>
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
              sisaBudget < 0 ? "bg-[#FFDAD6] text-[#93000A]" : "bg-[#6FFBBF]/60 text-[#005236]"
            }`}
          >
            Sisa Budget: {formatRupiah(sisaBudget)}
          </span>
        </div>
      </div>

      {/* View Mode Switcher: Riwayat Log vs Cashflow Items */}
      <div className="flex items-center justify-between p-1 bg-[#F2F3FF] rounded-full text-xs">
        <button
          onClick={() => setTransactionView("history")}
          className={`flex-1 py-2 rounded-full font-bold transition text-center cursor-pointer inline-flex items-center justify-center gap-1.5 ${
            transactionView === "history"
              ? "bg-[#FFFFFF] text-[#131B2E] shadow-xs"
              : "text-[#464555] hover:text-[#131B2E]"
          }`}
        >
          <span>Riwayat Transaksi</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#EAEDFF] text-[#3525CD]">
            {monthTransactions.length}
          </span>
        </button>
        <button
          onClick={() => setTransactionView("items")}
          className={`flex-1 py-2 rounded-full font-bold transition text-center cursor-pointer inline-flex items-center justify-center gap-1.5 ${
            transactionView === "items"
              ? "bg-[#FFFFFF] text-[#131B2E] shadow-xs"
              : "text-[#464555] hover:text-[#131B2E]"
          }`}
        >
          <span>Cashflow Unit</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#EAEDFF] text-[#3525CD]">
            {budgetItems.length}
          </span>
        </button>
      </div>

      {/* VIEW A: CASHFLOW ITEMS CARDS WITH SEARCH & INFINITE SCROLL */}
      {transactionView === "items" && (
        <div className="space-y-2.5">
          {/* Search Bar for Cashflow Items */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#666E61] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari cashflow item... (e.g. Makan, Kos, Bensin)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#FFFFFF] border border-[#EEEEEE] rounded-2xl pl-10 pr-9 py-2.5 text-xs text-[#242921] placeholder:text-[#666E61]/60 shadow-xs focus:outline-none focus:border-[#2196F3]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#242921] p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {budgetItems.length === 0 ? (
            <div className="p-8 text-center bg-[#FFFFFF] border border-[#EEEEEE] rounded-3xl space-y-2">
              <p className="text-xs font-bold text-[#242921]">Belum Ada Cashflow Item</p>
              <p className="text-[11px] text-[#666E61]">
                Bulan ini belum diisi. Setup anggaran di Web Console terlebih dahulu.
              </p>
            </div>
          ) : filteredBudgetItems.length === 0 ? (
            <div className="p-8 text-center bg-[#FFFFFF] border border-[#EEEEEE] rounded-3xl space-y-2">
              <p className="text-xs font-bold text-[#242921]">Cashflow Item Tidak Ditemukan</p>
              <p className="text-[11px] text-[#666E61]">
                Tidak ada hasil yang cocok dengan kata kunci &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                onClick={() => setSearchQuery("")}
                className="text-xs font-bold text-[#2196F3] underline cursor-pointer"
              >
                Reset Pencarian
              </button>
            </div>
          ) : (
            <>
              {displayedBudgetItems.map((item) => {
                const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
                const itemTx = monthTransactions.filter((t) => t.cashflow_unit_id === item.cashflow_unit_id);
                const spent = item.realization_amount ?? item.projection_amount ?? 0;
                const budget = item.budget_amount;
                const isZeroBudgetWithSpend = budget === 0 && spent > 0;
                const pct =
                  budget > 0
                    ? Math.round((spent / budget) * 100)
                    : isZeroBudgetWithSpend
                    ? monthlyIncome > 0
                      ? Number(((spent / monthlyIncome) * 100).toFixed(1))
                      : 100
                    : 0;
                const barWidth = isZeroBudgetWithSpend ? 100 : Math.min(100, pct);
                const isOver = spent > budget;
                const isExpanded = Boolean(expandedItemIds[item.id]);

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border bg-[#FFFFFF] shadow-2xs transition overflow-hidden ${
                      isOver ? "border-rose-200" : "border-[#EEEEEE]"
                    }`}
                  >
                    {/* 1 BARIS DEFAULT SUMMARY (NAMA, PROGRES BAR, ICON EXPAND) */}
                    <button
                      type="button"
                      onClick={() => toggleItemExpand(item.id)}
                      className="w-full flex items-center justify-between gap-3 p-3.5 text-left select-none active:bg-[#E3F2FD]/30 transition cursor-pointer"
                    >
                      {/* 1. Nama */}
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-xs text-[#242921] truncate flex items-center gap-1.5">
                          <span>{unit?.name || "Cashflow Unit"}</span>
                          {item.is_realized && !isOver && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                              ✓ Selesai
                            </span>
                          )}
                        </span>
                      </div>

                      {/* 2. Progres Bar */}
                      <div className="flex items-center gap-2 shrink-0 w-32 sm:w-40">
                        <div className="flex-1 bg-[#EEEEEE] h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isOver
                                ? "bg-rose-500"
                                : item.is_realized
                                ? "bg-emerald-500"
                                : "bg-[#2196F3]"
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                        <span
                          className={`text-[10px] font-bold min-w-8 text-right shrink-0 ${
                            isOver
                              ? "text-rose-600"
                              : item.is_realized
                              ? "text-emerald-600"
                              : "text-[#666E61]"
                          }`}
                          title={isZeroBudgetWithSpend && monthlyIncome > 0 ? "% dari Income bulan ini" : undefined}
                        >
                          {pct}%{isZeroBudgetWithSpend && monthlyIncome > 0 ? " inc" : ""}
                        </span>
                      </div>

                      {/* 3. Icon Expand */}
                      <div className="text-[#666E61] shrink-0">
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            isExpanded ? "rotate-180 text-[#2196F3]" : ""
                          }`}
                        />
                      </div>
                    </button>

                    {/* EXPANDED VIEW */}
                    {isExpanded && (
                      <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-[#EEEEEE]/80 animate-in fade-in-50 duration-150">
                        {/* Category, Urgency & Status Badge */}
                        <div className="flex items-start justify-between gap-2 pt-1">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] text-[#666E61]">
                                {unit?.category || unit?.unit_type}
                              </span>
                              {getUrgencyPill(item.urgency)}
                            </div>
                          </div>

                          {/* Status Badge */}
                          <div className="text-right shrink-0">
                            {isOver ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                                Overbudget
                              </span>
                            ) : spent >= budget && budget > 0 ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#2196F3]/15 text-[#2196F3] border border-[#2196F3]/30">
                                100% Tercapai
                              </span>
                            ) : item.is_realized ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
                                Selesai (Hemat {formatRupiah(budget - spent)})
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E3F2FD] text-[#666E61]">
                                {pct}% Terpakai
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Progress Detail: Realisasi vs Plafon */}
                        <div className="flex items-center justify-between text-[11px] bg-[#E3F2FD]/30 p-2 rounded-xl border border-[#EEEEEE]">
                          <span className="text-[#666E61]">
                            Realisasi: <strong className={isOver ? "text-rose-600" : "text-[#242921]"}>{formatRupiah(spent)}</strong>
                          </span>
                          <span className="text-[#666E61]">
                            Plafon: <strong>{formatRupiah(budget)}</strong>
                          </span>
                        </div>

                        {/* Footer: Count & Quick Catat Button */}
                        <div className="flex items-center justify-between pt-2 border-t border-[#EEEEEE] text-[11px]">
                          <span className="text-[#666E61]">
                            {itemTx.length > 0 ? (
                              <span><strong>{itemTx.length}</strong> transaksi tercatat</span>
                            ) : (
                              <span className="italic">Belum ada transaksi</span>
                            )}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {onToggleItemRealized && (
                              <button
                                type="button"
                                onClick={() => onToggleItemRealized(item.id)}
                                className={`px-2.5 py-1 rounded-xl font-bold text-[11px] transition flex items-center gap-1 border active:scale-95 cursor-pointer ${
                                  item.is_realized
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                    : "bg-[#F2F3FF] text-[#464555] border-[#E2E7FF] hover:bg-emerald-50 hover:text-emerald-700"
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{item.is_realized ? "Done" : "Mark Done"}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenTxModal(item.cashflow_unit_id)}
                              className="px-3 py-1 rounded-xl bg-[#2196F3]/15 hover:bg-[#2196F3]/25 text-[#2196F3] font-bold text-[11px] transition flex items-center gap-1 border border-[#2196F3]/30 active:scale-95 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Catat</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Infinite Scroll Sentinel / Load More */}
              {visibleItemLimit < filteredBudgetItems.length ? (
                <div className="space-y-2 pt-1 pb-2">
                  <div ref={sentinelRef} className="py-2 flex items-center justify-center gap-2 text-xs text-[#666E61]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2196F3]" />
                    <span>Scroll untuk memuat 10 item lagi...</span>
                  </div>
                  <button
                    onClick={() => setVisibleItemLimit((prev) => prev + 10)}
                    className="w-full py-2 bg-[#FFFFFF] hover:bg-[#EEEEEE] border border-[#EEEEEE] rounded-2xl text-xs font-semibold text-[#666E61] transition shadow-2xs cursor-pointer"
                  >
                    Muat 10 Cashflow Item Lagi ({displayedBudgetItems.length}/{filteredBudgetItems.length})
                  </button>
                </div>
              ) : (
                filteredBudgetItems.length > 10 && (
                  <div className="text-center text-[10px] text-[#666E61] py-2">
                    Menampilkan seluruh {filteredBudgetItems.length} cashflow items
                  </div>
                )
              )}
            </>
          )}
        </div>
      )}

      {/* VIEW B: RIWAYAT TRANSAKSI FEED */}
      {transactionView === "history" && (
        <div className="space-y-2.5">
          {/* Search Bar for History (Note, Category, Tag) */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#666E61] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={historySearchQuery}
              onChange={(e) => setHistorySearchQuery(e.target.value)}
              placeholder="Cari catatan, kategori, atau tag..."
              className="w-full bg-[#FFFFFF] border border-[#EEEEEE] focus:border-[#2196F3] rounded-2xl pl-9 pr-9 py-2.5 text-xs text-[#242921] placeholder:text-[#666E61]/70 outline-none shadow-2xs transition"
            />
            {historySearchQuery && (
              <button
                type="button"
                onClick={() => setHistorySearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#666E61] hover:text-[#242921] p-1 cursor-pointer"
                aria-label="Hapus pencarian riwayat"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Cashflow Item Filter Dropdown */}
          <div className="flex items-center justify-between gap-2 bg-[#FFFFFF] p-2.5 rounded-2xl border border-[#EEEEEE] text-xs">
            <span className="text-[#666E61] font-semibold shrink-0">Filter Item:</span>
            <select
              value={selectedPosFilter}
              onChange={(e) => setSelectedPosFilter(e.target.value)}
              className="flex-1 bg-[#E3F2FD]/40 border border-[#EEEEEE] rounded-xl px-2.5 py-1 text-xs text-[#242921] font-medium"
            >
              <option value="ALL">Semua Transaksi ({monthTransactions.length})</option>
              <optgroup label="Pengeluaran (Expense)">
                {budgetItems.map((item) => {
                  const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
                  const count = monthTransactions.filter((t) => t.cashflow_unit_id === item.cashflow_unit_id).length;
                  return (
                    <option key={item.id} value={item.cashflow_unit_id}>
                      {unit?.name} ({count})
                    </option>
                  );
                })}
              </optgroup>
              <optgroup label="Pemasukan (Income)">
                {cashflowUnits
                  .filter((u) => u.unit_type === "INCOME")
                  .map((u) => {
                    const count = monthTransactions.filter((t) => t.cashflow_unit_id === u.id).length;
                    return (
                      <option key={u.id} value={u.id}>
                        {u.name} ({count})
                      </option>
                    );
                  })}
              </optgroup>
            </select>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="p-8 text-center bg-[#FFFFFF] border border-[#EEEEEE] rounded-3xl space-y-2">
              <p className="text-xs font-bold text-[#242921]">Belum Ada Transaksi</p>
              <p className="text-[11px] text-[#666E61]">
                {selectedPosFilter === "ALL"
                  ? "Klik tombol di atas untuk mencatat transaksi perdana."
                  : "Belum ada transaksi pada pos yang dipilih."}
              </p>
            </div>
          ) : (
            filteredTransactions.map((tx) => {
              const unit = cashflowUnits.find((u) => u.id === tx.cashflow_unit_id);
              const wallet = wallets.find((w) => w.id === (tx.wallet_id || "w-bca"));
              const isIncome = unit?.unit_type === "INCOME";
              const mainTitle =
                tx.notes?.trim() || unit?.category || unit?.name || "Transaksi";
              const walletVisual = getWalletVisual(wallet);
              const WalletBadgeIcon = walletVisual.Icon;

              return (
                <div
                  key={tx.id}
                  className="bg-[#FFFFFF] border border-[#E2E7FF]/80 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`relative w-10 h-10 rounded-2xl flex flex-col items-center justify-center shrink-0 mt-0.5 ${walletVisual.bg} ${walletVisual.text}`}
                      title={wallet?.name || "BCA Utama"}
                    >
                      <WalletBadgeIcon className="w-3.5 h-3.5" />
                      <span className="text-[8px] font-extrabold leading-none mt-0.5 tracking-tight">
                        {walletVisual.label}
                      </span>
                      {isIncome && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#006E4B] text-white flex items-center justify-center shadow-xs">
                          <ArrowDownLeft className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-xs text-[#131B2E] truncate">
                        {mainTitle}
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap mt-1">
                        {tx.tag && (
                          <span className="text-[9px] px-2 py-0.5 rounded-full font-bold bg-[#ACEDFF]/70 text-[#004E5C]">
                            #{tx.tag}
                          </span>
                        )}
                        <span className="text-[9px] px-2 py-0.5 rounded-full font-semibold bg-[#F2F3FF] text-[#464555]">
                          {wallet?.name || "BCA Utama"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <span
                        className={`font-bold text-xs block ${
                          isIncome ? "text-emerald-600" : "text-[#242921]"
                        }`}
                      >
                        {isIncome ? `+${formatRupiah(tx.amount)}` : `-${formatRupiah(tx.amount)}`}
                      </span>
                      <span className="text-[10px] text-[#777587] block mt-0.5">{tx.date}</span>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={() => onEditTransaction(tx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#2196F3] hover:bg-[#E3F2FD] transition cursor-pointer"
                        title="Edit transaksi ini"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDeleteTx({
                            id: tx.id,
                            label: unit?.name || "Transaksi",
                            amount: tx.amount,
                          })
                        }
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        title="Hapus transaksi ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeleteTx)}
        title="Hapus Transaksi?"
        message={
          pendingDeleteTx
            ? `Yakin mau menghapus transaksi '${pendingDeleteTx.label}' sebesar ${formatRupiah(pendingDeleteTx.amount)}? Saldo bank dan realisasi bulan ini akan disesuaikan kembali.`
            : ""
        }
        onConfirm={() => {
          if (pendingDeleteTx) {
            onDeleteTransaction(pendingDeleteTx.id);
            setPendingDeleteTx(null);
          }
        }}
        onCancel={() => setPendingDeleteTx(null)}
      />
    </div>
  );
};

