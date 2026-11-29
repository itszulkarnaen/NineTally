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
    `mx-auto w-11 h-11 rounded-2xl flex items-center justify-center transition cursor-pointer ${
      active
        ? "bg-[#EAEDFF] text-[#3525CD]"
        : "text-[#777587] hover:text-[#131B2E] hover:bg-[#F2F3FF]/70"
    }`;

  return (
    <nav
      aria-label="Navigasi Mobile"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E2E7FF] px-4 py-2.5 shadow-[0_-4px_20px_rgba(77,68,227,0.06)]"
    >
      <div className="max-w-md mx-auto grid grid-cols-7 items-center">
        <button
          onClick={() => setActiveTab("home")}
          className={tabCls(activeTab === "home")}
          aria-label="Home"
          title="Home"
        >
          <Home className="w-6 h-6" />
        </button>

        <button
          onClick={() => setActiveTab("transactions")}
          className={tabCls(activeTab === "transactions")}
          aria-label="Transaksi"
          title="Transaksi"
        >
          <Receipt className="w-6 h-6" />
        </button>

        <button
          onClick={() => setActiveTab("chart")}
          className={tabCls(activeTab === "chart")}
          aria-label="Outcome"
          title="Outcome"
        >
          <PieChartIcon className="w-6 h-6" />
        </button>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            title="Catat Transaksi Baru"
            aria-label="Catat Transaksi Baru"
            className="w-14 h-14 -mt-7 rounded-full bg-gradient-to-br from-[#3525CD] to-[#4F46E5] text-white shadow-[0_8px_24px_-4px_rgba(79,70,229,0.55)] flex items-center justify-center transition-transform active:scale-90 cursor-pointer border-4 border-[#FAF8FF]"
          >
            <Plus className="w-6 h-6 stroke-[2.75]" />
          </button>
        </div>

        <button
          onClick={() => setActiveTab("assets")}
          className={tabCls(activeTab === "assets")}
          aria-label="Assets"
          title="Assets"
        >
          <Layers className="w-6 h-6" />
        </button>

        <button
          onClick={() => setActiveTab("loan")}
          className={tabCls(activeTab === "loan")}
          aria-label="Loan"
          title="Loan"
        >
          <HandCoins className="w-6 h-6" />
        </button>

        <button
          onClick={() => setActiveTab("wishlist")}
          className={tabCls(activeTab === "wishlist")}
          aria-label="Wishlist"
          title="Wishlist"
        >
          <Gift className="w-6 h-6" />
        </button>
      </div>
    </nav>
  );
};

