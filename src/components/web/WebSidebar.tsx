"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Sliders,
  TrendingUp,
  Landmark,
  Layers,
  Tags,
  Wallet,
  HandCoins,
  Smartphone,
  ArrowRight,
  LogOut,
} from "lucide-react";
import { NavTab } from "./types";
import { CloudSyncStatus } from "@/context/AppContext";

interface WebSidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  cloudSyncStatus: CloudSyncStatus;
  retryCloudSync: () => void;
  onLogout: () => void;
}

export const WebSidebar: React.FC<WebSidebarProps> = ({
  activeTab,
  setActiveTab,
  cloudSyncStatus,
  retryCloudSync,
  onLogout,
}) => {
  const navItemClass = (isActive: boolean) =>
    `w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
      isActive
        ? "bg-gradient-to-r from-[#006194] to-[#0284C7] text-white shadow-[0_8px_20px_-4px_rgba(2,132,199,0.35)]"
        : "text-[#475569] hover:bg-[#F0F7FD] hover:text-[#131B2E]"
    }`;

  return (
    <aside className="w-64 bg-[#FFFFFF] border-r border-[#E2E8F0] flex flex-col justify-between shrink-0 p-5 shadow-[4px_0_24px_-4px_rgba(14,165,233,0.04)]">
      <div className="space-y-6">
        {/* Logo & Brand */}
        <div className="flex items-center gap-3 pb-3 border-b border-[#E2E8F0]">
          <div className="relative w-10 h-10 rounded-xl overflow-hidden shadow-xs border border-[#E0F2FE] shrink-0">
            <Image
              src="/NineTally.png"
              alt="NineTally Icon"
              fill
              sizes="40px"
              className="object-cover"
              priority
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-extrabold text-sm tracking-tight text-[#131B2E]">
                NineTally
              </h1>
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-[#6CF8BB]/60 text-[#005236]">
                PRO
              </span>
              <button
                type="button"
                onClick={retryCloudSync}
                title={
                  cloudSyncStatus === "CONNECTED"
                    ? "Cloud DB Active — Klik untuk sinkronisasi ulang"
                    : cloudSyncStatus === "CONNECTING"
                    ? "Connecting DB..."
                    : cloudSyncStatus === "OFFLINE"
                    ? "Offline Mode — Klik untuk coba lagi"
                    : "DB Error — Klik untuk retry"
                }
                aria-label="Status Cloud DB"
                className="inline-flex items-center justify-center p-1 rounded-full hover:bg-[#F0F7FD] transition cursor-pointer"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    cloudSyncStatus === "CONNECTED"
                      ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]"
                      : cloudSyncStatus === "CONNECTING"
                      ? "bg-amber-500 animate-pulse"
                      : cloudSyncStatus === "OFFLINE"
                      ? "bg-slate-400"
                      : "bg-rose-500"
                  }`}
                />
              </button>
            </div>
            <p className="text-[11px] text-[#64748B]">Self Cash Flow Console</p>
          </div>
        </div>

        {/* Nav Links: Financial Cycle */}
        <div className="space-y-1">
          <span className="text-[10px] font-bold tracking-wider text-[#94A3B8] uppercase px-3 block mb-1.5">
            Finance Cycle
          </span>
          <button onClick={() => setActiveTab("budget")} className={navItemClass(activeTab === "budget")}>
            <Sliders className="w-4 h-4" />
            <span>Budget Planning</span>
          </button>
          <button onClick={() => setActiveTab("realization")} className={navItemClass(activeTab === "realization")}>
            <TrendingUp className="w-4 h-4" />
            <span>Realisasi Cashflow</span>
          </button>
          <button onClick={() => setActiveTab("bank-balance")} className={navItemClass(activeTab === "bank-balance")}>
            <Landmark className="w-4 h-4" />
            <span>Bank Balance</span>
          </button>
          <button onClick={() => setActiveTab("self-loan")} className={navItemClass(activeTab === "self-loan")}>
            <HandCoins className="w-4 h-4" />
            <span>Self-Loan</span>
          </button>
        </div>

        {/* Nav Links: Master Data */}
        <div className="space-y-1">
          <span className="text-[10px] font-bold tracking-wider text-[#94A3B8] uppercase px-3 block mb-1.5">
            Master Data
          </span>
          <button onClick={() => setActiveTab("cashflow-items")} className={navItemClass(activeTab === "cashflow-items")}>
            <Layers className="w-4 h-4" />
            <span>Cashflow Items</span>
          </button>
          <button onClick={() => setActiveTab("categories")} className={navItemClass(activeTab === "categories")}>
            <Tags className="w-4 h-4" />
            <span>Master Categories</span>
          </button>
          <button onClick={() => setActiveTab("assets")} className={navItemClass(activeTab === "assets")}>
            <Wallet className="w-4 h-4" />
            <span>Assets Portfolio</span>
          </button>
        </div>
      </div>

      {/* Bottom Sidebar */}
      <div className="pt-4 border-t border-[#E2E8F0]">
        <Link
          href="/mobile"
          className="flex items-center justify-between p-2.5 rounded-2xl bg-[#F0F7FD] hover:bg-[#E0F2FE] transition text-xs font-semibold text-[#131B2E]"
        >
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#0284C7]" />
            <span>Buka Mobile PWA</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
        </Link>
        <button
          onClick={onLogout}
          className="w-full mt-2 flex items-center justify-between p-2.5 rounded-2xl text-rose-600 hover:bg-rose-50 transition text-xs font-semibold cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <LogOut className="w-4 h-4 text-rose-500" />
            <span>Keluar / Logout</span>
          </div>
        </button>
      </div>
    </aside>
  );
};

