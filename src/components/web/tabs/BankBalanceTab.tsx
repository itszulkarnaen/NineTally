"use client";

import React, { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { formatRupiah } from "@/lib/utils";
import { CurrencyInput } from "@/components/common/CurrencyInput";
import { Landmark, Wallet, Save, Check } from "lucide-react";

export const BankBalanceTab: React.FC = () => {
  const {
    currentMonthData,
    selectedMonth,
    setSelectedMonth,
    availableMonths,
    updateBankBalance,
  } = useApp();

  const [bcaBalanceInput, setBcaBalanceInput] = useState<number>(currentMonthData.real_bca_balance || 0);
  const [jagoBalanceInput, setJagoBalanceInput] = useState<number>(currentMonthData.real_jago_balance || 0);
  const [isBankSavedSuccess, setIsBankSavedSuccess] = useState(false);

  useEffect(() => {
    setBcaBalanceInput(currentMonthData.real_bca_balance || 0);
    setJagoBalanceInput(currentMonthData.real_jago_balance || 0);
  }, [selectedMonth, currentMonthData.real_bca_balance, currentMonthData.real_jago_balance]);

  const handleSaveBankBalance = (e: React.FormEvent) => {
    e.preventDefault();
    updateBankBalance(bcaBalanceInput, jagoBalanceInput);
    setIsBankSavedSuccess(true);
    setTimeout(() => setIsBankSavedSuccess(false), 2500);
  };

  const totalLiquidCash = (currentMonthData.real_bca_balance || 0) + (currentMonthData.real_jago_balance || 0);

  return (
    <div className="space-y-6">
      {/* Saldo Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="neo-card rounded-3xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
              <div>
                <span className="font-extrabold text-[11px] uppercase tracking-wider text-[#0284C7] block">
                  BCA Utama
                </span>
                <span className="text-[11px] text-[#64748B]">Operasional Kas Harian</span>
              </div>
            </div>
            <span className="text-[10px] bg-[#F2F5FF] text-[#475569] px-2.5 py-0.5 rounded-full font-bold shrink-0">
              {selectedMonth} • UTAMA
            </span>
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-[#131B2E] font-inter">
              {formatRupiah(currentMonthData.real_bca_balance || 0)}
            </h3>
            <div className="mt-2 h-1.5 w-full bg-[#F2F5FF] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0284C7] rounded-full"
                style={{
                  width:
                    totalLiquidCash > 0
                      ? `${Math.round(((currentMonthData.real_bca_balance || 0) / totalLiquidCash) * 100)}%`
                      : "0%",
                }}
              />
            </div>
          </div>
        </div>

        <div className="neo-card rounded-3xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#ECFDF5] text-[#006C49] flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
              <div>
                <span className="font-extrabold text-[11px] uppercase tracking-wider text-[#006C49] block">
                  Bank Jago
                </span>
                <span className="text-[11px] text-[#64748B]">Tabungan & Kantong Pos</span>
              </div>
            </div>
            <span className="text-[10px] bg-[#F2F5FF] text-[#475569] px-2.5 py-0.5 rounded-full font-bold shrink-0">
              {selectedMonth} • KANTONG
            </span>
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-[#131B2E] font-inter">
              {formatRupiah(currentMonthData.real_jago_balance || 0)}
            </h3>
            <div className="mt-2 h-1.5 w-full bg-[#F2F5FF] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#10B981] rounded-full"
                style={{
                  width:
                    totalLiquidCash > 0
                      ? `${Math.round(((currentMonthData.real_jago_balance || 0) / totalLiquidCash) * 100)}%`
                      : "0%",
                }}
              />
            </div>
          </div>
        </div>

        <div className="neo-card rounded-3xl p-5 bg-gradient-to-br from-[#FFFFFF] to-[#F0F7FD] flex flex-col justify-between space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#E0F2FE] text-[#006194] flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <span className="font-extrabold text-[11px] uppercase tracking-wider text-[#006194] block">
                  Total Liquid Cash
                </span>
                <span className="text-[11px] text-[#64748B]">Siap Dibelanjakan</span>
              </div>
            </div>
            <span className="text-[10px] bg-[#6CF8BB]/60 text-[#005236] px-2.5 py-0.5 rounded-full font-bold shrink-0">
              ● Live Sync
            </span>
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-[#0284C7] font-inter">
              {formatRupiah(totalLiquidCash)}
            </h3>
            <p className="text-[11px] text-[#64748B] mt-1 font-medium">
              Konsolidasi 2 Rekening Operasional
            </p>
          </div>
        </div>
      </div>

      {/* Form Input Saldo Riil Bulan Ini */}
      <div className="neo-card rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#131B2E]">
                Update Saldo Bank Bulan {selectedMonth}
              </h3>
              <p className="text-xs text-[#64748B]">
                Input posisi saldo riil yang tercatat di m-banking kamu secara berkala.
              </p>
            </div>
          </div>

          {isBankSavedSuccess ? (
            <span className="text-xs font-bold text-[#005236] bg-[#6CF8BB]/50 px-3.5 py-1.5 rounded-full animate-in fade-in flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" /> Saldo Bank Tersimpan!
            </span>
          ) : (
            <span className="text-[11px] font-semibold text-[#64748B] bg-[#F2F5FF] px-3 py-1 rounded-full">
              Auto-recalculate active
            </span>
          )}
        </div>

        <form onSubmit={handleSaveBankBalance} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="text-xs font-bold text-[#475569] block mb-1.5">
              Saldo BCA Utama (Rp)
            </label>
            <CurrencyInput
              value={bcaBalanceInput}
              onChange={(val) => setBcaBalanceInput(val)}
              placeholder="0"
              className="w-full text-sm font-bold bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-[#131B2E] focus:border-[#0284C7] focus:outline-hidden"
            />
          </div>

          <div className="md:col-span-5">
            <label className="text-xs font-bold text-[#475569] block mb-1.5">
              Saldo Bank Jago (Rp)
            </label>
            <CurrencyInput
              value={jagoBalanceInput}
              onChange={(val) => setJagoBalanceInput(val)}
              placeholder="0"
              className="w-full text-sm font-bold bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-[#131B2E] focus:border-[#0284C7] focus:outline-hidden"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#006194] to-[#0284C7] hover:brightness-110 text-white font-bold text-xs shadow-[0_8px_20px_-4px_rgba(2,132,199,0.3)] transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </div>

      {/* Table: Historical Monthly Bank Balance */}
      <div className="neo-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-sm font-extrabold text-[#131B2E]">
              Historical Bank Balance (Rekap Bulanan Kas)
            </h3>
            <p className="text-xs text-[#64748B]">
              Pantau rekam jejak kas operasional yang tersimpan di database multi-periode.
            </p>
          </div>
          <span className="text-[11px] font-bold text-[#475569] bg-[#F2F5FF] px-3 py-1 rounded-full">
            {availableMonths.length} Periode Terpantau
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-3">Periode</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Saldo BCA</th>
                <th className="py-3 px-3 text-right">Saldo Jago</th>
                <th className="py-3 px-3 text-right">Total Liquid</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/70 text-[#131B2E]">
              {availableMonths.map((m) => {
                const isCurrent = m.value === selectedMonth;
                const bca = isCurrent ? currentMonthData.real_bca_balance || 0 : 0;
                const jago = isCurrent ? currentMonthData.real_jago_balance || 0 : 0;
                const total = bca + jago;

                return (
                  <tr
                    key={m.value}
                    className={`hover:bg-[#F0F7FD] transition ${
                      isCurrent ? "bg-[#E0F2FE]/35" : ""
                    }`}
                  >
                    <td className="py-3.5 px-3 font-bold flex items-center gap-2">
                      <span>{m.label}</span>
                      {isCurrent && (
                        <span className="text-[10px] bg-[#006194] text-white px-2.5 py-0.5 rounded-full font-bold">
                          ★ Aktif
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                          m.value < "2026-11"
                            ? "bg-slate-100 text-slate-600"
                            : m.value === "2026-11"
                            ? "bg-[#6CF8BB]/60 text-[#005236]"
                            : "bg-[#E0F2FE] text-[#0369A1]"
                        }`}
                      >
                        {m.value < "2026-11" ? "LOCKED" : m.value === "2026-11" ? "ACTIVE" : "PLAN"}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold font-inter">
                      {formatRupiah(bca)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold font-inter">
                      {formatRupiah(jago)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-extrabold text-[#0284C7] font-inter">
                      {formatRupiah(total)}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <button
                        onClick={() => setSelectedMonth(m.value)}
                        className={`px-3.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                          isCurrent
                            ? "bg-[#E0F2FE] text-[#0369A1]"
                            : "bg-[#F8FAFC] hover:bg-[#E0F2FE] text-[#475569] border border-[#E2E8F0]"
                        }`}
                      >
                        {isCurrent ? "Diedit" : "Pilih"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Tips Bar */}
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-xs text-[#005236]">
          <span>
            💡 <strong>Tips Tally:</strong> Sinkronkan saldo setiap pagi agar perhitungan Cashflow & Self-Loan tetap presisi 100%!
          </span>
        </div>
      </div>
    </div>
  );
};

