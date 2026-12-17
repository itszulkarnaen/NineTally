"use client";

import { useState } from "react";
import { Wallet, WalletGroup, WalletTransfer } from "@/types";
import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";

export const DEFAULT_WALLETS: Wallet[] = [
  { id: "w-bca", name: "BCA Utama", wallet_group: "BANK", balance: 0, is_operational: true, is_active: true, sort_order: 1 },
  { id: "w-jago-main", name: "Jago Main", wallet_group: "BANK", balance: 0, is_operational: true, is_active: true, sort_order: 2 },
  { id: "w-jago-jajan", name: "Jago Jajan", wallet_group: "BANK", balance: 0, is_operational: true, is_active: true, sort_order: 3 },
  { id: "w-jago-nabung", name: "Jago Nabung", wallet_group: "BANK", balance: 0, is_operational: false, is_active: true, sort_order: 4 },
  { id: "w-gopay", name: "GoPay", wallet_group: "EWALLET", balance: 0, is_operational: true, is_active: true, sort_order: 5 },
  { id: "w-shopeepay", name: "ShopeePay", wallet_group: "EWALLET", balance: 0, is_operational: true, is_active: true, sort_order: 6 },
  { id: "w-cash", name: "Cash / Dompet", wallet_group: "CASH", balance: 0, is_operational: true, is_active: true, sort_order: 7 },
];

interface UseWalletsOptions {
  broadcastSync: (payload: Record<string, unknown>) => void;
}

export function useWallets({ broadcastSync }: UseWalletsOptions) {
  const [wallets, setWallets] = useState<Wallet[]>(DEFAULT_WALLETS);
  const [walletTransfers, setWalletTransfers] = useState<WalletTransfer[]>([]);

  const updateWalletBalance = async (
    walletId: string,
    newBalance: number
  ): Promise<{ success: boolean; message?: string }> => {
    const cleanBalance = Math.round(Number(newBalance) || 0);
    setWallets((prev) =>
      prev.map((w) => (w.id === walletId ? { ...w, balance: cleanBalance } : w))
    );

    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from("wallets")
        .update({ balance: cleanBalance })
        .eq("id", walletId);
      if (error) {
        return { success: false, message: `Gagal update saldo wallet: ${error.message}` };
      }
    }

    broadcastSync({ type: "WALLETS_CHANGED" });
    return { success: true };
  };

  const applyWalletDelta = (walletId: string, delta: number) => {
    if (!walletId || delta === 0) return;
    let nextBalance = 0;
    setWallets((prev) =>
      prev.map((w) => {
        if (w.id !== walletId) return w;
        nextBalance = Math.round(w.balance + delta);
        return { ...w, balance: nextBalance };
      })
    );

    if (isSupabaseConfigured) {
      const target = wallets.find((w) => w.id === walletId);
      const computed = target ? Math.round(target.balance + delta) : nextBalance;
      supabase
        .from("wallets")
        .update({ balance: computed })
        .eq("id", walletId)
        .then(({ error }) => {
          if (error) console.warn("Supabase wallet delta sync error:", error.message);
        });
    }
    broadcastSync({ type: "WALLETS_CHANGED" });
  };

  const createWallet = async (input: {
    name: string;
    wallet_group: WalletGroup;
    balance?: number;
    is_operational?: boolean;
  }): Promise<{ success: boolean; message?: string }> => {
    const cleanName = input.name.trim();
    if (!cleanName) return { success: false, message: "Nama wallet tidak boleh kosong." };

    const newWallet: Wallet = {
      id: `w-${Date.now()}`,
      name: cleanName,
      wallet_group: input.wallet_group,
      balance: Math.round(Number(input.balance) || 0),
      is_operational: input.is_operational ?? true,
      is_active: true,
      sort_order: wallets.length + 1,
      created_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase.from("wallets").insert({
        id: newWallet.id,
        name: newWallet.name,
        wallet_group: newWallet.wallet_group,
        balance: newWallet.balance,
        is_operational: newWallet.is_operational,
        is_active: newWallet.is_active,
        sort_order: newWallet.sort_order,
      });
      if (error) {
        return { success: false, message: `Gagal menambah wallet: ${error.message}` };
      }
    }

    setWallets((prev) => [...prev, newWallet]);
    broadcastSync({ type: "WALLETS_CHANGED" });
    return { success: true };
  };

  const transferBetweenWallets = async (input: {
    from_wallet_id: string;
    to_wallet_id: string;
    amount: number;
    transfer_date: string;
    notes?: string;
  }): Promise<{ success: boolean; message?: string }> => {
    const amount = Math.round(Number(input.amount) || 0);
    if (amount <= 0) {
      return { success: false, message: "Nominal transfer harus lebih dari Rp 0." };
    }
    if (input.from_wallet_id === input.to_wallet_id) {
      return { success: false, message: "Wallet asal dan tujuan tidak boleh sama." };
    }

    const fromWallet = wallets.find((w) => w.id === input.from_wallet_id);
    const toWallet = wallets.find((w) => w.id === input.to_wallet_id);
    if (!fromWallet || !toWallet) {
      return { success: false, message: "Wallet asal atau tujuan tidak ditemukan." };
    }

    const nextFromBalance = fromWallet.balance - amount;
    const nextToBalance = toWallet.balance + amount;
    const nowIso = new Date().toISOString();
    const newTransfer: WalletTransfer = {
      id: `wt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      from_wallet_id: fromWallet.id,
      to_wallet_id: toWallet.id,
      amount,
      transfer_date: input.transfer_date,
      notes: input.notes?.trim() || undefined,
      created_at: nowIso,
    };

    if (isSupabaseConfigured) {
      const { error: trErr } = await supabase.from("wallet_transfers").insert({
        id: newTransfer.id,
        from_wallet_id: newTransfer.from_wallet_id,
        to_wallet_id: newTransfer.to_wallet_id,
        amount: newTransfer.amount,
        transfer_date: newTransfer.transfer_date,
        notes: newTransfer.notes || null,
        created_at: nowIso,
      });
      if (trErr) {
        return { success: false, message: `Gagal menyimpan transfer: ${trErr.message}` };
      }

      const [fromRes, toRes] = await Promise.all([
        supabase.from("wallets").update({ balance: nextFromBalance }).eq("id", fromWallet.id),
        supabase.from("wallets").update({ balance: nextToBalance }).eq("id", toWallet.id),
      ]);
      if (fromRes.error || toRes.error) {
        const msg = fromRes.error?.message || toRes.error?.message || "Unknown error";
        return { success: false, message: `Transfer tercatat, tapi gagal update saldo wallet: ${msg}` };
      }
    }

    setWallets((prev) =>
      prev.map((w) => {
        if (w.id === fromWallet.id) return { ...w, balance: nextFromBalance };
        if (w.id === toWallet.id) return { ...w, balance: nextToBalance };
        return w;
      })
    );
    setWalletTransfers((prev) => [newTransfer, ...prev]);
    broadcastSync({ type: "WALLETS_CHANGED" });
    return { success: true };
  };

  return {
    wallets,
    setWallets,
    walletTransfers,
    setWalletTransfers,
    updateWalletBalance,
    applyWalletDelta,
    createWallet,
    transferBetweenWallets,
  };
}
