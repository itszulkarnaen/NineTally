"use client";

import React, { useState, useEffect } from "react";
import { useApp, getNextMonthKey, getPreviousMonthKey } from "@/context/AppContext";
import { formatRupiah } from "@/lib/utils";
import { CurrencyInput } from "@/components/common/CurrencyInput";
import { ConfirmDeleteModal } from "@/components/common/ConfirmDeleteModal";
import {
  Sliders,
  CheckCircle2,
  Plus,
  Trash2,
  Save,
  GripVertical,
  Check,
  Copy,
  Sparkles,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Settings2,
  X,
} from "lucide-react";
import { UnitType, UrgencyLevel } from "@/types";

export const BudgetTab: React.FC = () => {
  const {
    cashflowUnits,
    categories,
    assets,
    createCashflowUnit,
    selectedMonth,
    currentMonthData,
    addItemToCurrentMonth,
    removeItemFromCurrentMonth,
    updateItemBudgetAmount,
    updateMonthIncome,
    saveCurrentMonthBudget,
    copyPreviousMonthBudget,
    getPreviousMonthUnitNominal,
    payrollSettings,
    updatePayrollSettings,
    transactions,
  } = useApp();

  const budgetItems = currentMonthData.items;

  const [isSavedToast, setIsSavedToast] = useState(false);
  const [isCopiedToast, setIsCopiedToast] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [pendingRemoveItem, setPendingRemoveItem] = useState<{ id: string; name: string } | null>(null);

  // Quick-create CF Item directly in Budgeting
  const [isNewUnitOpen, setIsNewUnitOpen] = useState(false);
  const [newUnitName, setNewUnitName] = useState("");
  const [newUnitType, setNewUnitType] = useState<UnitType>("EXPENSE");
  const [newUnitCategory, setNewUnitCategory] = useState("");
  const [newUnitAssetId, setNewUnitAssetId] = useState("");
  const [newUnitUrgency, setNewUnitUrgency] = useState<UrgencyLevel>("NORMAL");
  const [newUnitBudget, setNewUnitBudget] = useState<number>(100000);
  const [newUnitError, setNewUnitError] = useState<string | null>(null);
  const [isCreatingUnit, setIsCreatingUnit] = useState(false);

  const handleQuickCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewUnitError(null);
    setIsCreatingUnit(true);

    const catCode =
      newUnitType === "EXPENSE" ? newUnitCategory || categories[0]?.code : undefined;
    const assetId =
      newUnitType === "ASSET" ? newUnitAssetId || assets[0]?.id : undefined;

    const res = await createCashflowUnit({
      code: "",
      name: newUnitName,
      unit_type: newUnitType,
      category: catCode,
      default_urgency: newUnitUrgency,
      linked_asset_id: assetId,
    });
    setIsCreatingUnit(false);

    if (!res.success || !res.createdUnit) {
      setNewUnitError(res.message || "Gagal membuat CF Item baru.");
      return;
    }

    addItemToCurrentMonth(res.createdUnit.id, newUnitBudget, res.createdUnit);
    setNewUnitName("");
    setNewUnitBudget(100000);
    setIsNewUnitOpen(false);
  };

  const prevMonthKey = getPreviousMonthKey(selectedMonth);
  const nextMonthKey = getNextMonthKey(selectedMonth);

  // Payday Engine: Identify target INCOME unit
  const targetIncomeUnit =
    cashflowUnits.find((u) => u.id === payrollSettings.target_unit_id) ||
    cashflowUnits.find((u) => u.unit_type === "INCOME");
  const incomeUnitId = targetIncomeUnit ? targetIncomeUnit.id : payrollSettings.target_unit_id;
  const paydayTxInCurrentMonth = transactions.find(
    (t) =>
      t.period_id === selectedMonth &&
      (t.cashflow_unit_id === incomeUnitId || (t.notes && t.notes.toLowerCase().includes("gaji")))
  );

  // Auto-ensure CF Unit Gaji (targetIncomeUnit) is in current month's items so it can be recorded at end of selectedMonth for nextMonthKey
  useEffect(() => {
    if (!targetIncomeUnit) return;
    const hasSalaryItem = budgetItems.some((item) => item.cashflow_unit_id === targetIncomeUnit.id);
    if (!hasSalaryItem && budgetItems.length > 0 && payrollSettings.monthly_salary > 0) {
      addItemToCurrentMonth(targetIncomeUnit.id, payrollSettings.monthly_salary);
    }
  }, [selectedMonth, targetIncomeUnit?.id, budgetItems.length]);

  // Separate INCOME items vs Outflow (EXPENSE & ASSET) items
  const outflowItems = budgetItems.filter((item) => {
    const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
    return unit?.unit_type !== "INCOME";
  });

  const incomeItems = budgetItems.filter((item) => {
    const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
    return unit?.unit_type === "INCOME";
  });

  // Rollover Salary Logic:
  // Gaji dicatat di bulan berjalan (e.g. Oktober), namun digunakan untuk anggaran bulan berikutnya (e.g. November).
  // Maka anggaran bulan selectedMonth (e.g. November) berasal dari Gaji bulan prevMonthKey (e.g. Oktober).
  const prevMonthSalaryNominal = targetIncomeUnit
    ? getPreviousMonthUnitNominal(targetIncomeUnit.id)
    : null;

  const baseSalaryForCurrentMonth = payrollSettings.next_month_allocation
    ? prevMonthSalaryNominal ?? (currentMonthData.salary_budget || payrollSettings.monthly_salary)
    : 0;

  // Additional INCOME units in current month that are NOT the rollover salary unit (or all INCOME units if next_month_allocation is off)
  const additionalIncomeFromUnits = incomeItems.reduce((acc, item) => {
    const isRolloverSalary =
      payrollSettings.next_month_allocation && item.cashflow_unit_id === incomeUnitId;
    return isRolloverSalary ? acc : acc + item.budget_amount;
  }, 0);

  const totalIncomeAvailable = baseSalaryForCurrentMonth + additionalIncomeFromUnits;
  const totalBudgetPlanned = outflowItems.reduce((acc, curr) => acc + curr.budget_amount, 0);
  const remainingToAllocate = totalIncomeAvailable - totalBudgetPlanned;

  // Local state for Payroll Engine UI
  const [isPayrollSettingsOpen, setIsPayrollSettingsOpen] = useState(false);
  const [payrollSalaryInput, setPayrollSalaryInput] = useState<number>(payrollSettings.monthly_salary);
  const [paydayDayInput, setPaydayDayInput] = useState<number>(payrollSettings.payday_day);
  const [isLastDayInput, setIsLastDayInput] = useState<boolean>(payrollSettings.is_last_day);
  const [payrollTargetBank, setPayrollTargetBank] = useState<"BCA" | "JAGO">(payrollSettings.target_bank);
  const [payrollTargetUnitId, setPayrollTargetUnitId] = useState<string>(payrollSettings.target_unit_id);
  const [payrollAutoPost, setPayrollAutoPost] = useState<boolean>(payrollSettings.auto_post_transaction);
  const [payrollNextMonthAlloc, setPayrollNextMonthAlloc] = useState<boolean>(payrollSettings.next_month_allocation);
  const [payrollToastMsg, setPayrollToastMsg] = useState<string | null>(null);

  // Sync payroll inputs when context settings change
  useEffect(() => {
    setPayrollSalaryInput(payrollSettings.monthly_salary);
    setPaydayDayInput(payrollSettings.payday_day);
    setIsLastDayInput(payrollSettings.is_last_day);
    setPayrollTargetBank(payrollSettings.target_bank);
    setPayrollTargetUnitId(payrollSettings.target_unit_id);
    setPayrollAutoPost(payrollSettings.auto_post_transaction);
    setPayrollNextMonthAlloc(payrollSettings.next_month_allocation);
  }, [payrollSettings]);

  const handleSavePayrollSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updatePayrollSettings({
      monthly_salary: payrollSalaryInput,
      payday_day: paydayDayInput,
      is_last_day: isLastDayInput,
      target_bank: payrollTargetBank,
      target_unit_id: payrollTargetUnitId,
      auto_post_transaction: payrollAutoPost,
      next_month_allocation: payrollNextMonthAlloc,
    });
    setPayrollToastMsg("Pengaturan siklus gajian berhasil disimpan!");
    setIsPayrollSettingsOpen(false);
    setTimeout(() => setPayrollToastMsg(null), 3000);
  };

  // Handle explicit Save Budget
  const handleSaveBudget = () => {
    updateMonthIncome(baseSalaryForCurrentMonth, additionalIncomeFromUnits);
    const success = saveCurrentMonthBudget();
    if (success) {
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
    }
  };

  // Handle Copy Previous Month's Budget
  const handleCopyPreviousMonth = () => {
    const success = copyPreviousMonthBudget();
    if (success) {
      setIsCopiedToast(true);
      setTimeout(() => setIsCopiedToast(false), 3000);
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const unitId = e.dataTransfer.getData("text/plain");
    if (unitId) {
      addItemToCurrentMonth(unitId);
    }
  };

  // Filter master units that are not yet in the current month's budget
  const availableUnits = cashflowUnits.filter(
    (u) => !budgetItems.some((item) => item.cashflow_unit_id === u.id)
  );

  const allocPct =
    totalIncomeAvailable > 0
      ? Math.min(100, Math.round((totalBudgetPlanned / totalIncomeAvailable) * 100))
      : 0;
  const healthPct =
    totalIncomeAvailable > 0
      ? Math.max(0, Math.min(100, Math.round((totalBudgetPlanned / totalIncomeAvailable) * 100)))
      : 0;
  const isBalanced = remainingToAllocate === 0 && totalIncomeAvailable > 0;
  const isOver = remainingToAllocate < 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* LEFT (9 cols): COMPACT TARGETING CONSOLE + 2-COL BUDGET ITEMS */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`xl:col-span-9 space-y-4 transition-colors rounded-3xl ${
          isDragOver ? "ring-2 ring-dashed ring-[#0284C7] bg-[#E0F2FE]/30 p-2 -m-2" : ""
        }`}
      >
        {/* 1. COMPACT TARGETING CONSOLE */}
        <div className="neo-card rounded-3xl p-4 sm:p-5 space-y-3.5">
          {/* Header + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#131B2E] tracking-tight">
                  Setup Anggaran ({selectedMonth})
                </h3>
                <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                  <span>
                    Gajian: {payrollSettings.is_last_day ? "Akhir Bulan" : `Tgl ${payrollSettings.payday_day}`} •{" "}
                    {formatRupiah(payrollSettings.monthly_salary)} ({payrollSettings.target_bank})
                  </span>
                  {paydayTxInCurrentMonth && (
                    <span className="text-[10px] font-bold text-[#005236] bg-[#6CF8BB]/60 px-2 py-0.2 rounded-full inline-flex items-center gap-0.5">
                      <CheckCircle2 className="w-2.5 h-2.5" /> Tercatat
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {isSavedToast && (
                <span className="text-[11px] font-bold text-[#005236] flex items-center gap-1 bg-[#6CF8BB]/50 px-2.5 py-1 rounded-full animate-in fade-in">
                  <Check className="w-3 h-3" /> Tersimpan!
                </span>
              )}
              {isCopiedToast && (
                <span className="text-[11px] font-bold text-[#0369A1] flex items-center gap-1 bg-[#E0F2FE] px-2.5 py-1 rounded-full animate-in fade-in">
                  <Sparkles className="w-3 h-3" /> Disalin!
                </span>
              )}
              <button
                type="button"
                onClick={() => setIsPayrollSettingsOpen(!isPayrollSettingsOpen)}
                className={`px-3 py-1.5 text-xs font-bold rounded-full transition flex items-center gap-1 cursor-pointer ${
                  isPayrollSettingsOpen
                    ? "bg-[#0284C7] text-white"
                    : "bg-[#F2F5FF] hover:bg-[#E0F2FE] text-[#0369A1]"
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Siklus</span>
                {isPayrollSettingsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {budgetItems.length === 0 && (
                <button
                  onClick={handleCopyPreviousMonth}
                  className="px-3 py-1.5 rounded-full bg-[#F0F7FD] hover:bg-[#E0F2FE] text-[#0369A1] text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                  title="Salin seluruh cashflow item dan nominal dari bulan sebelumnya"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Bulan Lalu</span>
                </button>
              )}
              <button
                onClick={handleSaveBudget}
                className="px-4 py-1.5 text-xs font-bold rounded-full transition flex items-center gap-1.5 shadow-[0_6px_16px_-4px_rgba(2,132,199,0.35)] cursor-pointer bg-gradient-to-r from-[#006194] to-[#0284C7] hover:brightness-110 text-white"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Budget</span>
              </button>
            </div>
          </div>

          {/* 3 Compact KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="bg-[#F2F5FF] rounded-2xl px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Modal Anggaran
                </span>
                <span className="text-[9px] font-bold text-[#0369A1] bg-[#E0F2FE] px-2 py-0.5 rounded-full">
                  {payrollSettings.next_month_allocation ? `Gaji ${prevMonthKey}` : "Bulan Ini"}
                </span>
              </div>
              <span className="text-base font-extrabold text-[#131B2E] font-inter block mt-1">
                {formatRupiah(totalIncomeAvailable)}
              </span>
            </div>

            <div className="bg-[#F2F5FF] rounded-2xl px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Dialokasikan
                </span>
                <span className="text-[9px] font-bold text-[#005236] bg-[#6CF8BB]/50 px-2 py-0.5 rounded-full">
                  {allocPct}%
                </span>
              </div>
              <span className="text-base font-extrabold text-[#131B2E] font-inter block mt-1">
                {formatRupiah(totalBudgetPlanned)}
              </span>
              <div className="h-1 w-full bg-[#DAE2FD] rounded-full overflow-hidden mt-1.5">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isOver ? "bg-rose-500" : "bg-[#10B981]"
                  }`}
                  style={{ width: `${allocPct}%` }}
                />
              </div>
            </div>

            <div className={`rounded-2xl px-3.5 py-2.5 ${isOver ? "bg-[#FFE4E6]" : "bg-[#F2F5FF]"}`}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Sisa Anggaran
                </span>
                <span
                  className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                    isOver ? "bg-rose-200 text-rose-800" : "bg-[#E0F2FE] text-[#0369A1]"
                  }`}
                >
                  {isOver ? "Over" : isBalanced ? "Seimbang" : "Zero-Base"}
                </span>
              </div>
              <span
                className={`text-base font-extrabold font-inter block mt-1 ${
                  isOver ? "text-[#B90538]" : "text-[#131B2E]"
                }`}
              >
                {formatRupiah(remainingToAllocate)}
              </span>
            </div>
          </div>

          {payrollToastMsg && (
            <div className="text-xs font-bold text-[#005236] bg-[#6CF8BB]/40 rounded-xl px-3 py-1.5 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{payrollToastMsg}</span>
            </div>
          )}

          {isPayrollSettingsOpen && (
            <form
              onSubmit={handleSavePayrollSettings}
              className="pt-3 border-t border-[#E2E8F0] space-y-3 bg-[#F8FAFC] rounded-2xl p-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#475569] font-semibold block mb-1">
                    Nominal Gaji Pokok
                  </label>
                  <CurrencyInput
                    value={payrollSalaryInput}
                    onChange={setPayrollSalaryInput}
                    textAlign="left"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-[#475569] font-semibold block mb-1">
                    Tanggal Gajian Rutin
                  </label>
                  <select
                    value={isLastDayInput ? "last_day" : paydayDayInput.toString()}
                    onChange={(e) => {
                      if (e.target.value === "last_day") {
                        setIsLastDayInput(true);
                      } else {
                        setIsLastDayInput(false);
                        setPaydayDayInput(parseInt(e.target.value, 10) || 25);
                      }
                    }}
                    className="w-full text-xs font-medium bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#131B2E] focus:outline-none focus:border-[#0284C7]"
                  >
                    <option value="last_day">Akhir Bulan (28/30/31)</option>
                    <option value="25">Tanggal 25</option>
                    <option value="27">Tanggal 27</option>
                    <option value="28">Tanggal 28</option>
                    <option value="1">Tanggal 1</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[#475569] font-semibold block mb-1">
                    Rekening Masuk
                  </label>
                  <select
                    value={payrollTargetBank}
                    onChange={(e) => setPayrollTargetBank(e.target.value as "BCA" | "JAGO")}
                    className="w-full text-xs font-medium bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-2 text-[#131B2E] focus:outline-none focus:border-[#0284C7]"
                  >
                    <option value="BCA">BCA Utama</option>
                    <option value="JAGO">Bank Jago</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[#475569] font-semibold block mb-1">
                    Pos Income
                  </label>
                  <select
                    value={payrollTargetUnitId}
                    onChange={(e) => setPayrollTargetUnitId(e.target.value)}
                    className="w-full text-xs font-medium bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-2 text-[#131B2E] focus:outline-none focus:border-[#0284C7]"
                  >
                    {cashflowUnits.filter((u) => u.unit_type === "INCOME").length > 0 ? (
                      cashflowUnits
                        .filter((u) => u.unit_type === "INCOME")
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))
                    ) : (
                      <option value="cf-inc-1">Gaji Kantor</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#E2E8F0]">
                <label className="flex items-center gap-2 cursor-pointer p-1 rounded-lg hover:bg-white">
                  <input
                    type="checkbox"
                    checked={payrollNextMonthAlloc}
                    onChange={(e) => setPayrollNextMonthAlloc(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-[#0284C7] border-slate-300"
                  />
                  <span className="text-xs font-medium text-[#131B2E]">
                    Alokasi otomatis ke budget bulan depan
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer p-1 rounded-lg hover:bg-white">
                  <input
                    type="checkbox"
                    checked={payrollAutoPost}
                    onChange={(e) => setPayrollAutoPost(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-[#0284C7] border-slate-300"
                  />
                  <span className="text-xs font-medium text-[#131B2E]">
                    Auto-catat transaksi saat tanggal gajian
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPayrollSettingsOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#475569] hover:text-[#131B2E] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold rounded-full bg-[#0284C7] hover:bg-[#006194] text-white shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Pengaturan</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 2. COMPACT CASHFLOW ITEMS CONTAINER */}
        <div className="neo-card rounded-3xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]/70">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
              <span className="text-xs font-extrabold text-[#131B2E] uppercase tracking-wider">
                Daftar Cashflow Items
              </span>
              <span className="text-[10px] font-bold bg-[#E0F2FE] text-[#0369A1] px-2 py-0.5 rounded-full">
                {budgetItems.length}
              </span>
            </div>
            <span className="text-[11px] text-[#64748B]">Drag dari kanan untuk tambah</span>
          </div>

          {budgetItems.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] mx-auto flex items-center justify-center text-[#0284C7]">
                <Sliders className="w-6 h-6" />
              </div>
              <div>
                <h5 className="text-sm font-bold text-[#131B2E]">Belum Ada Cashflow Item Bulan Ini</h5>
                <p className="text-xs text-[#64748B] max-w-sm mx-auto mt-1">
                  Salin dari bulan lalu atau drag/klik + Tambah dari panel kanan.
                </p>
              </div>

              <button
                onClick={handleCopyPreviousMonth}
                className="px-4 py-2 bg-gradient-to-r from-[#006194] to-[#0284C7] text-white text-xs font-bold rounded-full transition shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Bulan Lalu ({selectedMonth})</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-3.5 bg-[#F8FAFC]/40">
              {budgetItems.map((item) => {
                const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
                const isIncome = unit?.unit_type === "INCOME";

                return (
                  <div
                    key={item.id}
                    className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2.5 transition ${
                      isIncome
                        ? "bg-[#ECFDF5]/60 border-[#A7F3D0] hover:bg-[#ECFDF5]"
                        : "bg-white border-[#E2E8F0] hover:border-[#0284C7]/40 hover:bg-[#F0F7FD]/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-xs text-[#131B2E] truncate">
                            {unit?.name}
                          </span>
                          <span className="text-[10px] font-medium text-[#94A3B8] font-inter">
                            {unit?.code}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 mt-1 flex-wrap">
                          <span
                            className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                              isIncome
                                ? "bg-[#6CF8BB]/50 text-[#005236]"
                                : "bg-[#E2E8F0]/70 text-[#475569]"
                            }`}
                          >
                            {unit?.category || unit?.unit_type}
                          </span>
                          {!isIncome && (
                            <span
                              className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                item.urgency === "HIGHEST"
                                  ? "bg-[#FFE4E6] text-[#B90538]"
                                  : item.urgency === "HIGH"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-[#D1FAE5] text-[#047857]"
                              }`}
                            >
                              {item.urgency}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="w-32">
                        <CurrencyInput
                          value={item.budget_amount}
                          onChange={(val) => updateItemBudgetAmount(item.id, val)}
                          textAlign="right"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingRemoveItem({
                            id: item.id,
                            name: unit?.name || "Pos Anggaran",
                          })
                        }
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        title="Hapus pos ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT (3 cols): STICKY AVAILABLE MASTER + COMPACT HEALTH METER */}
      <div className="xl:col-span-3 xl:sticky xl:top-6 space-y-4">
        <div className="neo-card rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#131B2E]">
              Available Master
            </h3>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-bold bg-[#6CF8BB]/60 px-2 py-0.5 rounded-full text-[#005236]">
                {availableUnits.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsNewUnitOpen((v) => !v);
                  setNewUnitError(null);
                }}
                className="px-2.5 py-1 rounded-full bg-[#006194] hover:bg-[#0284C7] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition"
              >
                {isNewUnitOpen ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{isNewUnitOpen ? "Tutup" : "CF Baru"}</span>
              </button>
            </div>
          </div>

          {isNewUnitOpen && (
            <form
              onSubmit={handleQuickCreateUnit}
              className="p-3 rounded-2xl bg-[#F0F7FD] border border-[#BAE6FD] space-y-2.5 text-xs"
            >
              <div>
                <label className="text-[10px] font-bold text-[#0369A1] block mb-1">
                  Nama CF Item *
                </label>
                <input
                  type="text"
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  placeholder="misal: Kopi, Bensin, Gym..."
                  className="w-full bg-white border border-[#CBD5E1] rounded-xl px-2.5 py-1.5 text-xs text-[#131B2E]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-[#0369A1] block mb-1">Tipe</label>
                  <select
                    value={newUnitType}
                    onChange={(e) => setNewUnitType(e.target.value as UnitType)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-xl px-2 py-1.5 text-[11px] font-semibold text-[#131B2E]"
                  >
                    <option value="EXPENSE">Expense</option>
                    <option value="ASSET">Saving / Aset</option>
                    <option value="INCOME">Income</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-[#0369A1] block mb-1">Urgensi</label>
                  <select
                    value={newUnitUrgency}
                    onChange={(e) => setNewUnitUrgency(e.target.value as UrgencyLevel)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-xl px-2 py-1.5 text-[11px] font-semibold text-[#131B2E]"
                  >
                    <option value="HIGHEST">Highest</option>
                    <option value="HIGH">High</option>
                    <option value="NORMAL">Normal</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
              </div>

              {newUnitType === "EXPENSE" && categories.length > 0 && (
                <div>
                  <label className="text-[10px] font-bold text-[#0369A1] block mb-1">Kategori</label>
                  <select
                    value={newUnitCategory || categories[0]?.code || ""}
                    onChange={(e) => setNewUnitCategory(e.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-xl px-2 py-1.5 text-[11px] font-semibold text-[#131B2E]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {newUnitType === "ASSET" && assets.length > 0 && (
                <div>
                  <label className="text-[10px] font-bold text-[#0369A1] block mb-1">
                    Aset Terhubung
                  </label>
                  <select
                    value={newUnitAssetId || assets[0]?.id || ""}
                    onChange={(e) => setNewUnitAssetId(e.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-xl px-2 py-1.5 text-[11px] font-semibold text-[#131B2E]"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[10px] font-bold text-[#0369A1] block mb-1">
                  Nominal Budget ({selectedMonth})
                </label>
                <CurrencyInput
                  value={newUnitBudget}
                  onChange={setNewUnitBudget}
                  textAlign="right"
                />
              </div>

              {newUnitError && (
                <p className="text-[10px] font-bold text-rose-600">{newUnitError}</p>
              )}

              <button
                type="submit"
                disabled={isCreatingUnit}
                className="w-full py-1.5 rounded-xl bg-[#006194] hover:bg-[#0284C7] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isCreatingUnit ? "Menyimpan..." : "Buat & Masukkan ke Budget"}
              </button>
            </form>
          )}

          <div className="max-h-[380px] overflow-y-auto pr-1">
            {availableUnits.length === 0 ? (
              <div className="p-5 text-center border border-dashed border-[#CBD5E1] rounded-2xl text-xs text-[#64748B]">
                Semua master cashflow unit sudah masuk.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {availableUnits.map((unit) => (
                  <div
                    key={unit.id}
                    draggable={true}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", unit.id);
                    }}
                    className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0284C7]/50 hover:bg-[#F0F7FD] rounded-2xl flex items-center justify-between gap-1.5 transition cursor-grab active:cursor-grabbing"
                    title={unit.name}
                  >
                    <span className="text-[11px] font-bold text-[#131B2E] line-clamp-2 leading-tight min-w-0">
                      {unit.name}
                    </span>

                    <button
                      type="button"
                      onClick={() => addItemToCurrentMonth(unit.id)}
                      className="w-6 h-6 rounded-full bg-[#006194] hover:bg-[#0284C7] text-white transition flex items-center justify-center cursor-pointer shrink-0"
                      title={`Tambah ${unit.name}`}
                      aria-label={`Tambah ${unit.name}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Compact Health Meter */}
        <div className="neo-card rounded-3xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full border-[3.5px] border-[#10B981] flex items-center justify-center shrink-0">
            <span className="text-[11px] font-extrabold text-[#131B2E] font-inter">{healthPct}%</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h5 className="text-xs font-bold text-[#131B2E]">Health Meter</h5>
              <span
                className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                  isOver ? "bg-[#FFE4E6] text-[#B90538]" : "bg-[#6CF8BB]/50 text-[#005236]"
                }`}
              >
                {isOver ? "Review" : "Sehat"}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] truncate">
              {isOver ? "Alokasi melebihi modal" : "Beban kewajiban terkendali"}
            </p>
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(pendingRemoveItem)}
        title="Hapus Pos Anggaran?"
        message={
          pendingRemoveItem
            ? `Yakin mau menghapus '${pendingRemoveItem.name}' dari daftar anggaran bulan ${selectedMonth}?`
            : ""
        }
        onConfirm={() => {
          if (pendingRemoveItem) {
            removeItemFromCurrentMonth(pendingRemoveItem.id);
            setPendingRemoveItem(null);
          }
        }}
        onCancel={() => setPendingRemoveItem(null)}
      />
    </div>
  );
};
