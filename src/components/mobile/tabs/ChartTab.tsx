"use client";

import React from "react";
import { formatRupiah } from "@/lib/utils";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { PieChart as PieChartIcon, Tag } from "lucide-react";
import { CashflowTransaction, CashflowUnit } from "@/types";

interface ChartTabProps {
  chartData: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  monthTransactionsCount: number;
  monthTransactions?: CashflowTransaction[];
  cashflowUnits?: CashflowUnit[];
}

export const ChartTab: React.FC<ChartTabProps> = ({
  chartData,
  monthTransactionsCount,
  monthTransactions = [],
  cashflowUnits = [],
}) => {
  const [selectedSliceName, setSelectedSliceName] = React.useState<string | null>(null);
  const totalChartValue = chartData.reduce((acc, curr) => acc + curr.value, 0);
  const activeSlice = selectedSliceName
    ? chartData.find((c) => c.name === selectedSliceName) || null
    : null;

  const tagBreakdown = React.useMemo(() => {
    const map: Record<string, { tag: string; total: number; count: number }> = {};
    monthTransactions.forEach((tx) => {
      if (!tx.tag) return;
      const unit = cashflowUnits.find((u) => u.id === tx.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") return;
      if (!map[tx.tag]) {
        map[tx.tag] = { tag: tx.tag, total: 0, count: 0 };
      }
      map[tx.tag].total += tx.amount;
      map[tx.tag].count += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [monthTransactions, cashflowUnits]);

  return (
    <div className="space-y-4">
      <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-3xl p-5 shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-[#131B2E]">Outcome Distribution</h3>
            <p className="text-[11px] text-[#464555]">
              Berdasarkan transaksi riil yang dicatat ({monthTransactionsCount} transaksi)
            </p>
          </div>
          {chartData.length > 0 && (
            <div className="text-right shrink-0">
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#464555] block">
                Total Realisasi
              </span>
              <span className="text-sm font-extrabold text-[#3525CD]">
                {formatRupiah(totalChartValue)}
              </span>
            </div>
          )}
        </div>

        {chartData.length === 0 ? (
          <div className="p-8 text-center bg-[#F2F3FF]/60 border border-dashed border-[#C7C4D8] rounded-2xl space-y-2">
            <PieChartIcon className="w-8 h-8 text-[#777587] mx-auto opacity-60" />
            <p className="text-xs font-bold text-[#131B2E]">Belum Ada Transaksi Riil</p>
            <p className="text-[11px] text-[#464555]">
              Grafik ini dihitung murni dari transaksi riil yang lu catat (Realisasi), bukan dari angka plafon budget.
            </p>
          </div>
        ) : (
          <>
            {/* Donut Chart with Clickable Center Summary */}
            <div className="relative h-60 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={2}
                    dataKey="value"
                    onClick={(_, index) => {
                      const clicked = chartData[index];
                      if (!clicked) return;
                      setSelectedSliceName((prev) => (prev === clicked.name ? null : clicked.name));
                    }}
                  >
                    {chartData.map((entry, index) => {
                      const isSelected = activeSlice?.name === entry.name;
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.color}
                          stroke="#FFFFFF"
                          strokeWidth={isSelected ? 3.5 : 2}
                          className="cursor-pointer outline-none"
                        />
                      );
                    })}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-8">
                {activeSlice ? (
                  <>
                    <span className="text-[10px] font-bold text-[#464555] truncate max-w-[110px]">
                      {activeSlice.name}
                    </span>
                    <span className="text-sm font-extrabold text-[#131B2E] mt-0.5">
                      {formatRupiah(activeSlice.value)}
                    </span>
                    <span className="text-[10px] font-bold text-[#00687A] bg-[#ACEDFF]/60 px-2 py-0.5 rounded-full mt-0.5">
                      {totalChartValue > 0 ? `${((activeSlice.value / totalChartValue) * 100).toFixed(1)}%` : "0%"}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#464555]">
                      Total Pengeluaran
                    </span>
                    <span className="text-sm font-extrabold text-[#131B2E] mt-0.5">
                      {formatRupiah(totalChartValue)}
                    </span>
                    <span className="text-[10px] font-bold text-[#3525CD]">
                      {chartData.length} Kategori
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Clickable Pill Legend */}
            <div className="flex flex-wrap justify-center gap-1.5">
              {chartData.map((item) => {
                const percent = totalChartValue > 0 ? Math.round((item.value / totalChartValue) * 100) : 0;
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
                    <span>{item.name} ({percent}%)</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Rincian Per Kategori */}
      {chartData.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h4 className="text-sm font-extrabold text-[#131B2E]">Rincian Per Kategori</h4>
            <span className="text-[10px] font-semibold text-[#464555]">Urut Pengeluaran Tertinggi</span>
          </div>
          {[...chartData]
            .sort((a, b) => b.value - a.value)
            .map((item) => {
              const percent = totalChartValue > 0 ? ((item.value / totalChartValue) * 100).toFixed(1) : "0";
              const barPct = totalChartValue > 0 ? Math.min(100, Math.round((item.value / totalChartValue) * 100)) : 0;
              return (
                <div
                  key={item.name}
                  className="bg-[#FFFFFF] border border-[#E2E7FF]/80 rounded-2xl p-3.5 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="text-xs font-bold text-[#131B2E] truncate">{item.name}</span>
                      <span className="text-[10px] font-bold bg-[#EAEDFF] text-[#3525CD] px-2 py-0.5 rounded-full">
                        {percent}%
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-[#131B2E] shrink-0">
                      {formatRupiah(item.value)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#F2F3FF] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${barPct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* Tag Grouping Breakdown */}
      {tagBreakdown.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-3xl p-4 shadow-xs space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#464555] uppercase tracking-wider">
            <Tag className="w-3.5 h-3.5 text-[#006E4B]" />
            <span>Breakdown per Tag</span>
          </div>
          <div className="space-y-1.5">
            {tagBreakdown.map((t) => {
              const pct = totalChartValue > 0 ? ((t.total / totalChartValue) * 100).toFixed(1) : "0";
              return (
                <div key={t.tag} className="flex items-center justify-between text-xs bg-[#F2F3FF]/70 px-3 py-2 rounded-2xl">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold bg-[#6FFBBF]/60 text-[#005236] px-2.5 py-0.5 rounded-full">
                      #{t.tag}
                    </span>
                    <span className="text-[10px] text-[#464555]">{t.count}x</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#464555] font-semibold">{pct}%</span>
                    <span className="font-extrabold text-[#131B2E]">{formatRupiah(t.total)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

