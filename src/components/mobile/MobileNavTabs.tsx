"use client";

import React from "react";
import { Home, Receipt, PieChart as PieChartIcon, Layers, HandCoins, Gift, Plus } from "lucide-react";
import { MobileTab } from "./types";

interface MobileNavTabsProps {
  activeTab: MobileTab;
  setActiveTab: (tab: MobileTab) => void;
  onQuickAdd?: () => void;
}

export const MobileNavTabs: React.FC<MobileNavTabsProps> = ({
  activeTab,
  setActiveTab,
  onQuickAdd,
}) => {
  const tabCls = (active: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-bold transition cursor-pointer ${
      active ? "text-[#3525CD]" : "text-[#777587] hover:text-[#131B2E]"
    }`;

  return (
    <nav
      aria-label="Navigasi Mobile"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E2E7FF] px-1.5 py-1.5 shadow-[0_-4px_20px_rgba(77,68,227,0.06)]"
    >
      <div className="max-w-md mx-auto grid grid-cols-7 items-center">
        <button onClick={() => setActiveTab("home")} className={tabCls(activeTab === "home")}>
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button onClick={() => setActiveTab("transactions")} className={tabCls(activeTab === "transactions")}>
          <Receipt className="w-4 h-4" />
          <span>Transaksi</span>
        </button>

        <button onClick={() => setActiveTab("chart")} className={tabCls(activeTab === "chart")}>
          <PieChartIcon className="w-4 h-4" />
          <span>Outcome</span>
        </button>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            title="Catat Transaksi Baru"
            aria-label="Catat Transaksi Baru"
            className="w-12 h-12 -mt-6 rounded-full bg-gradient-to-br from-[#3525CD] to-[#4F46E5] text-white shadow-[0_8px_22px_-4px_rgba(79,70,229,0.55)] flex items-center justify-center transition-transform active:scale-90 cursor-pointer border-4 border-[#FAF8FF]"
          >
            <Plus className="w-5 h-5 stroke-[2.75]" />
          </button>
        </div>

        <button onClick={() => setActiveTab("assets")} className={tabCls(activeTab === "assets")}>
          <Layers className="w-4 h-4" />
          <span>Assets</span>
        </button>

        <button onClick={() => setActiveTab("loan")} className={tabCls(activeTab === "loan")}>
          <HandCoins className="w-4 h-4" />
          <span>Loan</span>
        </button>

        <button onClick={() => setActiveTab("wishlist")} className={tabCls(activeTab === "wishlist")}>
          <Gift className="w-4 h-4" />
          <span>Wishlist</span>
        </button>
      </div>
    </nav>
  );
};

