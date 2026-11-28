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
  const totalChartValue = chartData.reduce((acc, curr) => acc + curr.value, 0);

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
    <div className="bg-[#FFFFFF] border border-[#EEEEEE] rounded-3xl p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#242921]">Outcome Distribution</h3>
          <p className="text-xs text-[#666E61]">
            Berdasarkan transaksi riil yang dicatat ({monthTransactionsCount} transaksi)
          </p>
        </div>
        {chartData.length > 0 && (
          <div className="text-right">
            <span className="text-[10px] text-[#666E61] block">Total Realisasi</span>
            <span className="text-xs font-bold text-[#2196F3]">
              {formatRupiah(totalChartValue)}
            </span>
          </div>
        )}
      </div>

      {chartData.length === 0 ? (
        <div className="p-8 text-center bg-[#E3F2FD]/20 border border-dashed border-[#EEEEEE] rounded-2xl space-y-2">
          <PieChartIcon className="w-8 h-8 text-[#666E61] mx-auto opacity-50" />
          <p className="text-xs font-bold text-[#242921]">Belum Ada Transaksi Riil</p>
          <p className="text-[11px] text-[#666E61]">
            Grafik ini dihitung murni dari transaksi riil yang lu catat (Realisasi), bukan dari angka plafon budget.
          </p>
        </div>
      ) : (
        <>
          {/* Full Solid Pie Chart (innerRadius={0}) */}
          <div className="h-64 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={0}
                  outerRadius={90}
                  paddingAngle={1}
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => [formatRupiah(Number(val) || 0), "Nominal Realisasi"]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#EEEEEE",
                    borderRadius: "12px",
                    fontSize: "11px",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Category Breakdown List */}
          <div className="space-y-2 border-t border-[#EEEEEE] pt-3">
            {chartData.map((item) => {
              const percent = totalChartValue > 0 ? ((item.value / totalChartValue) * 100).toFixed(1) : 0;

              return (
                <div key={item.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="font-medium text-[#242921]">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[#666E61] font-semibold">{percent}%</span>
                    <span className="font-bold text-[#242921]">{formatRupiah(item.value)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tag Grouping Breakdown */}
          {tagBreakdown.length > 0 && (
            <div className="space-y-2 border-t border-[#EEEEEE] pt-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#666E61] uppercase tracking-wider">
                <Tag className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Breakdown per Tag</span>
              </div>
              <div className="space-y-1.5">
                {tagBreakdown.map((t) => {
                  const pct = totalChartValue > 0 ? ((t.total / totalChartValue) * 100).toFixed(1) : "0";
                  return (
                    <div key={t.tag} className="flex items-center justify-between text-xs bg-[#F8FAFC] px-3 py-1.5 rounded-xl">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold bg-[#ECFDF5] text-[#006C49] px-2 py-0.5 rounded-full">
                          #{t.tag}
                        </span>
                        <span className="text-[10px] text-[#666E61]">{t.count}x</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#666E61] font-semibold">{pct}%</span>
                        <span className="font-bold text-[#242921]">{formatRupiah(t.total)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

