"use client";

import React, { useState, useEffect } from "react";
import { formatRupiah } from "@/lib/utils";
import { CurrencyInput } from "@/components/common/CurrencyInput";
import { Landmark, X, Check, ArrowLeftRight } from "lucide-react";
import { Wallet } from "@/types";

interface BankBalanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMonth: string;
  currentBca: number;
  currentJago: number;
  onSaveBankBalance: (bca: number, jago: number) => void;
  wallets?: Wallet[];
  onUpdateWalletBalance?: (walletId: string, balance: number) => Promise<{ success: boolean; message?: string }>;
  onTransferWallets?: (input: {
    from_wallet_id: string;
    to_wallet_id: string;
    amount: number;
    transfer_date: string;
    notes?: string;
  }) => Promise<{ success: boolean; message?: string }>;
}

export const BankBalanceModal: React.FC<BankBalanceModalProps> = ({
  isOpen,
  onClose,
  selectedMonth,
  currentBca,
  currentJago,
  onSaveBankBalance,
  wallets = [],
  onUpdateWalletBalance,
  onTransferWallets,
}) => {
  const [modalTab, setModalTab] = useState<"wallets" | "transfer">("wallets");
  const [inputBcaBalance, setInputBcaBalance] = useState<number>(currentBca);
  const [inputJagoBalance, setInputJagoBalance] = useState<number>(currentJago);
  const [walletDrafts, setWalletDrafts] = useState<Record<string, number>>({});
  const [transferFromId, setTransferFromId] = useState<string>("w-bca");
  const [transferToId, setTransferToId] = useState<string>("w-cash");
  const [transferAmount, setTransferAmount] = useState<number>(0);
  const [transferNotes, setTransferNotes] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isTransferring, setIsTransferring] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setInputBcaBalance(currentBca);
      setInputJagoBalance(currentJago);
      const drafts: Record<string, number> = {};
      wallets.forEach((w) => {
        drafts[w.id] = w.balance;
      });
      setWalletDrafts(drafts);
      setStatusMsg(null);
    }
  }, [isOpen, currentBca, currentJago, wallets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wallets.length > 0 && onUpdateWalletBalance) {
      for (const w of wallets) {
        const nextVal = walletDrafts[w.id];
        if (nextVal !== undefined && nextVal !== w.balance) {
          await onUpdateWalletBalance(w.id, nextVal);
        }
      }
      const bcaW = walletDrafts["w-bca"] ?? inputBcaBalance;
      const jagoW =
        (walletDrafts["w-jago-main"] ?? 0) +
        (walletDrafts["w-jago-jajan"] ?? 0);
      onSaveBankBalance(bcaW, jagoW > 0 ? jagoW : inputJagoBalance);
    } else {
      onSaveBankBalance(inputBcaBalance, inputJagoBalance);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onTransferWallets || isTransferring) return;
    setIsTransferring(true);
    setStatusMsg(null);
    try {
      const res = await onTransferWallets({
        from_wallet_id: transferFromId,
        to_wallet_id: transferToId,
        amount: transferAmount,
        transfer_date: new Date().toISOString().slice(0, 10),
        notes: transferNotes,
      });
      if (res.success) {
        setTransferAmount(0);
        setTransferNotes("");
        setStatusMsg({ type: "ok", text: "Transfer saldo berhasil!" });
        setTimeout(() => setStatusMsg(null), 2500);
      } else {
        setStatusMsg({ type: "err", text: res.message || "Gagal transfer." });
      }
    } finally {
      setIsTransferring(false);
    }
  };

  if (!isOpen) return null;

  const operationalTotal =
    wallets.length > 0
      ? wallets
          .filter((w) => w.is_active && w.is_operational)
          .reduce((s, w) => s + (walletDrafts[w.id] ?? w.balance), 0)
      : inputBcaBalance + inputJagoBalance;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-[#FFFFFF] w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-xl border border-[#EEEEEE] space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[#EEEEEE]">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#2196F3]/15 text-[#2196F3]">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#242921]">Wallets & Saldo Kas</h3>
              <p className="text-[10px] text-[#666E61]">Periode: {selectedMonth}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#666E61] hover:text-[#242921] transition rounded-full cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {wallets.length > 0 && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#E3F2FD]/40 rounded-xl border border-[#EEEEEE]">
            <button
              type="button"
              onClick={() => setModalTab("wallets")}
              className={`py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                modalTab === "wallets" ? "bg-[#2196F3] text-white" : "text-[#666E61]"
              }`}
            >
              Saldo Wallets
            </button>
            <button
              type="button"
              onClick={() => setModalTab("transfer")}
              className={`py-1.5 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1 cursor-pointer ${
                modalTab === "transfer" ? "bg-[#2196F3] text-white" : "text-[#666E61]"
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Transfer</span>
            </button>
          </div>
        )}

        {statusMsg && (
          <div
            className={`p-2.5 rounded-xl border text-xs font-bold text-center ${
              statusMsg.type === "err"
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {modalTab === "wallets" ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            {wallets.length > 0 ? (
              <div className="space-y-2.5">
                {wallets
                  .filter((w) => w.is_active)
                  .map((w) => (
                    <div key={w.id} className="flex items-center justify-between gap-3 bg-[#F8FAFC] border border-[#EEEEEE] rounded-xl px-3 py-2">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#242921] block truncate">{w.name}</span>
                        <span className="text-[10px] text-[#666E61]">
                          {w.wallet_group} {!w.is_operational && "• Tabungan"}
                        </span>
                      </div>
                      <div className="w-36 shrink-0">
                        <CurrencyInput
                          value={walletDrafts[w.id] ?? w.balance}
                          onChange={(val) => setWalletDrafts((prev) => ({ ...prev, [w.id]: val }))}
                          textAlign="right"
                        />
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <>
                <div>
                  <label className="text-[11px] font-semibold text-[#666E61] block mb-1">
                    Saldo Riil BCA Utama
                  </label>
                  <CurrencyInput
                    value={inputBcaBalance}
                    onChange={(val) => setInputBcaBalance(val)}
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#666E61] block mb-1">
                    Saldo Riil Bank Jago (Opsional)
                  </label>
                  <CurrencyInput
                    value={inputJagoBalance}
                    onChange={(val) => setInputJagoBalance(val)}
                    placeholder="0"
                  />
                </div>
              </>
            )}

            <div className="p-3 rounded-xl bg-[#E3F2FD] border border-[#2196F3]/30 text-[11px] text-[#242921] space-y-0.5">
              <span className="font-bold text-[#2196F3] block">Total Kas Operasional:</span>
              <span className="text-base font-extrabold text-[#242921]">
                {formatRupiah(operationalTotal)}
              </span>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl font-bold text-xs shadow-xs transition flex items-center justify-center gap-2 bg-[#2196F3] hover:bg-[#1E88E5] text-white active:scale-[0.99] cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Simpan Saldo Wallets</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleTransfer} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-[#666E61] block mb-1">Dari</label>
                <select
                  value={transferFromId}
                  onChange={(e) => setTransferFromId(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#EEEEEE] rounded-xl px-2.5 py-2 text-xs font-bold text-[#242921]"
                >
                  {wallets.filter((w) => w.is_active).map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#666E61] block mb-1">Ke</label>
                <select
                  value={transferToId}
                  onChange={(e) => setTransferToId(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#EEEEEE] rounded-xl px-2.5 py-2 text-xs font-bold text-[#242921]"
                >
                  {wallets.filter((w) => w.is_active).map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-[#666E61] block mb-1">Nominal Transfer (Rp)</label>
              <CurrencyInput
                value={transferAmount}
                onChange={setTransferAmount}
                textAlign="right"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-[#666E61] block mb-1">Catatan (Opsional)</label>
              <input
                type="text"
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                placeholder="misal: Tarik tunai / Topup GoPay"
                className="w-full bg-[#F8FAFC] border border-[#EEEEEE] rounded-xl px-3 py-2 text-xs text-[#242921]"
              />
            </div>

            <button
              type="submit"
              disabled={isTransferring || transferAmount <= 0 || transferFromId === transferToId}
              className="w-full py-3 rounded-2xl font-bold text-xs shadow-xs transition flex items-center justify-center gap-2 bg-[#2196F3] hover:bg-[#1E88E5] disabled:opacity-40 text-white cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>{isTransferring ? "Memindahkan..." : "Pindahkan Saldo"}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

