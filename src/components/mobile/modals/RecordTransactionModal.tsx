"use client";

import React, { useState, useEffect, useMemo } from "react";
import { formatRupiah } from "@/lib/utils";
import { CurrencyInput } from "@/components/common/CurrencyInput";
import {
  X,
  Receipt,
  ArrowDownLeft,
  Search,
  Sparkles,
  Check,
  CheckCircle2,
  Landmark,
  ChevronDown,
  Delete,
} from "lucide-react";
import { BudgetPeriodItem, CashflowUnit, CashflowTransaction, Wallet } from "@/types";

interface RecordTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  budgetItems: BudgetPeriodItem[];
  cashflowUnits: CashflowUnit[];
  transactions?: CashflowTransaction[];
  wallets?: Wallet[];
  preselectedUnitId?: string;
  defaultType?: "EXPENSE" | "INCOME";
  selectedMonth: string;
  editingTransaction?: CashflowTransaction | null;
  onSaveTransaction: (
    data: {
      period_id: string;
      cashflow_unit_id: string;
      amount: number;
      date: string;
      notes?: string;
      tag?: string;
      wallet_id?: string;
    },
    options?: { markSettled?: boolean },
    editingTxId?: string
  ) => void;
}

export const RecordTransactionModal: React.FC<RecordTransactionModalProps> = ({
  isOpen,
  onClose,
  budgetItems,
  cashflowUnits,
  transactions = [],
  wallets = [],
  preselectedUnitId,
  defaultType = "EXPENSE",
  selectedMonth,
  editingTransaction,
  onSaveTransaction,
}) => {
  const [txType, setTxType] = useState<"EXPENSE" | "INCOME">(defaultType);
  const [txNominal, setTxNominal] = useState<number>(0);
  const [txUnitId, setTxUnitId] = useState<string>("");
  const [txUnitSearch, setTxUnitSearch] = useState<string>("");
  const [txNotes, setTxNotes] = useState<string>("");
  const [txTag, setTxTag] = useState<string>("");
  const [customTagInput, setCustomTagInput] = useState<string>("");
  const [txWalletId, setTxWalletId] = useState<string>("w-bca");
  const [isUnitDropdownOpen, setIsUnitDropdownOpen] = useState<boolean>(false);
  const [isWalletPickerOpen, setIsWalletPickerOpen] = useState<boolean>(false);
  const [txDate, setTxDate] = useState<string>("");
  const [isSettled, setIsSettled] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTransaction) {
      const unit = cashflowUnits.find((u) => u.id === editingTransaction.cashflow_unit_id);
      const isInc = unit?.unit_type === "INCOME";
      setTxType(isInc ? "INCOME" : "EXPENSE");
      setTxNominal(editingTransaction.amount);
      setTxUnitId(editingTransaction.cashflow_unit_id);
      setTxNotes(editingTransaction.notes || "");
      setTxTag(editingTransaction.tag || "");
      setCustomTagInput("");
      setTxWalletId(editingTransaction.wallet_id || "w-bca");
      setTxUnitSearch("");
      setTxDate(editingTransaction.date);

      const targetBudgetItem = budgetItems.find((i) => i.cashflow_unit_id === editingTransaction.cashflow_unit_id);
      setIsSettled(Boolean(targetBudgetItem?.is_realized));
      return;
    }

    setTxType(defaultType);
    setTxNominal(0);
    setTxNotes("");
    setTxTag("");
    setCustomTagInput("");
    setTxWalletId(wallets[0]?.id || "w-bca");
    setTxUnitSearch("");
    setIsSettled(false);
    setTxDate(new Date().toISOString().slice(0, 10));

    if (defaultType === "EXPENSE") {
      if (preselectedUnitId) {
        setTxUnitId(preselectedUnitId);
      } else if (budgetItems.length > 0) {
        const uncompletedItem = budgetItems.find((item) => {
          const spent = item.realization_amount ?? item.projection_amount ?? 0;
          return !( (item.budget_amount > 0 && spent >= item.budget_amount) || item.is_realized );
        });
        setTxUnitId(uncompletedItem ? uncompletedItem.cashflow_unit_id : budgetItems[0].cashflow_unit_id);
      }
    } else {
      const incUnits = cashflowUnits.filter((u) => u.unit_type === "INCOME" && u.is_active);
      if (preselectedUnitId) {
        setTxUnitId(preselectedUnitId);
      } else if (incUnits.length > 0) {
        setTxUnitId(incUnits[0].id);
      }
    }
  }, [isOpen, defaultType, preselectedUnitId, budgetItems, cashflowUnits, editingTransaction]);

  // Search filter for modal Cashflow Unit selection (Expenses)
  const filteredModalBudgetItems = useMemo(() => {
    const q = txUnitSearch.toLowerCase().trim();
    const list = budgetItems.filter((item) => {
      if (!q) return true;
      const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
      return (
        unit?.name.toLowerCase().includes(q) ||
        unit?.code.toLowerCase().includes(q)
      );
    });

    // Uncompleted items first, completed (100%) items below
    return [...list].sort((a, b) => {
      const spentA = a.realization_amount ?? a.projection_amount ?? 0;
      const spentB = b.realization_amount ?? b.projection_amount ?? 0;
      const doneA = (a.budget_amount > 0 && spentA >= a.budget_amount) || a.is_realized ? 1 : 0;
      const doneB = (b.budget_amount > 0 && spentB >= b.budget_amount) || b.is_realized ? 1 : 0;
      return doneA - doneB;
    });
  }, [budgetItems, cashflowUnits, txUnitSearch]);

  const selectedBudgetItem = useMemo(() => {
    return budgetItems.find((i) => i.cashflow_unit_id === txUnitId);
  }, [budgetItems, txUnitId]);

  const spentSoFar = useMemo(() => {
    if (!selectedBudgetItem) return 0;
    const rawSpent = selectedBudgetItem.realization_amount ?? selectedBudgetItem.projection_amount ?? 0;
    if (editingTransaction && editingTransaction.cashflow_unit_id === selectedBudgetItem.cashflow_unit_id) {
      return Math.max(0, rawSpent - editingTransaction.amount);
    }
    return rawSpent;
  }, [selectedBudgetItem, editingTransaction]);

  const budgetAmount = selectedBudgetItem?.budget_amount || 0;
  const projectedTotal = spentSoFar + txNominal;
  const isAutoSettled = budgetAmount > 0 && projectedTotal >= budgetAmount;
  const variance = budgetAmount - projectedTotal;

  // Search filter for modal Income Unit selection
  const filteredModalIncomeUnits = useMemo(() => {
    const incUnits = cashflowUnits.filter((u) => u.unit_type === "INCOME" && u.is_active);
    if (!txUnitSearch.trim()) return incUnits;
    const q = txUnitSearch.toLowerCase().trim();
    return incUnits.filter(
      (u) => u.name.toLowerCase().includes(q) || u.code.toLowerCase().includes(q)
    );
  }, [cashflowUnits, txUnitSearch]);

  const selectedIncomeUnit = useMemo(() => {
    return cashflowUnits.find((u) => u.id === txUnitId && u.unit_type === "INCOME");
  }, [cashflowUnits, txUnitId]);

  const activeUnit = useMemo(() => {
    return cashflowUnits.find((u) => u.id === txUnitId);
  }, [cashflowUnits, txUnitId]);

  // Quick tag suggestions based on unit name/category + historical tags used on this unit
  const suggestedTags = useMemo(() => {
    const unitNameLower = (activeUnit?.name || "").toLowerCase();
    const unitCatLower = (activeUnit?.category || "").toLowerCase();
    const defaults: string[] = [];
    if (unitNameLower.includes("belanja") || unitNameLower.includes("pantry") || unitNameLower.includes("makan")) {
      defaults.push("Makan", "Minimarket", "Jajan/Kopi", "Rumah Tangga");
    } else if (unitNameLower.includes("akomodasi") || unitNameLower.includes("transport") || unitCatLower.includes("akomodasi")) {
      defaults.push("Bensin", "Parkir/Tol", "Ojek", "Dinas");
    }
    const historical = transactions
      .filter((t) => t.cashflow_unit_id === txUnitId && t.tag)
      .map((t) => t.tag as string);
    return Array.from(new Set([...defaults, ...historical, ...(txTag ? [txTag] : [])]));
  }, [activeUnit, transactions, txUnitId, txTag]);

  // Smart autocomplete suggestions for notes from historical transactions on this unit
  const noteSuggestions = useMemo(() => {
    if (!txUnitId) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    const query = txNotes.trim().toLowerCase();

    for (const t of transactions) {
      if (t.cashflow_unit_id !== txUnitId || !t.notes) continue;
      const clean = t.notes.trim();
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) continue;
      if (query && !key.includes(query)) continue;
      if (query && key === query) continue;
      seen.add(key);
      list.push(clean);
      if (list.length >= 6) break;
    }
    return list;
  }, [transactions, txUnitId, txNotes]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (txNominal <= 0 || !txUnitId) return;

    const finalTag = (txTag || customTagInput).trim() || undefined;

    onSaveTransaction(
      {
        period_id: selectedMonth,
        cashflow_unit_id: txUnitId,
        amount: txNominal,
        date: txDate,
        notes: txNotes.trim() || undefined,
        tag: finalTag,
        wallet_id: txWalletId || "w-bca",
      },
      txType === "EXPENSE" ? { markSettled: isSettled } : undefined,
      editingTransaction?.id
    );
  };

  if (!isOpen) return null;

  const activeWallets = wallets.filter((w) => w.is_active);
  const selectedWallet = activeWallets.find((w) => w.id === txWalletId) || activeWallets[0];
  const remainingBudget = selectedBudgetItem
    ? Math.max(0, selectedBudgetItem.budget_amount - spentSoFar)
    : 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#131B2E]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
      <div className="bg-[#FFFFFF] w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#3525CD]" />
              <h3 className="text-base font-extrabold text-[#131B2E]">
                {editingTransaction
                  ? "Edit Transaksi"
                  : txType === "EXPENSE"
                  ? "Catat Transaksi Baru"
                  : "Catat Pemasukan Baru"}
              </h3>
            </div>
            <p className="text-[11px] text-[#464555] mt-0.5">
              {editingTransaction
                ? "Perbarui nominal, tanggal, pos, atau keterangan transaksi."
                : "Input mutasi transaksi ke dalam pos anggaran keuanganmu."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full bg-[#F2F3FF] hover:bg-[#EAEDFF] text-[#464555] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Type Switcher: Pengeluaran vs Pemasukan */}
        <div className="flex items-center p-1 bg-[#F2F3FF] rounded-full">
          <button
            type="button"
            onClick={() => {
              setTxType("EXPENSE");
              if (budgetItems.length > 0) {
                const uncompletedItem = budgetItems.find((item) => {
                  const spent = item.realization_amount ?? item.projection_amount ?? 0;
                  return !( (item.budget_amount > 0 && spent >= item.budget_amount) || item.is_realized );
                });
                setTxUnitId(uncompletedItem ? uncompletedItem.cashflow_unit_id : budgetItems[0].cashflow_unit_id);
              }
              setTxNominal(0);
            }}
            className={`flex-1 py-2 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              txType === "EXPENSE"
                ? "bg-white text-[#3525CD] shadow-xs"
                : "text-[#464555] hover:text-[#131B2E]"
            }`}
          >
            <span>Pengeluaran</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTxType("INCOME");
              const incUnits = cashflowUnits.filter((u) => u.unit_type === "INCOME" && u.is_active);
              if (incUnits.length > 0) {
                setTxUnitId(incUnits[0].id);
              }
              setTxNominal(0);
            }}
            className={`flex-1 py-2 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              txType === "INCOME"
                ? "bg-white text-[#006E4B] shadow-xs"
                : "text-[#464555] hover:text-[#131B2E]"
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            <span>Pemasukan</span>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Field 1: Pilih Pos Pengeluaran / Sumber Pemasukan (Searchable Combobox) */}
          {txType === "EXPENSE" ? (
            <div className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#131B2E]">
                  Pilih Cashflow Item <span className="text-[#BA1A1A]">*</span>
                </label>
                {selectedBudgetItem && (
                  <span className="text-[10px] font-bold text-[#004E5C] bg-[#ACEDFF]/75 px-2.5 py-0.5 rounded-full">
                    Sisa Budget: {formatRupiah(remainingBudget)}
                  </span>
                )}
              </div>

              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#777587]" />
                <input
                  type="text"
                  placeholder={activeUnit ? `${activeUnit.name} (ketik untuk ganti...)` : "Cari pos pengeluaran..."}
                  value={isUnitDropdownOpen ? txUnitSearch : (activeUnit?.name || txUnitSearch)}
                  onFocus={() => {
                    setTxUnitSearch("");
                    setIsUnitDropdownOpen(true);
                  }}
                  onClick={() => {
                    if (!isUnitDropdownOpen) {
                      setTxUnitSearch("");
                      setIsUnitDropdownOpen(true);
                    }
                  }}
                  onChange={(e) => {
                    setTxUnitSearch(e.target.value);
                    setIsUnitDropdownOpen(true);
                  }}
                  className="w-full pl-9 pr-9 py-2.5 text-xs bg-[#F2F3FF] rounded-2xl text-[#131B2E] font-semibold placeholder:text-[#464555] focus:outline-hidden focus:ring-2 focus:ring-[#3525CD]/30"
                />
                {txUnitSearch ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTxUnitSearch("");
                      setIsUnitDropdownOpen(true);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#777587] hover:text-[#131B2E] p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsUnitDropdownOpen((v) => !v)}
                    aria-label="Toggle daftar pos"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#777587] hover:text-[#131B2E] p-1 cursor-pointer"
                  >
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isUnitDropdownOpen ? "rotate-180" : ""}`} />
                  </button>
                )}
              </div>

              {!isUnitDropdownOpen && (
                <p className="text-[10px] text-[#777587] mt-1 px-1">
                  {activeUnit
                    ? `Terpilih: ${activeUnit.name} • Ketik atau tap untuk ganti pos`
                    : "Ketik untuk mencari dan memilih pos anggaran..."}
                </p>
              )}

              {/* Floating Combobox Dropdown */}
              {isUnitDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-48 overflow-y-auto border border-[#E2E7FF] rounded-2xl divide-y divide-[#F2F3FF] bg-[#FFFFFF] shadow-xl">
                  {filteredModalBudgetItems.length === 0 ? (
                    <div className="p-3 text-center text-xs text-[#464555]">
                      {budgetItems.length === 0
                        ? "Belum ada item anggaran di bulan ini"
                        : "Tidak ada pos yang cocok"}
                    </div>
                  ) : (
                    filteredModalBudgetItems.map((item) => {
                      const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
                      const isSelected = txUnitId === item.cashflow_unit_id;
                      const spent = item.realization_amount ?? item.projection_amount ?? 0;
                      const isCompleted =
                        (item.budget_amount > 0 && spent >= item.budget_amount) || item.is_realized;

                      return (
                        <button
                          type="button"
                          key={item.id}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setTxUnitId(item.cashflow_unit_id);
                            setTxUnitSearch("");
                            setIsUnitDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left transition cursor-pointer ${
                            isSelected
                              ? "bg-[#3525CD] text-white font-bold"
                              : "hover:bg-[#F2F3FF] text-[#131B2E]"
                          }`}
                        >
                          <span className="text-xs truncate font-medium flex items-center gap-1.5">
                            <span>{unit?.name || "Cashflow Item"}</span>
                            {isCompleted && (
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                                  isSelected
                                    ? "bg-white/20 text-white"
                                    : "bg-[#6FFBBF]/60 text-[#005236]"
                                }`}
                              >
                                100%
                              </span>
                            )}
                          </span>
                          <span
                            className={`text-xs shrink-0 ml-3 font-bold ${
                              isSelected ? "text-white" : "text-[#3525CD]"
                            }`}
                          >
                            {formatRupiah(item.budget_amount)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#131B2E]">
                  Pilih Sumber Pemasukan <span className="text-[#BA1A1A]">*</span>
                </label>
                {selectedIncomeUnit && (
                  <span className="text-[10px] font-bold text-[#005236] bg-[#6FFBBF]/60 px-2.5 py-0.5 rounded-full">
                    {selectedIncomeUnit.name}
                  </span>
                )}
              </div>

              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#777587]" />
                <input
                  type="text"
                  placeholder={selectedIncomeUnit ? `${selectedIncomeUnit.name} (ketik untuk ganti...)` : "Cari sumber pemasukan..."}
                  value={isUnitDropdownOpen ? txUnitSearch : (selectedIncomeUnit?.name || txUnitSearch)}
                  onFocus={() => {
                    setTxUnitSearch("");
                    setIsUnitDropdownOpen(true);
                  }}
                  onClick={() => {
                    if (!isUnitDropdownOpen) {
                      setTxUnitSearch("");
                      setIsUnitDropdownOpen(true);
                    }
                  }}
                  onChange={(e) => {
                    setTxUnitSearch(e.target.value);
                    setIsUnitDropdownOpen(true);
                  }}
                  className="w-full pl-9 pr-9 py-2.5 text-xs bg-[#F2F3FF] rounded-2xl text-[#131B2E] font-semibold placeholder:text-[#464555] focus:outline-hidden focus:ring-2 focus:ring-[#006E4B]/30"
                />
                <button
                  type="button"
                  onClick={() => setIsUnitDropdownOpen((v) => !v)}
                  aria-label="Toggle daftar pemasukan"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#777587] hover:text-[#131B2E] p-1 cursor-pointer"
                >
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isUnitDropdownOpen ? "rotate-180" : ""}`} />
                </button>
              </div>

              {isUnitDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-48 overflow-y-auto border border-[#E2E7FF] rounded-2xl divide-y divide-[#F2F3FF] bg-[#FFFFFF] shadow-xl">
                  {filteredModalIncomeUnits.length === 0 ? (
                    <div className="p-3 text-center text-xs text-[#464555]">
                      Belum ada sumber pemasukan yang cocok.
                    </div>
                  ) : (
                    filteredModalIncomeUnits.map((u) => {
                      const isSelected = txUnitId === u.id;
                      return (
                        <button
                          type="button"
                          key={u.id}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setTxUnitId(u.id);
                            setTxUnitSearch("");
                            setIsUnitDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left transition cursor-pointer ${
                            isSelected
                              ? "bg-[#006E4B] text-white font-bold"
                              : "hover:bg-[#F2F3FF] text-[#131B2E]"
                          }`}
                        >
                          <span className="text-xs truncate font-medium">{u.name}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isSelected ? "bg-white/20 text-white" : "bg-[#6FFBBF]/60 text-[#005236]"
                            }`}
                          >
                            Income
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Field 2: Nominal Transaksi & Quick Pills */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#131B2E]">
                Nominal Transaksi <span className="text-[#BA1A1A]">*</span>
              </label>
              <span className="text-[10px] text-[#777587] font-medium">Bebas biaya admin</span>
            </div>

            <div className="bg-[#F2F3FF] rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span className="text-lg font-extrabold text-[#3525CD] shrink-0">Rp</span>
                <CurrencyInput
                  value={txNominal}
                  onChange={setTxNominal}
                  textAlign="left"
                  placeholder="0"
                  className="w-full bg-transparent text-xl font-extrabold text-[#131B2E] focus:outline-hidden"
                />
              </div>
              {txNominal > 0 && (
                <button
                  type="button"
                  onClick={() => setTxNominal(0)}
                  aria-label="Reset nominal"
                  className="p-1.5 text-[#777587] hover:text-[#BA1A1A] transition cursor-pointer shrink-0"
                >
                  <Delete className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick Action Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {txType === "EXPENSE" && selectedBudgetItem && selectedBudgetItem.budget_amount > 0 && (
                <button
                  type="button"
                  onClick={() => setTxNominal(remainingBudget > 0 ? remainingBudget : selectedBudgetItem.budget_amount)}
                  className="px-3 py-1 text-[11px] font-bold bg-[#E2DFFF] text-[#3323CC] hover:bg-[#C3C0FF]/60 transition rounded-full inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Isi Sesuai Budget ({formatRupiah(remainingBudget > 0 ? remainingBudget : selectedBudgetItem.budget_amount)})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setTxNominal((prev) => prev + 50000)}
                className="px-3 py-1 text-[11px] font-bold bg-[#F2F3FF] hover:bg-[#EAEDFF] text-[#464555] rounded-full transition cursor-pointer"
              >
                +Rp 50rb
              </button>
              <button
                type="button"
                onClick={() => setTxNominal((prev) => prev + 100000)}
                className="px-3 py-1 text-[11px] font-bold bg-[#F2F3FF] hover:bg-[#EAEDFF] text-[#464555] rounded-full transition cursor-pointer"
              >
                +Rp 100rb
              </button>
            </div>
          </div>

          {/* Field 2b: Sumber Dana / Wallet Combobox (Floating Dropdown, Row with Balance) */}
          {activeWallets.length > 0 && selectedWallet && (
            <div className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#131B2E]">
                  {txType === "INCOME" ? "Masuk ke Wallet" : "Sumber Dana / Wallet"}
                </label>
                <span className="text-[10px] font-bold text-[#3525CD]">
                  {activeWallets.length} Aktif
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsWalletPickerOpen((v) => !v)}
                className="w-full bg-[#F2F3FF]/80 hover:bg-[#EAEDFF] rounded-2xl p-3 flex items-center justify-between gap-3 transition cursor-pointer text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#3525CD] to-[#4F46E5] text-white flex items-center justify-center shrink-0">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-[#131B2E] truncate block">
                      {selectedWallet.name}
                    </span>
                    <span className="text-[11px] text-[#464555] block">
                      Saldo: {formatRupiah(selectedWallet.balance)}
                    </span>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#464555] transition-transform shrink-0 ${
                    isWalletPickerOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isWalletPickerOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-56 overflow-y-auto bg-[#FFFFFF] border border-[#E2E7FF] rounded-2xl shadow-xl divide-y divide-[#F2F3FF]">
                  {activeWallets.map((w) => {
                    const active = txWalletId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          setTxWalletId(w.id);
                          setIsWalletPickerOpen(false);
                        }}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                          active ? "bg-[#3525CD] text-white" : "hover:bg-[#F2F3FF] text-[#131B2E]"
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold block truncate">{w.name}</span>
                          <span
                            className={`text-[10px] font-semibold ${
                              active ? "text-white/80" : "text-[#777587]"
                            }`}
                          >
                            {w.wallet_group}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-extrabold shrink-0 ${
                            active ? "text-white" : "text-[#131B2E]"
                          }`}
                        >
                          {formatRupiah(w.balance)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Field 2c: Tag / Label Transaksi */}
          {txType === "EXPENSE" && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#131B2E]">Tag / Label Transaksi</label>
                <span className="text-[10px] text-[#777587]">Opsional</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {suggestedTags.map((tag) => {
                  const active = txTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTxTag(active ? "" : tag)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                        active
                          ? "bg-[#00687A] text-white shadow-2xs"
                          : "bg-[#ACEDFF]/70 text-[#004E5C] hover:bg-[#ACEDFF]"
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
                <input
                  type="text"
                  placeholder="+ Tag Lain"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && customTagInput.trim()) {
                      e.preventDefault();
                      setTxTag(customTagInput.trim());
                      setCustomTagInput("");
                    }
                  }}
                  onBlur={() => {
                    if (customTagInput.trim()) {
                      setTxTag(customTagInput.trim());
                      setCustomTagInput("");
                    }
                  }}
                  className="w-24 bg-[#F2F3FF] rounded-full px-3 py-1 text-[11px] font-semibold text-[#3525CD] placeholder:text-[#3525CD] focus:outline-hidden focus:ring-2 focus:ring-[#3525CD]/30"
                />
              </div>
            </div>
          )}

          {/* Field 3: Catatan & Deskripsi + Smart Autocomplete */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#131B2E]">Catatan & Deskripsi</label>
              <span className="text-[10px] text-[#777587]">Opsional</span>
            </div>
            <input
              type="text"
              placeholder={
                txType === "EXPENSE"
                  ? "misal: Beli pertamax di SPBU KM 19, makan malam..."
                  : "misal: Gaji bulan ini, freelance website..."
              }
              value={txNotes}
              onChange={(e) => setTxNotes(e.target.value)}
              className="w-full bg-[#F2F3FF] rounded-2xl px-3.5 py-2.5 text-xs text-[#131B2E] placeholder:text-[#777587] focus:outline-hidden focus:ring-2 focus:ring-[#3525CD]/30"
            />
            {noteSuggestions.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                {noteSuggestions.map((note) => (
                  <button
                    key={note}
                    type="button"
                    onClick={() => setTxNotes(note)}
                    className="px-2.5 py-0.5 rounded-full bg-[#EAEDFF] hover:bg-[#E2DFFF] text-[#3525CD] text-[10px] font-semibold transition cursor-pointer"
                  >
                    {note}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Field 4: Tanggal Transaksi */}
          <div>
            <label className="text-xs font-bold text-[#131B2E] block mb-1.5">
              Tanggal Transaksi
            </label>
            <input
              type="date"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className="w-full bg-[#F2F3FF] rounded-2xl px-3.5 py-2.5 text-xs text-[#131B2E] focus:outline-hidden focus:ring-2 focus:ring-[#3525CD]/30"
              required
            />
          </div>

          {/* Field 5: Switch Tandai Selesai (Hanya untuk Expense) */}
          {txType === "EXPENSE" && selectedBudgetItem && selectedBudgetItem.budget_amount > 0 && (
            <div className="bg-[#F2F3FF]/60 rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                      isAutoSettled || isSettled
                        ? "bg-[#6FFBBF]/60 text-[#005236]"
                        : "bg-white text-[#777587]"
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-[#131B2E]">
                      Tandai CF Unit Selesai
                    </h4>
                    <p className="text-[10px] text-[#464555] truncate">
                      {isAutoSettled
                        ? "Plafon tercapai (Otomatis selesai)"
                        : isSettled
                        ? variance > 0
                          ? `Selesai & hemat ${formatRupiah(variance)}`
                          : "Ditandai selesai untuk bulan ini"
                        : "Aktifkan jika pengeluaran pos ini sudah final"}
                    </p>
                  </div>
                </div>

                {isAutoSettled ? (
                  <span className="text-[10px] font-bold text-[#005236] bg-[#6FFBBF]/60 px-2.5 py-0.5 rounded-full shrink-0">
                    Auto Lunas
                  </span>
                ) : (
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={isSettled}
                      onChange={(e) => setIsSettled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5.5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-[#006E4B]"></div>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Submit Button */}
          <div className="space-y-1.5 pt-1">
            <button
              type="submit"
              disabled={txNominal <= 0 || !txUnitId}
              className={`w-full py-3.5 rounded-full font-extrabold text-sm transition flex items-center justify-center gap-2 cursor-pointer ${
                txNominal <= 0 || !txUnitId
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                  : txType === "INCOME"
                  ? "bg-[#006E4B] hover:bg-[#005236] text-white active:scale-[0.99]"
                  : "bg-gradient-to-r from-[#3525CD] to-[#4F46E5] hover:brightness-110 text-white active:scale-[0.99] shadow-[0_8px_20px_-4px_rgba(79,70,229,0.45)]"
              }`}
            >
              <span>
                {editingTransaction
                  ? "Simpan Perubahan"
                  : "Simpan Transaksi"}{" "}
                {txNominal > 0 ? `(${formatRupiah(txNominal)})` : ""}
              </span>
            </button>
            <p className="text-[10px] text-center text-[#777587]">
              Saldo & mutasi pos anggaran langsung terupdate seketika
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};

