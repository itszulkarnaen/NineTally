"use client";

import React from "react";
import { formatRupiah } from "@/lib/utils";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Sector,
  BarChart,
  Bar,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { PieChart as PieChartIcon, Tag } from "lucide-react";
import { BudgetPeriodItem, CashflowTransaction, CashflowUnit, SelfLoan } from "@/types";

const formatCompactRupiah = (v: number) =>
  v >= 1_000_000
    ? `${(v / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt`
    : v >= 1_000
      ? `${Math.round(v / 1_000)}rb`
      : String(v);

interface ChartTabProps {
  chartData: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  monthTransactionsCount: number;
  monthTransactions?: CashflowTransaction[];
  cashflowUnits?: CashflowUnit[];
  budgetItems?: BudgetPeriodItem[];
  selfLoans?: SelfLoan[];
  selectedMonth?: string;
  monthlyIncome?: number;
  realTotalCash?: number;
}

export const ChartTab: React.FC<ChartTabProps> = ({
  chartData,
  monthTransactionsCount,
  monthTransactions = [],
  cashflowUnits = [],
  budgetItems = [],
  selfLoans = [],
  selectedMonth = "",
  monthlyIncome = 0,
  realTotalCash = 0,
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

  const cfItemChartData = React.useMemo(() => {
    const budgetMap = new Map(budgetItems.map((b) => [b.cashflow_unit_id, b.budget_amount]));
    const map: Record<string, { name: string; value: number; isOverBudget: boolean }> = {};
    monthTransactions.forEach((tx) => {
      const unit = cashflowUnits.find((u) => u.id === tx.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") return;
      const key = unit?.id || tx.cashflow_unit_id;
      if (!map[key]) {
        map[key] = { name: unit?.name || "Item", value: 0, isOverBudget: false };
      }
      map[key].value += tx.amount;
    });
    return Object.entries(map)
      .map(([unitId, row]) => {
        const budget = budgetMap.get(unitId);
        const isOverBudget =
          budget !== undefined &&
          ((budget > 0 && row.value > budget) || (budget === 0 && row.value > 0));
        return { ...row, isOverBudget };
      })
      .sort((a, b) => b.value - a.value);
  }, [monthTransactions, cashflowUnits, budgetItems]);

  const dailyTrendData = React.useMemo(() => {
    const dailyMap: Record<string, number> = {};
    monthTransactions.forEach((tx) => {
      const unit = cashflowUnits.find((u) => u.id === tx.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") return;
      const dateKey = tx.date.slice(0, 10);
      dailyMap[dateKey] = (dailyMap[dateKey] || 0) + tx.amount;
    });

    if (/^\d{4}-\d{2}$/.test(selectedMonth)) {
      const [y, m] = selectedMonth.split("-").map(Number);
      const daysInMonth = new Date(y, m, 0).getDate();
      const rows: Array<{ date: string; dayLabel: string; value: number }> = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const dd = String(d).padStart(2, "0");
        const dateKey = `${selectedMonth}-${dd}`;
        rows.push({
          date: dateKey,
          dayLabel: String(d),
          value: dailyMap[dateKey] || 0,
        });
      }
      return rows;
    }

    return Object.keys(dailyMap)
      .sort()
      .map((dateKey) => ({
        date: dateKey,
        dayLabel: dateKey.slice(8, 10),
        value: dailyMap[dateKey],
      }));
  }, [monthTransactions, cashflowUnits, selectedMonth]);

  const insights = React.useMemo(() => {
    // 1. Overbudget items & total outflow vs monthlyIncome
    let totalOutflow = 0;
    const overItems: Array<{ name: string; over: number }> = [];

    budgetItems.forEach((item) => {
      const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") return;
      const spent = item.realization_amount ?? item.projection_amount ?? 0;
      totalOutflow += spent;
      if ((item.budget_amount > 0 && spent > item.budget_amount) || (item.budget_amount === 0 && spent > 0)) {
        overItems.push({
          name: unit?.name || "Item",
          over: spent - item.budget_amount,
        });
      }
    });
    overItems.sort((a, b) => b.over - a.over);

    const isOverbudget = monthlyIncome > 0 ? totalOutflow > monthlyIncome : overItems.length > 0;
    const budgetDiff = totalOutflow - monthlyIncome;

    // 2. Self-Loans created in selectedMonth
    const monthLoans = selectedMonth
      ? selfLoans.filter((l) => l.loan_date.startsWith(selectedMonth))
      : [];
    const monthLoansTotal = monthLoans.reduce((s, l) => s + l.principal_amount, 0);

    // 3. Largest single expense transaction
    let maxTx: { name: string; amount: number; label?: string } | null = null;
    for (const tx of monthTransactions) {
      const unit = cashflowUnits.find((u) => u.id === tx.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") continue;
      if (!maxTx || tx.amount > maxTx.amount) {
        maxTx = {
          name: unit?.name || "Transaksi",
          amount: tx.amount,
          label: tx.tag ? `#${tx.tag}` : tx.notes,
        };
      }
    }

    // 4. Most frequent tag
    const topFreqTag =
      tagBreakdown.length > 0
        ? [...tagBreakdown].sort((a, b) => b.count - a.count || b.total - a.total)[0]
        : null;

    return {
      isOverbudget,
      budgetDiff,
      overItems,
      monthLoans,
      monthLoansTotal,
      maxTx,
      topFreqTag,
    };
  }, [budgetItems, cashflowUnits, monthlyIncome, selfLoans, selectedMonth, monthTransactions, tagBreakdown]);

  const isCritical = insights.isOverbudget && insights.monthLoans.length > 0;
  const isWarning = !isCritical && (insights.isOverbudget || insights.monthLoans.length > 0);

  return (
    <div className="space-y-3.5">
      {/* 1. MINIMALIST MONTHLY HEALTH & ROOT CAUSE */}
      <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-3xl p-4 shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
              isCritical
                ? "bg-[#FFDAD6] text-[#93000A]"
                : isWarning
                ? "bg-amber-100 text-amber-900"
                : "bg-[#6FFBBF]/60 text-[#005236]"
            }`}
          >
            {isCritical
              ? "🚨 Kritis: Overbudget + Utang"
              : insights.isOverbudget
              ? "⚠️ Overbudget"
              : insights.monthLoans.length > 0
              ? "⚠️ Ada Utang Baru"
              : "✅ Bulan Sehat"}
          </span>

          {monthlyIncome > 0 && (
            <span
              className={`text-xs font-extrabold ${
                insights.budgetDiff > 0 ? "text-[#BA1A1A]" : "text-[#006E4B]"
              }`}
            >
              {insights.budgetDiff > 0
                ? `+${formatRupiah(insights.budgetDiff)} Over`
                : `Sisa ${formatRupiah(Math.abs(insights.budgetDiff))}`}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-[#F2F3FF]/70 rounded-2xl px-3 py-2">
            <span className="text-[10px] text-[#464555] block">Pos Overbudget</span>
            <span className="font-extrabold text-[#131B2E]">
              {insights.overItems.length > 0 ? `${insights.overItems.length} Pos` : "Nihil"}
            </span>
          </div>
          <div className="bg-[#F2F3FF]/70 rounded-2xl px-3 py-2">
            <span className="text-[10px] text-[#464555] block">Utang Bulan Ini</span>
            <span className="font-extrabold text-[#131B2E]">
              {insights.monthLoans.length > 0
                ? `${insights.monthLoans.length}x (${formatRupiah(insights.monthLoansTotal)})`
                : "Tidak Ada"}
            </span>
          </div>
        </div>

        {insights.overItems.length > 0 && (
          <div className="text-[11px] text-[#464555] space-y-1 pt-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#93000A] block">
              Penyebab Overbudget:
            </span>
            {insights.overItems.slice(0, 3).map((it) => (
              <div key={it.name} className="flex items-center justify-between">
                <span className="font-semibold text-[#131B2E] truncate">• {it.name}</span>
                <span className="font-bold text-[#BA1A1A] shrink-0">+{formatRupiah(it.over)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. MINIMALIST DAILY HIGHLIGHTS */}
      {(insights.maxTx || insights.topFreqTag) && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-2xl p-3 shadow-xs">
            <span className="text-[10px] font-bold text-[#464555] block">Transaksi Terbesar</span>
            {insights.maxTx ? (
              <>
                <span className="text-sm font-extrabold text-[#131B2E] block mt-0.5">
                  {formatRupiah(insights.maxTx.amount)}
                </span>
                <span className="text-[10px] text-[#464555] truncate block">
                  {insights.maxTx.name}
                  {insights.maxTx.label ? ` • ${insights.maxTx.label}` : ""}
                </span>
              </>
            ) : (
              <span className="text-xs text-[#777587]">-</span>
            )}
          </div>

          <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-2xl p-3 shadow-xs">
            <span className="text-[10px] font-bold text-[#464555] block">Tag Paling Sering</span>
            {insights.topFreqTag ? (
              <>
                <span className="text-sm font-extrabold text-[#3525CD] block mt-0.5 truncate">
                  #{insights.topFreqTag.tag} ({insights.topFreqTag.count}x)
                </span>
                <span className="text-[10px] text-[#464555] block">
                  Total {formatRupiah(insights.topFreqTag.total)}
                </span>
              </>
            ) : (
              <span className="text-[11px] text-[#777587] block mt-1">Belum ada tag</span>
            )}
          </div>
        </div>
      )}

      {/* 3. OUTCOME DISTRIBUTION DONUT CHART */}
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
          <div className="flex items-center gap-3">
            {/* Donut Chart Left */}
            <div className="relative w-[176px] h-[176px] shrink-0 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={68}
                    paddingAngle={2.5}
                    dataKey="value"
                    isAnimationActive={false}
                    onClick={(_, index) => {
                      const clicked = chartData[index];
                      if (!clicked) return;
                      setSelectedSliceName((prev) => (prev === clicked.name ? null : clicked.name));
                    }}
                    shape={(props: {
                      cx?: number;
                      cy?: number;
                      innerRadius?: number;
                      outerRadius?: number;
                      startAngle?: number;
                      endAngle?: number;
                      midAngle?: number;
                      fill?: string;
                      payload?: { name?: string; color?: string };
                    }) => {
                      const {
                        cx = 0,
                        cy = 0,
                        innerRadius = 44,
                        outerRadius = 68,
                        startAngle = 0,
                        endAngle = 0,
                        midAngle = 0,
                        payload,
                      } = props;
                      const isSelected = activeSlice?.name === payload?.name;
                      const hasSelection = Boolean(activeSlice);
                      const RADIAN = Math.PI / 180;
                      const offset = isSelected ? 7 : 0;
                      const dx = Math.cos(-RADIAN * midAngle) * offset;
                      const dy = Math.sin(-RADIAN * midAngle) * offset;

                      return (
                        <g
                          className="cursor-pointer outline-none"
                          style={{
                            transform: isSelected
                              ? `translate(${dx}px, ${dy}px) scale(1.06)`
                              : hasSelection
                                ? "translate(0px, 0px) scale(0.97)"
                                : "translate(0px, 0px) scale(1)",
                            transformOrigin: `${cx}px ${cy}px`,
                            opacity: hasSelection && !isSelected ? 0.55 : 1,
                            filter: isSelected
                              ? "drop-shadow(0 6px 12px rgba(19, 27, 46, 0.18))"
                              : "none",
                            transition:
                              "transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 220ms ease, filter 220ms ease",
                          }}
                        >
                          <Sector
                            cx={cx}
                            cy={cy}
                            innerRadius={innerRadius}
                            outerRadius={outerRadius}
                            startAngle={startAngle}
                            endAngle={endAngle}
                            fill={payload?.color || props.fill}
                            stroke="#FFFFFF"
                            strokeWidth={isSelected ? 3 : 2}
                            cornerRadius={4}
                          />
                        </g>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
                {activeSlice ? (
                  <>
                    <span className="text-[9px] font-bold text-[#464555] truncate max-w-[80px]">
                      {activeSlice.name}
                    </span>
                    <span className="text-xs font-extrabold text-[#131B2E] mt-0.5 leading-tight">
                      {formatRupiah(activeSlice.value)}
                    </span>
                    <span className="text-[9px] font-bold text-[#00687A] bg-[#ACEDFF]/60 px-1.5 py-0.5 rounded-full mt-0.5">
                      {totalChartValue > 0 ? `${((activeSlice.value / totalChartValue) * 100).toFixed(1)}%` : "0%"}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[8px] font-bold uppercase tracking-wider text-[#464555]">
                      Total
                    </span>
                    <span className="text-xs font-extrabold text-[#131B2E] mt-0.5 leading-tight">
                      {formatRupiah(totalChartValue)}
                    </span>
                    <span className="text-[9px] font-bold text-[#3525CD]">
                      {chartData.length} Kategori
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Vertical List Legend Right (No Percentage) */}
            <div className="flex-1 min-w-0 flex flex-col gap-1.5 max-h-[176px] overflow-y-auto pr-0.5">
              {chartData.map((item) => {
                const isSelected = activeSlice?.name === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() =>
                      setSelectedSliceName((prev) => (prev === item.name ? null : item.name))
                    }
                    className={`w-full flex items-center gap-2 text-left text-[11px] font-semibold px-2.5 py-1.5 rounded-xl transition cursor-pointer ${
                      isSelected
                        ? "bg-[#3525CD] text-white shadow-xs"
                        : "bg-[#F2F3FF] text-[#131B2E] hover:bg-[#EAEDFF]"
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="truncate">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Column Chart: Pengeluaran per CF Item */}
      {cfItemChartData.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-3xl p-4 shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-extrabold text-[#131B2E]">Pengeluaran per CF Item</h4>
              <p className="text-[10px] text-[#464555]">Nominal realisasi per item bulan ini</p>
            </div>
            <span className="text-[10px] font-bold text-[#3525CD] bg-[#EAEDFF] px-2 py-0.5 rounded-full">
              {cfItemChartData.length} Item
            </span>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={cfItemChartData}
                margin={{ top: 8, right: 6, left: -8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EAEDFF" />
                <XAxis dataKey="name" hide />
                <YAxis
                  width={46}
                  tick={{ fontSize: 10, fill: "#777587" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={formatCompactRupiah}
                />
                <Tooltip
                  cursor={{ fill: "#F2F3FF" }}
                  contentStyle={{
                    borderRadius: "14px",
                    border: "1px solid #E2E7FF",
                    boxShadow: "0 8px 20px rgba(19, 27, 46, 0.08)",
                    fontSize: "11px",
                    padding: "8px 10px",
                  }}
                  formatter={(value, _name, item) => {
                    const over = (item?.payload as { isOverBudget?: boolean } | undefined)?.isOverBudget;
                    return [
                      formatRupiah(Number(value ?? 0)),
                      over ? "Nominal (Overbudget)" : "Nominal",
                    ];
                  }}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={34}>
                  {cfItemChartData.map((entry, idx) => (
                    <Cell
                      key={`bar-${idx}`}
                      fill={entry.isOverBudget ? "#EF4444" : "#4D44E3"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Area Chart: Fluktuasi Pengeluaran per Tanggal */}
      {dailyTrendData.length > 0 && monthTransactionsCount > 0 && (
        <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-3xl p-4 shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-2.5">
          <div>
            <h4 className="text-sm font-extrabold text-[#131B2E]">Fluktuasi Pengeluaran Harian</h4>
            <p className="text-[10px] text-[#464555]">Pergerakan pengeluaran berdasarkan tanggal</p>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={dailyTrendData}
                margin={{ top: 8, right: 6, left: -8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="dailyExpenseGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3525CD" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#3525CD" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EAEDFF" />
                <XAxis
                  dataKey="dayLabel"
                  minTickGap={14}
                  tick={{ fontSize: 10, fill: "#464555", fontWeight: 600 }}
                  tickLine={false}
                  axisLine={{ stroke: "#E2E7FF" }}
                />
                <YAxis
                  width={46}
                  tick={{ fontSize: 10, fill: "#777587" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={formatCompactRupiah}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "14px",
                    border: "1px solid #E2E7FF",
                    boxShadow: "0 8px 20px rgba(19, 27, 46, 0.08)",
                    fontSize: "11px",
                    padding: "8px 10px",
                  }}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as { date?: string } | undefined;
                    return row?.date ? `Tgl ${row.date}` : "";
                  }}
                  formatter={(value) => [formatRupiah(Number(value ?? 0)), "Pengeluaran"]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#3525CD"
                  strokeWidth={2.5}
                  fill="url(#dailyExpenseGradient)"
                  activeDot={{ r: 5, fill: "#3525CD", stroke: "#FFFFFF", strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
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
      {/* Balance Check / Rekonsiliasi Akhir Bulan */}
      {(() => {
        const totalAlokasi = monthlyIncome + insights.monthLoansTotal;
        const expectedRemaining = totalAlokasi - totalChartValue;
        const discrepancy = realTotalCash - expectedRemaining;
        const isBalanced = Math.abs(discrepancy) < 1000;

        return (
          <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-3xl p-4 shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-[#131B2E]">Balance Check</h4>
                <p className="text-[10px] text-[#464555]">Rekonsiliasi alokasi, expend & saldo dompet</p>
              </div>
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                  isBalanced
                    ? "bg-[#6FFBBF]/40 text-[#005236]"
                    : discrepancy < 0
                      ? "bg-[#FFE5E7] text-[#B91C1C]"
                      : "bg-[#FEF3C7] text-[#92400E]"
                }`}
              >
                {isBalanced ? "Balance" : "Selisih"}
              </span>
            </div>

            <div className="bg-[#F2F3FF]/60 rounded-2xl p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#464555]">
                <span>
                  Alokasi (Income{insights.monthLoansTotal > 0 ? " + Utang" : ""})
                </span>
                <span className="font-bold text-[#131B2E]">{formatRupiah(totalAlokasi)}</span>
              </div>
              <div className="flex items-center justify-between text-[#464555]">
                <span>Total Expend</span>
                <span className="font-bold text-[#EF4444]">-{formatRupiah(totalChartValue)}</span>
              </div>
              <div className="border-t border-[#E2E7FF] pt-1.5 flex items-center justify-between">
                <span className="text-[#464555]">Seharusnya Sisa</span>
                <span className="font-extrabold text-[#131B2E]">{formatRupiah(expectedRemaining)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#464555]">Sisa Saldo Aktual</span>
                <span className="font-extrabold text-[#3525CD]">{formatRupiah(realTotalCash)}</span>
              </div>
            </div>

            <div
              className={`rounded-2xl px-3 py-2 text-[11px] leading-relaxed ${
                isBalanced
                  ? "bg-[#6FFBBF]/25 text-[#005236]"
                  : discrepancy < 0
                    ? "bg-[#FFE5E7]/70 text-[#991B1B]"
                    : "bg-[#FEF3C7]/70 text-[#92400E]"
              }`}
            >
              {isBalanced ? (
                <span className="font-semibold">
                  Semua klop! Duit masuk, utang, pengeluaran, dan sisa saldo dompet udah balance.
                </span>
              ) : discrepancy < 0 ? (
                <span>
                  Selisih minus <strong>{formatRupiah(Math.abs(discrepancy))}</strong> — saldo dompet lebih kecil dari hitungan. Kemungkinan ada transaksi/biaya admin yang <strong>belum dicatet</strong>, atau saldo bulan lalu kepake.
                </span>
              ) : (
                <span>
                  Selisih plus <strong>+{formatRupiah(discrepancy)}</strong> — saldo dompet lebih gede dari hitungan. Kemungkinan ada <strong>carry-over saldo</strong> bulan lalu, pemasukan belum dicatet, atau ada transaksi dobel.
                </span>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};

