"use client";

import React, { useState, useMemo } from "react";
import { formatRupiah } from "@/lib/utils";
import { Check, Gift, Plus, X, Trash2 } from "lucide-react";
import { WishlistItem, WishlistStatus } from "@/types";
import { CurrencyInput } from "@/components/common/CurrencyInput";

interface WishlistTabProps {
  wishlists: WishlistItem[];
  toggleWishlistBought: (id: string) => void;
  onCreateWishlist: (input: {
    item_name: string;
    target_amount: number;
    priority: number;
    status: WishlistStatus;
  }) => Promise<{ success: boolean; message?: string }>;
  onUpdateWishlist: (
    id: string,
    input: Partial<Omit<WishlistItem, "id">>
  ) => Promise<{ success: boolean; message?: string }>;
  onDeleteWishlist: (id: string) => Promise<{ success: boolean; message?: string }>;
}

const STATUS_META: Record<
  WishlistStatus,
  { label: string; badgeCls: string; desc: string }
> = {
  SOON: {
    label: "Soon",
    badgeCls: "bg-[#E2DFFF] text-[#3323CC]",
    desc: "Siap diwujudkan segera",
  },
  QUEUE: {
    label: "Queue",
    badgeCls: "bg-[#ACEDFF]/75 text-[#004E5C]",
    desc: "Dalam antrean impian",
  },
  WHEN_YAH: {
    label: "When Yah",
    badgeCls: "bg-[#EAEDFF] text-[#464555]",
    desc: "Jangka panjang / santai",
  },
  OWNED: {
    label: "Owned",
    badgeCls: "bg-[#6FFBBF]/60 text-[#005236]",
    desc: "Sudah terbeli 🎉",
  },
};

function getItemStatus(w: WishlistItem): WishlistStatus {
  if (w.status) return w.status;
  return w.is_bought ? "OWNED" : "QUEUE";
}

