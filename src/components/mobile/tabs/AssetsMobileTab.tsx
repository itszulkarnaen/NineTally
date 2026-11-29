"use client";

import React, { useState, useMemo } from "react";
import { formatRupiah, isUnitBasedAsset } from "@/lib/utils";
import { Asset, LiquidityTier } from "@/types";
import { Landmark, TrendingUp } from "lucide-react";

interface AssetsMobileTabProps {
  assets: Asset[];
}

export const AssetsMobileTab: React.FC<AssetsMobileTabProps> = ({ assets }) => {
  const [tierFilter, setTierFilter] = useState<"ALL" | LiquidityTier>("ALL");

  const totals = useMemo(() => {
    let total = 0;
    let totalReturn = 0;
    let totalMain = 0;
    let illiquid = 0;
    let liquidAndSemi = 0;
    assets.forEach((a) => {
      total += a.total_value;
      totalReturn += a.income_generated;
      totalMain += a.main_value;
      if (a.liquidity_tier === "ILLIQUID") illiquid += a.total_value;
      else liquidAndSemi += a.total_value;
    });
    const returnPct = totalMain > 0 ? ((totalReturn / totalMain) * 100).toFixed(1) : "0";
    const illiquidPct = total > 0 ? Math.round((illiquid / total) * 100) : 0;
    const liquidPct = total > 0 ? 100 - illiquidPct : 0;
    return { total, totalReturn, returnPct, illiquidPct, liquidPct };
  }, [assets]);

  const filteredAssets = useMemo(() => {
    if (tierFilter === "ALL") return assets;
    return assets.filter((a) => a.liquidity_tier === tierFilter);
  }, [assets, tierFilter]);

  return (
    <div className="space-y-4">
      {/* Total Nilai Aset Card */}
      <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-3xl p-5 shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-xl bg-[#F2F3FF] text-[#3525CD] flex items-center justify-center">
            <Landmark className="w-3.5 h-3.5" />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#464555]">
            Total Nilai Aset
          </span>
        </div>

        <h3 className="text-2xl font-extrabold text-[#131B2E] tracking-tight">
          {formatRupiah(totals.total)}
        </h3>

        <div className="flex items-center gap-2 flex-wrap text-[11px]">
          <span
            className={`font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
              totals.totalReturn >= 0
                ? "bg-[#6FFBBF]/60 text-[#005236]"
                : "bg-[#FFDAD6] text-[#93000A]"
            }`}
          >
            <TrendingUp className="w-3 h-3" />
            {totals.totalReturn >= 0 ? "+" : ""}
            {formatRupiah(totals.totalReturn)} ({totals.returnPct}%)
          </span>
          <span className="text-[#464555] font-medium">Total akumulasi imbal hasil</span>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="h-2 w-full bg-[#EAEDFF] rounded-full overflow-hidden flex">
            <div className="h-full bg-[#3525CD]" style={{ width: `${totals.illiquidPct}%` }} />
            <div className="h-full bg-[#006E4B]" style={{ width: `${totals.liquidPct}%` }} />
          </div>
          <div className="flex items-center justify-between text-[10px] font-semibold text-[#464555]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#3525CD]" />
              Illiquid ({totals.illiquidPct}%)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#006E4B]" />
              Liquid & Semi ({totals.liquidPct}%)
            </span>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-sm font-extrabold text-[#131B2E]">Kategori Portofolio</h4>
          <span className="text-[11px] font-semibold text-[#464555]">{assets.length} Akun Terhubung</span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: "ALL" as const, label: "Semua" },
            { id: "LIQUID" as const, label: "Liquid Cash" },
            { id: "SEMI_LIQUID" as const, label: "Investasi" },
            { id: "ILLIQUID" as const, label: "Dana Pensiun" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTierFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                tierFilter === tab.id
                  ? "bg-[#3525CD] text-white shadow-xs"
                  : "bg-[#F2F3FF] text-[#464555] hover:text-[#131B2E]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Asset Cards */}
      <div className="space-y-3">
        {filteredAssets.map((asset) => {
          const isGram = isUnitBasedAsset(asset);
          return (
            <div
              key={asset.id}
              className="bg-[#FFFFFF] border border-[#E2E7FF]/80 rounded-3xl p-4 shadow-xs space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="font-extrabold text-sm text-[#131B2E]">{asset.name}</h4>
                    {asset.platform && (
                      <span className="text-[9px] text-[#3525CD] bg-[#EAEDFF] px-2 py-0.5 rounded-full font-bold uppercase">
                        {asset.platform}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span
                      className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                        asset.liquidity_tier === "LIQUID"
                          ? "bg-[#ACEDFF]/70 text-[#004E5C]"
                          : asset.liquidity_tier === "SEMI_LIQUID"
                          ? "bg-[#6FFBBF]/60 text-[#005236]"
                          : "bg-[#EAEDFF] text-[#464555]"
                      }`}
                    >
                      {asset.liquidity_tier}
                    </span>
                    {asset.goal_bucket && (
                      <span className="text-[10px] text-[#464555] bg-[#F2F3FF] px-2 py-0.5 rounded-full font-semibold">
                        {asset.goal_bucket}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-extrabold text-sm text-[#131B2E] block">
                    {formatRupiah(asset.total_value)}
                  </span>
                  {asset.generating_rate !== 0 && (
                    <span
                      className={`text-[10px] font-bold ${
                        asset.generating_rate >= 0 ? "text-[#006E4B]" : "text-[#BA1A1A]"
                      }`}
                    >
                      {asset.generating_rate > 0 ? "+" : ""}
                      {asset.generating_rate}% Yield
                    </span>
                  )}
                </div>
              </div>

              {isGram && (
                <div className="text-[11px] bg-amber-50/80 border border-amber-200/80 text-amber-900 rounded-2xl px-3 py-1.5 flex items-center justify-between font-medium">
                  <span>
                    Kepemilikan: <strong>{asset.unit_quantity ?? 0} {asset.unit_name}</strong>
                  </span>
                  <span>@ {formatRupiah(asset.price_per_unit || 0)}/gr</span>
                </div>
              )}

              <div className="text-[11px] text-[#464555] bg-[#F2F3FF]/60 rounded-2xl px-3 py-2 flex justify-between font-semibold">
                <span>Pokok: <strong className="text-[#131B2E]">{formatRupiah(asset.main_value)}</strong></span>
                <span className={asset.income_generated >= 0 ? "text-[#006E4B]" : "text-[#BA1A1A]"}>
                  Return: {asset.income_generated > 0 ? "+" : ""}
                  {formatRupiah(asset.income_generated)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

