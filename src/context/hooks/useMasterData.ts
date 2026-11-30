"use client";

import { useState } from "react";
import { Asset, CashflowCategory, CashflowUnit, WishlistItem, WishlistStatus, CashflowTransaction } from "@/types";
import { initialAssets, initialCashflowUnits, initialCategories, initialWishlists } from "@/lib/mockData";
import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { computeAssetValues, getAssetDeletionBlocker } from "@/lib/utils";
import { MonthPeriodData } from "../types";

interface UseMasterDataOptions {
  broadcastSync: (payload: any) => void;
  getPeriodsMap: () => Record<string, MonthPeriodData>;
  getTransactions: () => CashflowTransaction[];
}

export function useMasterData({ broadcastSync, getPeriodsMap, getTransactions }: UseMasterDataOptions) {
  const [assets, setAssets] = useState<Asset[]>(initialAssets);
  const [cashflowUnits, setCashflowUnits] = useState<CashflowUnit[]>(initialCashflowUnits);
  const [categories, setCategories] = useState<CashflowCategory[]>(initialCategories);
  const [wishlists, setWishlists] = useState<WishlistItem[]>(initialWishlists);

  // Master Data: Create Cashflow Unit
  const createCashflowUnit = async (
    unit: Omit<CashflowUnit, "id" | "is_active">
  ): Promise<{ success: boolean; message?: string; createdUnit?: CashflowUnit }> => {
    const cleanCode = unit.code ? unit.code.trim().toUpperCase() : `CF-${Date.now().toString().slice(-6)}`;
    const cleanName = unit.name ? unit.name.trim() : "";

    if (!cleanName) {
      return { success: false, message: "Nama Cashflow Item tidak boleh kosong." };
    }

    if (cashflowUnits.some((u) => u.code.toUpperCase() === cleanCode)) {
      return {
        success: false,
        message: `Kode '${cleanCode}' sudah digunakan oleh Cashflow Item lain. Gunakan kode unik.`,
      };
    }

    const sanitizedCategory = unit.unit_type === "EXPENSE" && unit.category ? unit.category : null;
    const sanitizedAssetId = unit.unit_type === "ASSET" && unit.linked_asset_id ? unit.linked_asset_id : null;

    const newUnit: CashflowUnit = {
      ...unit,
      id: `cf-${Date.now()}`,
      code: cleanCode,
      name: cleanName,
      category: sanitizedCategory || undefined,
      linked_asset_id: sanitizedAssetId || undefined,
      is_active: true,
    };

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from("cashflow_units").insert({
          id: newUnit.id,
          code: newUnit.code,
          name: newUnit.name,
          unit_type: newUnit.unit_type,
          category: sanitizedCategory,
          default_urgency: newUnit.default_urgency,
          linked_asset_id: sanitizedAssetId,
          is_active: newUnit.is_active,
        });

        if (error) {
          console.error("Supabase insert unit error:", error);
          let userMsg = `Gagal menyimpan ke database Supabase: ${error.message}`;
          if (error.code === "23505") {
            userMsg = `Kode item '${newUnit.code}' sudah terdaftar di database. Silakan gunakan kode lain.`;
          } else if (error.code === "23503") {
            userMsg = `Kategori '${sanitizedCategory}' tidak valid di database.`;
          }
          return { success: false, message: userMsg };
        }
      } catch (err: any) {
        console.error("Supabase insert unit exception:", err);
        return {
          success: false,
          message: `Koneksi database terputus atau offline: ${err.message || "Gagal menghubungi server"}`,
        };
      }
    }

    setCashflowUnits((prev) => [...prev, newUnit]);
    broadcastSync({ type: "MASTER_DATA_CHANGED" });
    return { success: true, createdUnit: newUnit };
  };

  // Master Data: Update Cashflow Unit
  const updateCashflowUnit = async (
    id: string,
    unitUpdate: Partial<CashflowUnit>
  ): Promise<{ success: boolean; message?: string }> => {
    const existing = cashflowUnits.find((u) => u.id === id);
    if (!existing) {
      return { success: false, message: "Cashflow Item tidak ditemukan." };
    }

    const cleanCode = unitUpdate.code ? unitUpdate.code.trim().toUpperCase() : existing.code;
    const cleanName = unitUpdate.name !== undefined ? unitUpdate.name.trim() : existing.name;

    if (!cleanName) {
      return { success: false, message: "Nama Cashflow Item tidak boleh kosong." };
    }

    if (cashflowUnits.some((u) => u.id !== id && u.code.toUpperCase() === cleanCode)) {
      return {
        success: false,
        message: `Kode '${cleanCode}' sudah digunakan oleh Cashflow Item lain.`,
      };
    }

    const targetType = unitUpdate.unit_type !== undefined ? unitUpdate.unit_type : existing.unit_type;
    const rawCategory = unitUpdate.category !== undefined ? unitUpdate.category : existing.category;
    const sanitizedCategory = targetType === "EXPENSE" && rawCategory ? rawCategory : null;

    const rawAsset = unitUpdate.linked_asset_id !== undefined ? unitUpdate.linked_asset_id : existing.linked_asset_id;
    const sanitizedAssetId = targetType === "ASSET" && rawAsset ? rawAsset : null;

    if (isSupabaseConfigured) {
      const dbPayload: any = {
        name: cleanName,
        code: cleanCode,
        unit_type: targetType,
        category: sanitizedCategory,
        linked_asset_id: sanitizedAssetId,
      };
      if (unitUpdate.default_urgency !== undefined) dbPayload.default_urgency = unitUpdate.default_urgency;
      if (unitUpdate.is_active !== undefined) dbPayload.is_active = unitUpdate.is_active;

      try {
        const { error } = await supabase
          .from("cashflow_units")
          .update(dbPayload)
          .eq("id", id);

        if (error) {
          console.error("Supabase update unit error:", error);
          let userMsg = `Gagal memperbarui item di database: ${error.message}`;
          if (error.code === "23505") {
            userMsg = `Kode item '${cleanCode}' sudah terdaftar di database.`;
          } else if (error.code === "23503") {
            userMsg = `Kategori '${sanitizedCategory}' tidak valid di database.`;
          }
          return { success: false, message: userMsg };
        }
      } catch (err: any) {
        console.error("Supabase update unit exception:", err);
        return {
          success: false,
          message: `Koneksi database terputus atau offline: ${err.message || "Gagal menghubungi server"}`,
        };
      }
    }

    setCashflowUnits((prev) =>
      prev.map((u) => {
        if (u.id !== id) return u;
        return {
          ...u,
          ...unitUpdate,
          code: cleanCode,
          name: cleanName,
          unit_type: targetType,
          category: sanitizedCategory || undefined,
          linked_asset_id: sanitizedAssetId || undefined,
        };
      })
    );

    broadcastSync({ type: "MASTER_DATA_CHANGED" });
    return { success: true };
  };

  // Master Data: Delete Cashflow Unit
  const deleteCashflowUnit = async (id: string): Promise<{ success: boolean; message?: string }> => {
    const target = cashflowUnits.find((u) => u.id === id);
    if (!target) return { success: false, message: "Cashflow Item tidak ditemukan." };

    const periodsMap = getPeriodsMap();
    const transactions = getTransactions();

    const usedInMonths: string[] = [];
    Object.values(periodsMap).forEach((p) => {
      if (p.items && p.items.some((i) => i.cashflow_unit_id === id)) {
        usedInMonths.push(p.period_month);
      }
    });

    const usedTransactionsCount = transactions.filter((t) => t.cashflow_unit_id === id).length;

    if (usedInMonths.length > 0 || usedTransactionsCount > 0) {
      const reasons: string[] = [];
      if (usedInMonths.length > 0) {
        reasons.push(`dianggarkan pada periode: ${usedInMonths.join(", ")}`);
      }
      if (usedTransactionsCount > 0) {
        reasons.push(`tercatat dalam ${usedTransactionsCount} transaksi riil`);
      }

      return {
        success: false,
        message: `Gak bisa dihapus bro! Cashflow item '${target.name}' sudah ${reasons.join(" dan ")}. Untuk menjaga integritas data historis, lu bisa nonaktifkan (archive) item ini agar tidak muncul di rencana bulan mendatang.`,
      };
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from("cashflow_units").delete().eq("id", id);
        if (error) {
          console.error("Supabase delete unit error:", error);
          return { success: false, message: `Gagal menghapus item dari database: ${error.message}` };
        }
      } catch (err: any) {
        return { success: false, message: `Koneksi database bermasalah: ${err.message || "Gagal menghubungi server"}` };
      }
    }

    setCashflowUnits((prev) => prev.filter((u) => u.id !== id));
    broadcastSync({ type: "MASTER_DATA_CHANGED" });
    return { success: true };
  };

  // Master Data: Categories CRUD
  const createCategory = async (
    cat: Omit<CashflowCategory, "id">
  ): Promise<{ success: boolean; message?: string }> => {
    const cleanCode = cat.code.trim().toUpperCase();
    const cleanName = cat.name.trim();

    if (!cleanName || !cleanCode) {
      return { success: false, message: "Nama dan kode kategori tidak boleh kosong." };
    }

    if (categories.some((c) => c.code.toUpperCase() === cleanCode)) {
      return { success: false, message: `Kode kategori '${cleanCode}' sudah digunakan.` };
    }

    const newCat: CashflowCategory = {
      ...cat,
      id: `cat-${Date.now()}`,
      code: cleanCode,
      name: cleanName,
    };

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from("cashflow_categories").insert(newCat);
        if (error) {
          console.error("Supabase insert category error:", error);
          return { success: false, message: `Gagal menyimpan kategori ke database: ${error.message}` };
        }
      } catch (err: any) {
        return { success: false, message: `Koneksi database bermasalah: ${err.message || "Gagal menghubungi server"}` };
      }
    }

    setCategories((prev) => [...prev, newCat]);
    broadcastSync({ type: "MASTER_DATA_CHANGED" });
    return { success: true };
  };

  const updateCategory = async (
    id: string,
    catUpdate: Partial<CashflowCategory>
  ): Promise<{ success: boolean; message?: string }> => {
    const existing = categories.find((c) => c.id === id);
    if (!existing) return { success: false, message: "Kategori tidak ditemukan." };

    if (catUpdate.code) {
      const cleanCode = catUpdate.code.trim().toUpperCase();
      if (categories.some((c) => c.id !== id && c.code.toUpperCase() === cleanCode)) {
        return { success: false, message: `Kode kategori '${cleanCode}' sudah digunakan.` };
      }
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from("cashflow_categories").update(catUpdate).eq("id", id);
        if (error) {
          console.error("Supabase update category error:", error);
          return { success: false, message: `Gagal memperbarui kategori di database: ${error.message}` };
        }
      } catch (err: any) {
        return { success: false, message: `Koneksi database bermasalah: ${err.message || "Gagal menghubungi server"}` };
      }
    }

    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, ...catUpdate } : c)));
    broadcastSync({ type: "MASTER_DATA_CHANGED" });
    return { success: true };
  };

  const deleteCategory = async (id: string): Promise<{ success: boolean; message?: string }> => {
    const target = categories.find((c) => c.id === id);
    if (!target) return { success: false, message: "Kategori tidak ditemukan." };

    const linkedUnits = cashflowUnits.filter((u) => u.category === target.code);
    if (linkedUnits.length > 0) {
      const sampleNames = linkedUnits.slice(0, 3).map((u) => u.name).join(", ");
      const extra = linkedUnits.length > 3 ? ` dan ${linkedUnits.length - 3} lainnya` : "";
      return {
        success: false,
        message: `Gak bisa dihapus bro! Kategori '${target.name}' masih dipakai oleh ${linkedUnits.length} Cashflow Item (${sampleNames}${extra}). Pindahkan kategori item tersebut dulu sebelum dihapus.`,
      };
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from("cashflow_categories").delete().eq("id", id);
        if (error) {
          console.error("Supabase delete category error:", error);
          return { success: false, message: `Gagal menghapus kategori dari database: ${error.message}` };
        }
      } catch (err: any) {
        return { success: false, message: `Koneksi database bermasalah: ${err.message || "Gagal menghubungi server"}` };
      }
    }

    setCategories((prev) => prev.filter((c) => c.id !== id));
    broadcastSync({ type: "MASTER_DATA_CHANGED" });
    return { success: true };
  };

  // Master Data: Assets CRUD
  const isMissingColumnError = (err: { code?: string; message?: string }) =>
    err.code === "42703" ||
    err.code === "PGRST204" ||
    Boolean(err.message && (err.message.includes("column") || err.message.includes("schema cache")));

  const persistLocalAssetMeta = (asset: Asset) => {
    try {
      const raw = localStorage.getItem("scf_assets_meta");
      const metaMap = raw ? JSON.parse(raw) : {};
      metaMap[asset.id] = {
        platform: asset.platform,
        unit_name: asset.unit_name,
        unit_quantity: asset.unit_quantity,
        price_per_unit: asset.price_per_unit,
      };
      localStorage.setItem("scf_assets_meta", JSON.stringify(metaMap));
    } catch {
      // ignore localStorage errors
    }
  };

  const createAsset = async (
    asset: Omit<Asset, "id" | "total_value">
  ): Promise<{ success: boolean; message?: string }> => {
    const cleanName = asset.name.trim();
    if (!cleanName) return { success: false, message: "Nama aset tidak boleh kosong." };

    const computed = computeAssetValues(asset);
    const newAsset: Asset = {
      ...asset,
      id: `ast-${Date.now()}`,
      name: cleanName,
      platform: asset.platform?.trim() || undefined,
      unit_name: asset.unit_name?.trim() || undefined,
      unit_quantity: asset.unit_name ? Number(asset.unit_quantity) || 0 : undefined,
      price_per_unit: asset.unit_name ? Number(asset.price_per_unit) || 0 : undefined,
      income_generated: computed.income_generated,
      generating_rate: computed.generating_rate,
      total_value: computed.total_value,
    };

    if (isSupabaseConfigured) {
      try {
        const corePayload = {
          id: newAsset.id,
          name: newAsset.name,
          liquidity_tier: newAsset.liquidity_tier,
          main_value: newAsset.main_value,
          generating_rate: newAsset.generating_rate,
          start_date: newAsset.start_date || null,
          income_generated: newAsset.income_generated,
          total_value: newAsset.total_value,
          goal_bucket: newAsset.goal_bucket || null,
          is_external: newAsset.is_external || false,
        };

        const extendedPayload = {
          ...corePayload,
          platform: newAsset.platform || null,
          unit_name: newAsset.unit_name || null,
          unit_quantity: newAsset.unit_quantity ?? null,
          price_per_unit: newAsset.price_per_unit ?? null,
        };

        let { error } = await supabase.from("assets").insert(extendedPayload);

        if (error && isMissingColumnError(error)) {
          const retryRes = await supabase.from("assets").insert(corePayload);
          error = retryRes.error;
        }

        if (error) {
          console.error("Supabase insert asset error:", error);
          return { success: false, message: `Gagal menyimpan aset ke database: ${error.message}` };
        }
      } catch (err: any) {
        return { success: false, message: `Koneksi database bermasalah: ${err.message || "Gagal menghubungi server"}` };
      }
    }

    persistLocalAssetMeta(newAsset);
    setAssets((prev) => [...prev, newAsset]);
    broadcastSync({ type: "MASTER_DATA_CHANGED" });
    return { success: true };
  };

  const updateAsset = async (
    id: string,
    assetUpdate: Partial<Asset>
  ): Promise<{ success: boolean; message?: string }> => {
    const existing = assets.find((a) => a.id === id);
    if (!existing) return { success: false, message: "Aset tidak ditemukan." };

    const merged: Asset = {
      ...existing,
      ...assetUpdate,
      name: (assetUpdate.name !== undefined ? assetUpdate.name : existing.name).trim(),
      platform:
        assetUpdate.platform !== undefined
          ? assetUpdate.platform?.trim() || undefined
          : existing.platform,
      unit_name:
        assetUpdate.unit_name !== undefined
          ? assetUpdate.unit_name?.trim() || undefined
          : existing.unit_name,
    };

    if (!merged.unit_name) {
      merged.unit_quantity = undefined;
      merged.price_per_unit = undefined;
    }

    const computed = computeAssetValues(merged);
    merged.total_value = computed.total_value;
    merged.income_generated = computed.income_generated;
    merged.generating_rate = computed.generating_rate;

    if (isSupabaseConfigured) {
      try {
        const corePayload = {
          name: merged.name,
          liquidity_tier: merged.liquidity_tier,
          main_value: merged.main_value,
          generating_rate: merged.generating_rate,
          start_date: merged.start_date || null,
          income_generated: merged.income_generated,
          total_value: merged.total_value,
          goal_bucket: merged.goal_bucket || null,
          is_external: merged.is_external || false,
        };

        const extendedPayload = {
          ...corePayload,
          platform: merged.platform || null,
          unit_name: merged.unit_name || null,
          unit_quantity: merged.unit_quantity ?? null,
          price_per_unit: merged.price_per_unit ?? null,
        };

        let { error } = await supabase.from("assets").update(extendedPayload).eq("id", id);

        if (error && isMissingColumnError(error)) {
          const retryRes = await supabase.from("assets").update(corePayload).eq("id", id);
          error = retryRes.error;
        }

        if (error) {
          console.error("Supabase update asset error:", error);
          return { success: false, message: `Gagal memperbarui aset di database: ${error.message}` };
        }
      } catch (err: any) {
        return { success: false, message: `Koneksi database bermasalah: ${err.message || "Gagal menghubungi server"}` };
      }
    }

    persistLocalAssetMeta(merged);
    setAssets((prev) => prev.map((a) => (a.id === id ? merged : a)));
    broadcastSync({ type: "MASTER_DATA_CHANGED" });
    return { success: true };
  };

  const removeLocalAssetMeta = (id: string) => {
    try {
      const raw = localStorage.getItem("scf_assets_meta");
      if (!raw) return;
      const metaMap = JSON.parse(raw);
      delete metaMap[id];
      localStorage.setItem("scf_assets_meta", JSON.stringify(metaMap));
    } catch {
      // ignore localStorage errors
    }
  };

  const deleteAsset = async (id: string): Promise<{ success: boolean; message?: string }> => {
    const target = assets.find((a) => a.id === id);
    if (!target) return { success: false, message: "Aset tidak ditemukan." };

    const guard = getAssetDeletionBlocker(id, cashflowUnits, getTransactions());
    if (guard.blocked) {
      const unitNames = guard.linkedUnitNames.join(", ");
      return {
        success: false,
        message: `Gak bisa dihapus bro! Aset '${target.name}' masih punya ${guard.inflowCount} transaksi masuk (${unitNames}) tanpa transaksi keluar/pencairan.`,
      };
    }

    if (isSupabaseConfigured) {
      try {
        if (guard.linkedUnitNames.length > 0) {
          const { error: unlinkError } = await supabase
            .from("cashflow_units")
            .update({ linked_asset_id: null })
            .eq("linked_asset_id", id);
          if (unlinkError) {
            console.error("Supabase unlink asset error:", unlinkError);
            return { success: false, message: `Gagal melepas tautan aset di database: ${unlinkError.message}` };
          }
        }

        const { error } = await supabase.from("assets").delete().eq("id", id);
        if (error) {
          console.error("Supabase delete asset error:", error);
          return { success: false, message: `Gagal menghapus aset dari database: ${error.message}` };
        }
      } catch (err: any) {
        return { success: false, message: `Koneksi database bermasalah: ${err.message || "Gagal menghubungi server"}` };
      }
    }

    removeLocalAssetMeta(id);
    if (guard.linkedUnitNames.length > 0) {
      setCashflowUnits((prev) =>
        prev.map((u) => (u.linked_asset_id === id ? { ...u, linked_asset_id: undefined } : u))
      );
    }
    setAssets((prev) => prev.filter((a) => a.id !== id));
    broadcastSync({ type: "MASTER_DATA_CHANGED" });
    return { success: true };
  };

  // Wishlist Toggle & CRUD
  const toggleWishlistBought = (wishlistId: string) => {
    const target = wishlists.find((w) => w.id === wishlistId);
    const nextBought = target ? !target.is_bought : false;
    const nextStatus: WishlistStatus = nextBought ? "OWNED" : "QUEUE";
    const nextBoughtAt = nextBought ? new Date().toISOString() : null;

    setWishlists((prev) =>
      prev.map((w) =>
        w.id === wishlistId
          ? { ...w, is_bought: nextBought, status: nextStatus, bought_at: nextBoughtAt || undefined }
          : w
      )
    );

    if (isSupabaseConfigured) {
      supabase
        .from("wishlists")
        .update({
          is_bought: nextBought,
          status: nextStatus,
          bought_at: nextBoughtAt,
        })
        .eq("id", wishlistId)
        .then(({ error }) => {
          if (error) {
            // Fallback if status column not yet migrated
            supabase
              .from("wishlists")
              .update({ is_bought: nextBought, bought_at: nextBoughtAt })
              .eq("id", wishlistId)
              .then(() => {});
          }
        });
    }
  };

  const createWishlist = async (input: {
    item_name: string;
    target_amount: number;
    priority: number;
    status: WishlistStatus;
  }): Promise<{ success: boolean; message?: string }> => {
    const cleanName = input.item_name.trim();
    if (!cleanName) return { success: false, message: "Nama item wishlist tidak boleh kosong." };
    const isBought = input.status === "OWNED";
    const newItem: WishlistItem = {
      id: `wl-${Date.now()}`,
      item_name: cleanName,
      target_amount: Math.round(Number(input.target_amount) || 0),
      priority: Math.max(1, Math.round(Number(input.priority) || 1)),
      status: input.status,
      is_bought: isBought,
      bought_at: isBought ? new Date().toISOString() : undefined,
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase.from("wishlists").insert({
        id: newItem.id,
        item_name: newItem.item_name,
        target_amount: newItem.target_amount,
        priority: newItem.priority,
        status: newItem.status,
        is_bought: newItem.is_bought,
        bought_at: newItem.bought_at || null,
      });
      if (error && error.message.includes("status")) {
        const { error: fallbackErr } = await supabase.from("wishlists").insert({
          id: newItem.id,
          item_name: newItem.item_name,
          target_amount: newItem.target_amount,
          priority: newItem.priority,
          is_bought: newItem.is_bought,
          bought_at: newItem.bought_at || null,
        });
        if (fallbackErr) return { success: false, message: fallbackErr.message };
      } else if (error) {
        return { success: false, message: error.message };
      }
    }

    setWishlists((prev) => [...prev, newItem].sort((a, b) => a.priority - b.priority));
    return { success: true };
  };

  const updateWishlist = async (
    id: string,
    input: Partial<Omit<WishlistItem, "id">>
  ): Promise<{ success: boolean; message?: string }> => {
    const target = wishlists.find((w) => w.id === id);
    if (!target) return { success: false, message: "Item wishlist tidak ditemukan." };

    const nextStatus = input.status ?? target.status ?? (target.is_bought ? "OWNED" : "QUEUE");
    const nextBought = input.status !== undefined ? input.status === "OWNED" : (input.is_bought ?? target.is_bought);
    const nextBoughtAt = nextBought ? (target.bought_at || new Date().toISOString()) : undefined;

    const updated: WishlistItem = {
      ...target,
      ...input,
      status: nextStatus,
      is_bought: nextBought,
      bought_at: nextBoughtAt,
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from("wishlists")
        .update({
          item_name: updated.item_name,
          target_amount: updated.target_amount,
          priority: updated.priority,
          status: updated.status,
          is_bought: updated.is_bought,
          bought_at: updated.bought_at || null,
        })
        .eq("id", id);
      if (error && error.message.includes("status")) {
        const { error: fallbackErr } = await supabase
          .from("wishlists")
          .update({
            item_name: updated.item_name,
            target_amount: updated.target_amount,
            priority: updated.priority,
            is_bought: updated.is_bought,
            bought_at: updated.bought_at || null,
          })
          .eq("id", id);
        if (fallbackErr) return { success: false, message: fallbackErr.message };
      } else if (error) {
        return { success: false, message: error.message };
      }
    }

    setWishlists((prev) =>
      prev.map((w) => (w.id === id ? updated : w)).sort((a, b) => a.priority - b.priority)
    );
    return { success: true };
  };

  const deleteWishlist = async (id: string): Promise<{ success: boolean; message?: string }> => {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from("wishlists").delete().eq("id", id);
      if (error) return { success: false, message: error.message };
    }
    setWishlists((prev) => prev.filter((w) => w.id !== id));
    return { success: true };
  };

  return {
    assets,
    setAssets,
    cashflowUnits,
    setCashflowUnits,
    categories,
    setCategories,
    wishlists,
    setWishlists,
    createCashflowUnit,
    updateCashflowUnit,
    deleteCashflowUnit,
    createCategory,
    updateCategory,
    deleteCategory,
    createAsset,
    updateAsset,
    deleteAsset,
    toggleWishlistBought,
    createWishlist,
    updateWishlist,
    deleteWishlist,
  };
}