export const WishlistTab: React.FC<WishlistTabProps> = ({
  wishlists,
  toggleWishlistBought,
  onCreateWishlist,
  onUpdateWishlist,
  onDeleteWishlist,
}) => {
  const [filter, setFilter] = useState<"ALL" | WishlistStatus>("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WishlistItem | null>(null);
  const [itemName, setItemName] = useState("");
  const [targetAmount, setTargetAmount] = useState(0);
  const [priority, setPriority] = useState(1);
  const [status, setStatus] = useState<WishlistStatus>("QUEUE");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const stats = useMemo(() => {
    let totalTarget = 0;
    let boughtTarget = 0;
    const counts: Record<WishlistStatus, number> = {
      SOON: 0,
      QUEUE: 0,
      WHEN_YAH: 0,
      OWNED: 0,
    };

    wishlists.forEach((w) => {
      const st = getItemStatus(w);
      counts[st] += 1;
      totalTarget += w.target_amount;
      if (st === "OWNED" || w.is_bought) {
        boughtTarget += w.target_amount;
      }
    });

    const pct = totalTarget > 0 ? ((boughtTarget / totalTarget) * 100).toFixed(1) : "0";
    const barPct = totalTarget > 0 ? Math.min(100, Math.round((boughtTarget / totalTarget) * 100)) : 0;
    return {
      totalTarget,
      boughtTarget,
      remaining: Math.max(0, totalTarget - boughtTarget),
      counts,
      pct,
      barPct,
    };
  }, [wishlists]);

  const filtered = useMemo(() => {
    if (filter === "ALL") return wishlists;
    return wishlists.filter((w) => getItemStatus(w) === filter);
  }, [wishlists, filter]);

  const openAddModal = () => {
    setEditingItem(null);
    setItemName("");
    setTargetAmount(0);
    setPriority(wishlists.length + 1);
    setStatus("QUEUE");
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (wl: WishlistItem) => {
    setEditingItem(wl);
    setItemName(wl.item_name);
    setTargetAmount(wl.target_amount);
    setPriority(wl.priority);
    setStatus(getItemStatus(wl));
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSaving(true);
    const res = editingItem
      ? await onUpdateWishlist(editingItem.id, {
          item_name: itemName.trim(),
          target_amount: targetAmount,
          priority,
          status,
        })
      : await onCreateWishlist({
          item_name: itemName,
          target_amount: targetAmount,
          priority,
          status,
        });
    setIsSaving(false);
    if (!res.success) {
      setFormError(res.message || "Gagal menyimpan wishlist.");
      return;
    }
    setIsModalOpen(false);
  };

  const handleDelete = async () => {
    if (!editingItem) return;
    setIsSaving(true);
    const res = await onDeleteWishlist(editingItem.id);
    setIsSaving(false);
    if (!res.success) {
      setFormError(res.message || "Gagal menghapus wishlist.");
      return;
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Vault Tabungan Impian */}
      <div className="bg-[#FFFFFF] border border-[#E2E7FF] rounded-3xl p-5 shadow-[0_4px_20px_-2px_rgba(77,68,227,0.06)] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#F2F3FF] text-[#3525CD] flex items-center justify-center">
              <Gift className="w-3.5 h-3.5" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#464555]">
              Vault Tabungan Impian
            </span>
          </div>
          <span className="text-[10px] font-bold bg-[#6FFBBF]/60 text-[#005236] px-2.5 py-0.5 rounded-full">
            {stats.counts.OWNED} / {wishlists.length} Owned
          </span>
        </div>

        <div>
          <span className="text-[11px] text-[#464555] block">Total Target Impian</span>
          <h3 className="text-2xl font-extrabold text-[#131B2E] tracking-tight">
            {formatRupiah(stats.totalTarget)}
          </h3>
        </div>

        <div className="space-y-1">
          <div className="h-2 w-full bg-[#EAEDFF] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#3525CD] to-[#006E4B] rounded-full transition-all duration-300"
              style={{ width: `${stats.barPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-semibold text-[#464555]">
            <span>Tercapai {stats.pct}%</span>
            <span>Sisa: {formatRupiah(stats.remaining)}</span>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: "ALL" as const, label: `Semua (${wishlists.length})` },
          { id: "SOON" as const, label: `Soon (${stats.counts.SOON})` },
          { id: "QUEUE" as const, label: `Queue (${stats.counts.QUEUE})` },
          { id: "WHEN_YAH" as const, label: `When Yah (${stats.counts.WHEN_YAH})` },
          { id: "OWNED" as const, label: `Owned (${stats.counts.OWNED})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
              filter === t.id
                ? "bg-[#3525CD] text-white shadow-xs"
                : "bg-[#F2F3FF] text-[#464555] hover:text-[#131B2E]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Wishlist Cards (Click card to Edit) */}
      <div className="space-y-2.5">
        {filtered.map((wl) => {
          const st = getItemStatus(wl);
          const meta = STATUS_META[st];
          const isOwned = st === "OWNED";

          return (
            <div
              key={wl.id}
              onClick={() => openEditModal(wl)}
              className={`rounded-3xl border p-4 shadow-xs transition space-y-2.5 cursor-pointer hover:border-[#3525CD]/40 ${
                isOwned
                  ? "bg-[#FFFFFF] border-[#6FFBBF]"
                  : "bg-[#FFFFFF] border-[#E2E7FF]/80"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold bg-[#F2F3FF] text-[#3525CD] px-2 py-0.5 rounded-full">
                      #{wl.priority}
                    </span>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${meta.badgeCls}`}>
                      • {meta.label}
                    </span>
                  </div>
                  <h4
                    className={`text-sm font-extrabold text-[#131B2E] mt-1 ${
                      isOwned ? "line-through opacity-70" : ""
                    }`}
                  >
                    {wl.item_name}
                  </h4>
                </div>
                <span className="text-sm font-extrabold text-[#131B2E] shrink-0">
                  {formatRupiah(wl.target_amount)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-[#464555]">{meta.desc}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleWishlistBought(wl.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                    isOwned
                      ? "bg-[#6FFBBF]/70 text-[#005236]"
                      : "bg-[#3525CD] hover:bg-[#4F46E5] text-white shadow-xs"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isOwned ? "Owned" : "Mark as Owned"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Wishlist Button */}
      <button
        type="button"
        onClick={openAddModal}
        className="w-full py-3 rounded-full bg-[#F2F3FF] hover:bg-[#EAEDFF] border border-[#E2E7FF] text-[#3525CD] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>Tambah Impian / Wishlist Baru</span>
      </button>

      {/* Add / Edit Wishlist Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#131B2E]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
          <div className="bg-[#FFFFFF] w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#131B2E]">
                {editingItem ? "Edit Wishlist" : "Tambah Wishlist Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F2F3FF] text-[#464555] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-[#FFDAD6] text-[#93000A] text-xs font-bold">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-[#131B2E] block mb-1">Nama Item Impian</label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="misal: Mesin Cuci Front Load"
                  className="w-full bg-[#F2F3FF] rounded-2xl px-3.5 py-2.5 text-xs text-[#131B2E] focus:outline-hidden focus:ring-2 focus:ring-[#3525CD]/30"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-bold text-[#131B2E] block mb-1">Target Harga (Rp)</label>
                  <CurrencyInput
                    value={targetAmount}
                    onChange={setTargetAmount}
                    textAlign="left"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#131B2E] block mb-1">Prioritas (#)</label>
                  <input
                    type="number"
                    min={1}
                    value={priority}
                    onChange={(e) => setPriority(parseInt(e.target.value, 10) || 1)}
                    className="w-full bg-[#F2F3FF] rounded-2xl px-3.5 py-2.5 text-xs font-bold text-[#131B2E] focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#131B2E] block mb-1.5">Status</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(["WHEN_YAH", "SOON", "QUEUE", "OWNED"] as WishlistStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`py-2 rounded-full text-[11px] font-bold transition cursor-pointer ${
                        status === st
                          ? "bg-[#3525CD] text-white shadow-xs"
                          : "bg-[#F2F3FF] text-[#464555]"
                      }`}
                    >
                      {STATUS_META[st].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                {editingItem && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isSaving}
                    className="px-4 py-3 rounded-full bg-[#FFDAD6] hover:bg-rose-200 text-[#93000A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-3 rounded-full bg-gradient-to-r from-[#3525CD] to-[#4F46E5] text-white font-extrabold text-xs shadow-xs cursor-pointer"
                >
                  {isSaving ? "Menyimpan..." : editingItem ? "Simpan Perubahan" : "Tambah Wishlist"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
