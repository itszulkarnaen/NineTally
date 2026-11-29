"use client";

import React, { useState } from "react";
import Image from "next/image";
import { LogOut } from "lucide-react";
import { MonthPicker } from "@/components/common/MonthPicker";

interface MobileTopBarProps {
  onLogout: () => void;
  selectedMonth?: string;
  setSelectedMonth?: (m: string) => void;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({
  onLogout,
  selectedMonth,
  setSelectedMonth,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className="sticky top-0 z-40 bg-[#FAF8FF]/95 backdrop-blur-md border-b border-[#E2E7FF] px-4 py-2.5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="relative w-9 h-9 rounded-xl overflow-hidden shadow-xs border border-[#E2E7FF] shrink-0">
          <Image
            src="/NineTally.png"
            alt="NineTally Icon"
            fill
            sizes="36px"
            className="object-cover"
            priority
          />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-extrabold text-[#131B2E] leading-tight">NineTally</h1>
          <p className="text-[10px] text-[#464555] leading-tight">Self Cash Flow</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 relative">
        {selectedMonth && setSelectedMonth && (
          <MonthPicker value={selectedMonth} onChange={setSelectedMonth} compact />
        )}
        <button
          type="button"
          onClick={() => setIsMenuOpen((v) => !v)}
          title="Profil Dar"
          aria-label="Profil Dar"
          className="relative w-9 h-9 rounded-full overflow-hidden border-2 border-[#E2E7FF] shadow-xs shrink-0 cursor-pointer"
        >
          <Image
            src="/umji.jpg"
            alt="Dar"
            fill
            sizes="36px"
            className="object-cover"
            priority
          />
        </button>

        {isMenuOpen && (
          <div className="absolute right-0 top-11 w-40 bg-white border border-[#E2E7FF] rounded-2xl shadow-lg p-1.5 z-50">
            <div className="px-3 py-1.5 border-b border-[#F2F3FF]">
              <span className="text-xs font-extrabold text-[#131B2E] block">Dar</span>
              <span className="text-[10px] text-[#777587]">NineTally User</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                onLogout();
              }}
              className="w-full mt-1 px-3 py-2 rounded-xl text-left text-xs font-bold text-[#BA1A1A] hover:bg-[#FFDAD6]/50 flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

