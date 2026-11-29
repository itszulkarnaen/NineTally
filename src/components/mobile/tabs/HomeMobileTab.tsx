"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Plus, ArrowRight, Wallet as WalletIcon, AlertTriangle } from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Wallet } from "@/types";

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
  chartData: Array<{ name: string; value: number; color: string }>;
  onNavigateToOutcome: () => void;
}

export const HomeMobileTab: React.FC<HomeMobileTabProps> = ({
  wallets,
  isBalanceHidden,
  toggleHideBalance,
  maskNominal,
  onOpenBankModal,
  cashflowMetrics,
  chartData,
  onNavigateToOutcome,
}) => {
  const [selectedSliceName, setSelectedSliceName] = useState<string | null>(null);
  const activeWallets = wallets.filter((w) => w.is_active);
  const spendPct =
    cashflowMetrics.totalIncome > 0
      ? Math.round((cashflowMetrics.realizedSum / cashflowMetrics.totalIncome) * 100)
      : 0;
  const isOverbudget = cashflowMetrics.sisaAnggaran < 0;
  const topSlice = chartData.length > 0 ? [...chartData].sort((a, b) => b.value - a.value)[0] : null;
  const activeSlice =
    (selectedSliceName && chartData.find((c) => c.name === selectedSliceName)) || topSlice;
  const totalChart = chartData.reduce((s, c) => s + c.value, 0);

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
            <span className="text-[10px] font-semibold text-[#464555] block">Pagu Anggaran</span>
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
            Sisa Pagu: {maskNominal(cashflowMetrics.sisaAnggaran)}
          </span>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <span className="text-[10px] font-semibold bg-[#F2F3FF] text-[#464555] px-2.5 py-1 rounded-full">
            {cashflowMetrics.outcomeCount} Transaksi Dicatat
          </span>
        </div>
      </div>

      {/* 3. KATEGORI PENGELUARAN PREVIEW */}
      {chartData.length > 0 && (
        <div className="bg-[#FFFFFF] rounded-3xl p-5 border border-[#E2E7FF] shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#131B2E]">Kategori Pengeluaran</h3>
            <p className="text-[11px] text-[#464555]">
              Berdasarkan {cashflowMetrics.outcomeCount} transaksi bulan berjalan
            </p>
          </div>

          <div className="relative h-48 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                  onClick={(_, index) => {
                    const clicked = chartData[index];
                    if (!clicked) return;
                    setSelectedSliceName((prev) => (prev === clicked.name ? null : clicked.name));
                  }}
                >
                  {chartData.map((entry, idx) => {
                    const isSelected = activeSlice?.name === entry.name;
                    return (
                      <Cell
                        key={idx}
                        fill={entry.color}
                        stroke="#FFFFFF"
                        strokeWidth={isSelected ? 3 : 2}
                        className="cursor-pointer outline-none"
                      />
                    );
                  })}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            {activeSlice && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
                <span className="text-[10px] text-[#464555] font-semibold truncate max-w-[105px]">
                  {activeSlice.name}
                </span>
                <span className="text-xs font-extrabold text-[#131B2E] mt-0.5">
                  {maskNominal(activeSlice.value)}
                </span>
                <span className="text-[10px] font-bold text-[#00687A] bg-[#ACEDFF]/60 px-2 py-0.5 rounded-full mt-0.5">
                  {totalChart > 0 ? `${((activeSlice.value / totalChart) * 100).toFixed(1)}%` : "0%"}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-1.5">
            {chartData.slice(0, 6).map((item) => {
              const isSelected = activeSlice?.name === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() =>
                    setSelectedSliceName((prev) => (prev === item.name ? null : item.name))
                  }
                  className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full transition cursor-pointer ${
                    isSelected
                      ? "bg-[#3525CD] text-white shadow-xs"
                      : "bg-[#F2F3FF] text-[#131B2E] hover:bg-[#EAEDFF]"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onNavigateToOutcome}
            className="w-full py-2.5 rounded-full bg-[#F2F3FF] hover:bg-[#EAEDFF] text-[#3525CD] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>Lihat Analisis Lengkap di Outcome</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
