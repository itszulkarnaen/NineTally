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
} from "lucide-react";

export const BudgetTab: React.FC = () => {
  const {
    cashflowUnits,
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT (8 cols): TARGETING CONSOLE + BUDGET ITEMS WORKSPACE */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`lg:col-span-8 space-y-5 transition-colors rounded-3xl ${
          isDragOver ? "ring-2 ring-dashed ring-[#0284C7] bg-[#E0F2FE]/30 p-2 -m-2" : ""
        }`}
      >
        {/* 1. TARGETING CONSOLE CARD */}
        <div className="neo-card rounded-3xl p-6 space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold tracking-wider uppercase text-[#64748B] block">
                  Targeting Console
                </span>
                <h3 className="text-base font-extrabold text-[#131B2E] tracking-tight">
                  SETUP PENDAPATAN & ANGGARAN ({selectedMonth})
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap self-end sm:self-auto">
              {isSavedToast && (
                <span className="text-xs font-bold text-[#005236] flex items-center gap-1 bg-[#6CF8BB]/50 px-3 py-1.5 rounded-full animate-in fade-in">
                  <Check className="w-3.5 h-3.5" />
                  Tersimpan!
                </span>
              )}
              {isCopiedToast && (
                <span className="text-xs font-bold text-[#0369A1] flex items-center gap-1 bg-[#E0F2FE] px-3 py-1.5 rounded-full animate-in fade-in">
                  <Sparkles className="w-3.5 h-3.5" />
                  Disalin!
                </span>
              )}
              {budgetItems.length === 0 && (
                <button
                  onClick={handleCopyPreviousMonth}
                  className="px-3.5 py-2 rounded-full bg-[#F0F7FD] hover:bg-[#E0F2FE] text-[#0369A1] text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  title="Salin seluruh cashflow item dan nominal dari bulan sebelumnya"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Bulan Lalu</span>
                </button>
              )}
              <button
                onClick={handleSaveBudget}
                className="px-5 py-2.5 text-xs font-bold rounded-full transition flex items-center gap-1.5 shadow-[0_8px_20px_-4px_rgba(2,132,199,0.35)] cursor-pointer bg-gradient-to-r from-[#006194] to-[#0284C7] hover:brightness-110 text-white"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Budget</span>
              </button>
            </div>
          </div>

          {/* 3 KPI Inner Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-[#F2F5FF] rounded-2xl p-4 flex flex-col justify-between space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Modal Anggaran
                </span>
                <span className="text-[10px] font-bold text-[#0369A1] bg-[#E0F2FE] px-2 py-0.5 rounded-full">
                  {payrollSettings.next_month_allocation ? `Gaji ${prevMonthKey}` : "Bulan Ini"}
                </span>
              </div>
              <span className="text-xl font-extrabold text-[#131B2E] font-inter">
                {formatRupiah(totalIncomeAvailable)}
              </span>
              <span className="text-[11px] text-[#64748B]">Pemasukan pokok terkunci</span>
            </div>

            <div className="bg-[#F2F5FF] rounded-2xl p-4 flex flex-col justify-between space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Total Dialokasikan
                </span>
                <span className="text-[10px] font-bold text-[#005236] bg-[#6CF8BB]/50 px-2 py-0.5 rounded-full">
                  {allocPct}% Terpenuhi
                </span>
              </div>
              <span className="text-xl font-extrabold text-[#131B2E] font-inter">
                {formatRupiah(totalBudgetPlanned)}
              </span>
              <div className="h-1.5 w-full bg-[#DAE2FD] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isOver ? "bg-rose-500" : "bg-[#10B981]"
                  }`}
                  style={{ width: `${allocPct}%` }}
                />
              </div>
            </div>

            <div
              className={`rounded-2xl p-4 flex flex-col justify-between space-y-2 ${
                isOver ? "bg-[#FFE4E6]" : "bg-[#F2F5FF]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Sisa Anggaran
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isOver
                      ? "bg-rose-200 text-rose-800"
                      : "bg-[#E0F2FE] text-[#0369A1]"
                  }`}
                >
                  {isOver ? "Overbudget" : "Zero-Base"}
                </span>
              </div>
              <span
                className={`text-xl font-extrabold font-inter ${
                  isOver ? "text-[#B90538]" : "text-[#131B2E]"
                }`}
              >
                {formatRupiah(remainingToAllocate)}
              </span>
              <span className="text-[11px] text-[#64748B]">
                {isOver
                  ? "Alokasi melebihi modal"
                  : isBalanced
                  ? "Seimbang sempurna (Rp 0)"
                  : "Mendekati seimbang"}
              </span>
            </div>
          </div>

          {/* Payday Settings Bar */}
          <div className="bg-[#ECFDF5]/70 border border-[#A7F3D0] rounded-2xl px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-[#6CF8BB]/60 text-[#005236] flex items-center justify-center shrink-0">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="text-xs font-bold text-[#131B2E]">Siklus Gajian Otomatis:</span>
                  <span className="text-xs font-semibold text-[#475569]">
                    {payrollSettings.is_last_day ? "Akhir Bulan" : `Tgl ${payrollSettings.payday_day}`} •{" "}
                    {formatRupiah(payrollSettings.monthly_salary)}
                  </span>
                  <span className="text-[10px] font-bold text-[#475569] bg-white px-2.5 py-0.5 rounded-full border border-[#E2E8F0]">
                    Auto-Sync Bank {payrollSettings.target_bank}
                  </span>
                  {paydayTxInCurrentMonth && (
                    <span className="text-[10px] font-bold text-[#005236] bg-[#6CF8BB]/60 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Tercatat
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsPayrollSettingsOpen(!isPayrollSettingsOpen)}
                className={`px-3 py-1.5 text-xs font-bold rounded-full transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  isPayrollSettingsOpen
                    ? "bg-[#0284C7] text-white"
                    : "bg-white hover:bg-[#E0F2FE] text-[#0369A1] border border-[#E2E8F0]"
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Pengaturan Siklus</span>
                {isPayrollSettingsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>

            {payrollToastMsg && (
              <div className="mt-2.5 text-xs font-bold text-[#005236] bg-[#6CF8BB]/40 rounded-xl px-3 py-1.5 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{payrollToastMsg}</span>
              </div>
            )}

            {isPayrollSettingsOpen && (
              <form
                onSubmit={handleSavePayrollSettings}
                className="mt-3 pt-3 border-t border-[#A7F3D0] space-y-3"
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#A7F3D0]">
                  <label className="flex items-center gap-2 cursor-pointer p-1.5 rounded-lg hover:bg-white/60">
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

                  <label className="flex items-center gap-2 cursor-pointer p-1.5 rounded-lg hover:bg-white/60">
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

                <div className="flex items-center justify-end gap-2 pt-2">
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
        </div>

        {/* 2. DAFTAR CASHFLOW ITEMS BULAN INI */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
              <span className="text-xs font-extrabold text-[#131B2E] uppercase tracking-wider">
                Daftar Cashflow Items Bulan Ini
              </span>
              <span className="text-[10px] font-bold bg-[#E0F2FE] text-[#0369A1] px-2.5 py-0.5 rounded-full">
                {budgetItems.length} ITEM
              </span>
            </div>
            <span className="text-[11px] text-[#64748B]">
              Drag item dari kanan untuk menambahkan
            </span>
          </div>

          {budgetItems.length === 0 ? (
            <div className="neo-card rounded-3xl p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#E0F2FE] mx-auto flex items-center justify-center text-[#0284C7]">
                <Sliders className="w-7 h-7" />
              </div>
              <div>
                <h5 className="text-sm font-bold text-[#131B2E]">Belum Ada Cashflow Item Bulan Ini</h5>
                <p className="text-xs text-[#64748B] max-w-sm mx-auto mt-1">
                  Mau cepat? Klik tombol di bawah buat salin semua item dari bulan lalu, atau drag satuan dari kanan.
                </p>
              </div>

              <button
                onClick={handleCopyPreviousMonth}
                className="px-5 py-2.5 bg-gradient-to-r from-[#006194] to-[#0284C7] text-white text-xs font-bold rounded-full transition shadow-[0_8px_20px_-4px_rgba(2,132,199,0.3)] inline-flex items-center gap-2 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Salin Seluruh Cashflow Item Bulan Lalu ({selectedMonth})</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {budgetItems.map((item) => {
                const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
                const isIncome = unit?.unit_type === "INCOME";

                return (
                  <div
                    key={item.id}
                    className={`neo-card rounded-2xl p-4 flex items-center justify-between gap-4 transition hover:border-[#0284C7]/40 ${
                      isIncome ? "bg-[#ECFDF5]/40 border-[#A7F3D0]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <GripVertical className="w-4 h-4 text-slate-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[#131B2E]">{unit?.name}</span>
                          <span className="text-[11px] font-medium text-[#94A3B8] font-inter">
                            {unit?.code}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                              isIncome
                                ? "bg-[#6CF8BB]/50 text-[#005236]"
                                : "bg-[#E2E8F0]/70 text-[#475569]"
                            }`}
                          >
                            {unit?.category || unit?.unit_type}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-[11px] text-[#64748B]">
                            {isIncome ? "Pemasukan" : "Prioritas:"}
                          </span>
                          {!isIncome && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                item.urgency === "HIGHEST"
                                  ? "bg-[#FFE4E6] text-[#B90538]"
                                  : item.urgency === "HIGH"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-[#D1FAE5] text-[#047857]"
                              }`}
                            >
                              {item.urgency === "HIGHEST"
                                ? "↑ Tinggi"
                                : item.urgency === "HIGH"
                                ? "↑ High"
                                : "↑ Normal"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="w-40">
                        <span
                          className={`text-[10px] block text-right font-bold uppercase tracking-wider mb-1 ${
                            isIncome ? "text-[#006C49]" : "text-[#64748B]"
                          }`}
                        >
                          {isIncome ? "Target Pemasukan" : "Budget Plan"}
                        </span>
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
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition mt-4 cursor-pointer"
                        title="Hapus pos ini"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT (4 cols): AVAILABLE MASTER UNITS + TIPS + HEALTH METER */}
      <div className="lg:col-span-4 space-y-5">
        <div className="neo-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#131B2E]">
              Available Master
            </h3>
            <span className="text-[10px] font-bold bg-[#6CF8BB]/60 px-2.5 py-0.5 rounded-full text-[#005236] shrink-0">
              {availableUnits.length} Siap Pakai
            </span>
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            <strong>Tarik (drag)</strong> item ke kiri atau klik <strong>+ Tambah</strong>. Nominal otomatis memakai data bulan sebelumnya.
          </p>

          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {availableUnits.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-[#CBD5E1] rounded-2xl text-xs text-[#64748B]">
                Semua master cashflow unit sudah masuk ke dalam periode ini.
              </div>
            ) : (
              availableUnits.map((unit) => {
                const prevNominal = getPreviousMonthUnitNominal(unit.id);

                return (
                  <div
                    key={unit.id}
                    draggable={true}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", unit.id);
                    }}
                    className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0284C7]/50 rounded-2xl flex items-center justify-between gap-2 transition cursor-grab active:cursor-grabbing hover:shadow-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[#131B2E] truncate">{unit.name}</span>
                          <span className="text-[10px] text-[#94A3B8] font-inter">{unit.code}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-[#64748B] bg-white px-2 py-0.5 rounded-full border border-[#E2E8F0]">
                            {unit.category || unit.unit_type}
                          </span>
                          {prevNominal !== null && (
                            <span className="text-[10px] font-bold text-[#0284C7] bg-[#E0F2FE] px-2 py-0.5 rounded-full">
                              {formatRupiah(prevNominal)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => addItemToCurrentMonth(unit.id)}
                      className="px-3 py-1.5 text-xs font-bold rounded-full bg-[#006194] hover:bg-[#0284C7] text-white transition flex items-center gap-1 shadow-xs cursor-pointer shrink-0"
                      title="Tambah ke anggaran (nominal bulan lalu)"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Tips Tally: Zero-Based */}
        <div className="neo-card rounded-3xl p-5 space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <h4 className="text-xs font-extrabold text-[#131B2E]">Tips Tally: Zero-Based</h4>
          </div>
          <p className="text-xs text-[#475569] leading-relaxed">
            Alokasikan hingga nilai sisa mencapai <strong>Rp 0</strong>. Setiap rupiah memiliki tujuan eksplisit sebelum bulan berjalan dimulai!
          </p>
        </div>

        {/* Health Meter */}
        <div className="neo-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Health Meter
            </span>
            <span
              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                isOver
                  ? "bg-[#FFE4E6] text-[#B90538]"
                  : "bg-[#6CF8BB]/50 text-[#005236]"
              }`}
            >
              {isOver ? "Perlu Review" : "Sangat Sehat"}
            </span>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full border-4 border-[#10B981] flex items-center justify-center shrink-0">
              <span className="text-xs font-extrabold text-[#131B2E] font-inter">{healthPct}%</span>
            </div>
            <div>
              <h5 className="text-xs font-bold text-[#131B2E]">
                {isOver ? "Alokasi Melebihi Modal" : "Beban Kewajiban Terkendali"}
              </h5>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {isOver
                  ? "Kurangi beberapa pos agar kembali seimbang."
                  : "Alokasi tabungan & pengeluaran dalam batas aman."}
              </p>
            </div>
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
