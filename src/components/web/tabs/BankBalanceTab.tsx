"use client";

import React, { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { formatRupiah } from "@/lib/utils";
import { CurrencyInput } from "@/components/common/CurrencyInput";
import { Landmark, Wallet, Save, Check, ArrowLeftRight, Plus } from "lucide-react";
import { WalletGroup } from "@/types";

export const BankBalanceTab: React.FC = () => {
  const {
    currentMonthData,
    selectedMonth,
    setSelectedMonth,
    availableMonths,
    updateBankBalance,
    wallets,
    walletTransfers,
    updateWalletBalance,
    createWallet,
    transferBetweenWallets,
  } = useApp();

  const [bcaBalanceInput, setBcaBalanceInput] = useState<number>(currentMonthData.real_bca_balance || 0);
  const [jagoBalanceInput, setJagoBalanceInput] = useState<number>(currentMonthData.real_jago_balance || 0);
  const [isBankSavedSuccess, setIsBankSavedSuccess] = useState(false);

  // Multi-Wallet & Transfer state
  const [editingWalletId, setEditingWalletId] = useState<string | null>(null);
  const [editingWalletBalance, setEditingWalletBalance] = useState<number>(0);
  const [transferFromId, setTransferFromId] = useState<string>("w-bca");
  const [transferToId, setTransferToId] = useState<string>("w-cash");
  const [transferAmount, setTransferAmount] = useState<number>(0);
  const [transferDate, setTransferDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [transferNotes, setTransferNotes] = useState<string>("");
  const [walletMsg, setWalletMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isAddWalletOpen, setIsAddWalletOpen] = useState(false);
  const [newWalletName, setNewWalletName] = useState("");
  const [newWalletGroup, setNewWalletGroup] = useState<WalletGroup>("BANK");

  useEffect(() => {
    setBcaBalanceInput(currentMonthData.real_bca_balance || 0);
    setJagoBalanceInput(currentMonthData.real_jago_balance || 0);
  }, [selectedMonth, currentMonthData.real_bca_balance, currentMonthData.real_jago_balance]);

  const handleSaveBankBalance = (e: React.FormEvent) => {
    e.preventDefault();
    updateBankBalance(bcaBalanceInput, jagoBalanceInput);
    setIsBankSavedSuccess(true);
    setTimeout(() => setIsBankSavedSuccess(false), 2500);
  };

  const totalLiquidCash = (currentMonthData.real_bca_balance || 0) + (currentMonthData.real_jago_balance || 0);
  const totalAllWallets = wallets.filter((w) => w.is_active).reduce((s, w) => s + w.balance, 0);
  const totalOperationalWallets = wallets
    .filter((w) => w.is_active && w.is_operational)
    .reduce((s, w) => s + w.balance, 0);

  const handleSaveWalletEdit = async (walletId: string) => {
    const res = await updateWalletBalance(walletId, editingWalletBalance);
    setEditingWalletId(null);
    if (res.success) {
      setWalletMsg({ type: "ok", text: "Saldo wallet berhasil diperbarui!" });
      setTimeout(() => setWalletMsg(null), 2500);
    } else {
      setWalletMsg({ type: "err", text: res.message || "Gagal update saldo wallet." });
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await transferBetweenWallets({
      from_wallet_id: transferFromId,
      to_wallet_id: transferToId,
      amount: transferAmount,
      transfer_date: transferDate,
      notes: transferNotes,
    });
    if (res.success) {
      setTransferAmount(0);
      setTransferNotes("");
      setWalletMsg({ type: "ok", text: "Transfer antar wallet berhasil dicatat!" });
      setTimeout(() => setWalletMsg(null), 2500);
    } else {
      setWalletMsg({ type: "err", text: res.message || "Gagal melakukan transfer." });
    }
  };

  const handleCreateWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createWallet({
      name: newWalletName,
      wallet_group: newWalletGroup,
      balance: 0,
      is_operational: true,
    });
    if (res.success) {
      setNewWalletName("");
      setIsAddWalletOpen(false);
      setWalletMsg({ type: "ok", text: "Wallet baru ditambahkan!" });
      setTimeout(() => setWalletMsg(null), 2500);
    } else {
      setWalletMsg({ type: "err", text: res.message || "Gagal menambah wallet." });
    }
  };

  return (
    <div className="space-y-6">
      {/* Saldo Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="neo-card rounded-3xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
              <div>
                <span className="font-extrabold text-[11px] uppercase tracking-wider text-[#0284C7] block">
                  BCA Utama
                </span>
                <span className="text-[11px] text-[#64748B]">Operasional Kas Harian</span>
              </div>
            </div>
            <span className="text-[10px] bg-[#F2F5FF] text-[#475569] px-2.5 py-0.5 rounded-full font-bold shrink-0">
              {selectedMonth} • UTAMA
            </span>
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-[#131B2E] font-inter">
              {formatRupiah(currentMonthData.real_bca_balance || 0)}
            </h3>
            <div className="mt-2 h-1.5 w-full bg-[#F2F5FF] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0284C7] rounded-full"
                style={{
                  width:
                    totalLiquidCash > 0
                      ? `${Math.round(((currentMonthData.real_bca_balance || 0) / totalLiquidCash) * 100)}%`
                      : "0%",
                }}
              />
            </div>
          </div>
        </div>

        <div className="neo-card rounded-3xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#ECFDF5] text-[#006C49] flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
              <div>
                <span className="font-extrabold text-[11px] uppercase tracking-wider text-[#006C49] block">
                  Bank Jago
                </span>
                <span className="text-[11px] text-[#64748B]">Tabungan & Kantong Pos</span>
              </div>
            </div>
            <span className="text-[10px] bg-[#F2F5FF] text-[#475569] px-2.5 py-0.5 rounded-full font-bold shrink-0">
              {selectedMonth} • KANTONG
            </span>
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-[#131B2E] font-inter">
              {formatRupiah(currentMonthData.real_jago_balance || 0)}
            </h3>
            <div className="mt-2 h-1.5 w-full bg-[#F2F5FF] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#10B981] rounded-full"
                style={{
                  width:
                    totalLiquidCash > 0
                      ? `${Math.round(((currentMonthData.real_jago_balance || 0) / totalLiquidCash) * 100)}%`
                      : "0%",
                }}
              />
            </div>
          </div>
        </div>

        <div className="neo-card rounded-3xl p-5 bg-gradient-to-br from-[#FFFFFF] to-[#F0F7FD] flex flex-col justify-between space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#E0F2FE] text-[#006194] flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <span className="font-extrabold text-[11px] uppercase tracking-wider text-[#006194] block">
                  Total Liquid Cash
                </span>
                <span className="text-[11px] text-[#64748B]">Siap Dibelanjakan</span>
              </div>
            </div>
            <span className="text-[10px] bg-[#6CF8BB]/60 text-[#005236] px-2.5 py-0.5 rounded-full font-bold shrink-0">
              ● Live Sync
            </span>
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-[#0284C7] font-inter">
              {formatRupiah(totalLiquidCash)}
            </h3>
            <p className="text-[11px] text-[#64748B] mt-1 font-medium">
              Konsolidasi 2 Rekening Operasional
            </p>
          </div>
        </div>
      </div>

      {/* Form Input Saldo Riil Bulan Ini */}
      <div className="neo-card rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#131B2E]">
                Update Saldo Bank Bulan {selectedMonth}
              </h3>
              <p className="text-xs text-[#64748B]">
                Input posisi saldo riil yang tercatat di m-banking kamu secara berkala.
              </p>
            </div>
          </div>

          {isBankSavedSuccess ? (
            <span className="text-xs font-bold text-[#005236] bg-[#6CF8BB]/50 px-3.5 py-1.5 rounded-full animate-in fade-in flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" /> Saldo Bank Tersimpan!
            </span>
          ) : (
            <span className="text-[11px] font-semibold text-[#64748B] bg-[#F2F5FF] px-3 py-1 rounded-full">
              Auto-recalculate active
            </span>
          )}
        </div>

        <form onSubmit={handleSaveBankBalance} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="text-xs font-bold text-[#475569] block mb-1.5">
              Saldo BCA Utama (Rp)
            </label>
            <CurrencyInput
              value={bcaBalanceInput}
              onChange={(val) => setBcaBalanceInput(val)}
              placeholder="0"
              className="w-full text-sm font-bold bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-[#131B2E] focus:border-[#0284C7] focus:outline-hidden"
            />
          </div>

          <div className="md:col-span-5">
            <label className="text-xs font-bold text-[#475569] block mb-1.5">
              Saldo Bank Jago (Rp)
            </label>
            <CurrencyInput
              value={jagoBalanceInput}
              onChange={(val) => setJagoBalanceInput(val)}
              placeholder="0"
              className="w-full text-sm font-bold bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-[#131B2E] focus:border-[#0284C7] focus:outline-hidden"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#006194] to-[#0284C7] hover:brightness-110 text-white font-bold text-xs shadow-[0_8px_20px_-4px_rgba(2,132,199,0.3)] transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </div>

      {/* Table: Historical Monthly Bank Balance */}
      <div className="neo-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-sm font-extrabold text-[#131B2E]">
              Historical Bank Balance (Rekap Bulanan Kas)
            </h3>
            <p className="text-xs text-[#64748B]">
              Pantau rekam jejak kas operasional yang tersimpan di database multi-periode.
            </p>
          </div>
          <span className="text-[11px] font-bold text-[#475569] bg-[#F2F5FF] px-3 py-1 rounded-full">
            {availableMonths.length} Periode Terpantau
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-3">Periode</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Saldo BCA</th>
                <th className="py-3 px-3 text-right">Saldo Jago</th>
                <th className="py-3 px-3 text-right">Total Liquid</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/70 text-[#131B2E]">
              {availableMonths.map((m) => {
                const isCurrent = m.value === selectedMonth;
                const bca = isCurrent ? currentMonthData.real_bca_balance || 0 : 0;
                const jago = isCurrent ? currentMonthData.real_jago_balance || 0 : 0;
                const total = bca + jago;

                return (
                  <tr
                    key={m.value}
                    className={`hover:bg-[#F0F7FD] transition ${
                      isCurrent ? "bg-[#E0F2FE]/35" : ""
                    }`}
                  >
                    <td className="py-3.5 px-3 font-bold flex items-center gap-2">
                      <span>{m.label}</span>
                      {isCurrent && (
                        <span className="text-[10px] bg-[#006194] text-white px-2.5 py-0.5 rounded-full font-bold">
                          ★ Aktif
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                          m.value < "2026-11"
                            ? "bg-slate-100 text-slate-600"
                            : m.value === "2026-11"
                            ? "bg-[#6CF8BB]/60 text-[#005236]"
                            : "bg-[#E0F2FE] text-[#0369A1]"
                        }`}
                      >
                        {m.value < "2026-11" ? "LOCKED" : m.value === "2026-11" ? "ACTIVE" : "PLAN"}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold font-inter">
                      {formatRupiah(bca)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold font-inter">
                      {formatRupiah(jago)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-extrabold text-[#0284C7] font-inter">
                      {formatRupiah(total)}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <button
                        onClick={() => setSelectedMonth(m.value)}
                        className={`px-3.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                          isCurrent
                            ? "bg-[#E0F2FE] text-[#0369A1]"
                            : "bg-[#F8FAFC] hover:bg-[#E0F2FE] text-[#475569] border border-[#E2E8F0]"
                        }`}
                      >
                        {isCurrent ? "Diedit" : "Pilih"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Multi-Wallet & Transfer Antar Wallet (BCA, Jago Kantong, GoPay, ShopeePay, Cash) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 neo-card rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
            <div>
              <h3 className="text-sm font-extrabold text-[#131B2E]">
                Multi-Wallet & Kantong Penyimpanan
              </h3>
              <p className="text-xs text-[#64748B]">
                Operasional: <strong className="text-[#0284C7]">{formatRupiah(totalOperationalWallets)}</strong> • Total Semua Kantong:{" "}
                <strong className="text-[#131B2E]">{formatRupiah(totalAllWallets)}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsAddWalletOpen((v) => !v)}
              className="px-3.5 py-1.5 rounded-full bg-[#F0F7FD] hover:bg-[#E0F2FE] text-[#0369A1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Wallet</span>
            </button>
          </div>

          {walletMsg && (
            <div
              className={`text-xs font-bold px-3.5 py-2 rounded-2xl ${
                walletMsg.type === "ok"
                  ? "bg-[#6CF8BB]/45 text-[#005236]"
                  : "bg-[#FFE4E6] text-[#B90538]"
              }`}
            >
              {walletMsg.text}
            </div>
          )}

          {isAddWalletOpen && (
            <form onSubmit={handleCreateWallet} className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-3.5 flex flex-wrap items-end gap-2.5">
              <div className="flex-1 min-w-[160px]">
                <label className="text-[11px] font-bold text-[#475569] block mb-1">Nama Wallet</label>
                <input
                  type="text"
                  value={newWalletName}
                  onChange={(e) => setNewWalletName(e.target.value)}
                  placeholder="misal: OVO / Dana / Jago Darurat"
                  className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-1.5 text-xs text-[#131B2E]"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#475569] block mb-1">Grup</label>
                <select
                  value={newWalletGroup}
                  onChange={(e) => setNewWalletGroup(e.target.value as WalletGroup)}
                  className="bg-white border border-[#E2E8F0] rounded-xl px-3 py-1.5 text-xs text-[#131B2E]"
                >
                  <option value="BANK">Bank</option>
                  <option value="EWALLET">E-Wallet</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-[#006194] text-white text-xs font-bold cursor-pointer"
              >
                Simpan
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {wallets
              .filter((w) => w.is_active)
              .map((w) => {
                const isEditing = editingWalletId === w.id;
                return (
                  <div
                    key={w.id}
                    className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-extrabold text-[#131B2E] block">{w.name}</span>
                        <span className="text-[10px] font-bold text-[#64748B]">
                          {w.wallet_group} {!w.is_operational && "• Tabungan"}
                        </span>
                      </div>
                      {!isEditing ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWalletId(w.id);
                            setEditingWalletBalance(w.balance);
                          }}
                          className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSaveWalletEdit(w.id)}
                          className="text-[11px] font-bold bg-[#006C49] text-white px-2.5 py-0.5 rounded-full cursor-pointer"
                        >
                          Simpan
                        </button>
                      )}
                    </div>
                    {isEditing ? (
                      <CurrencyInput
                        value={editingWalletBalance}
                        onChange={setEditingWalletBalance}
                        textAlign="right"
                      />
                    ) : (
                      <span className="text-base font-extrabold text-[#131B2E] font-inter">
                        {formatRupiah(w.balance)}
                      </span>
                    )}
                  </div>
                );
              })}
          </div>
        </div>

        {/* Transfer Antar Wallet (Top-Up E-Wallet / Tarik Tunai Cash) */}
        <div className="xl:col-span-5 neo-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#E2E8F0]">
            <div className="w-9 h-9 rounded-2xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#131B2E]">Transfer Antar Wallet</h3>
              <p className="text-xs text-[#64748B]">
                Catat tarik tunai (BCA → Cash) atau top-up e-wallet tanpa dihitung pengeluaran.
              </p>
            </div>
          </div>

          <form onSubmit={handleTransferSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-[#475569] block mb-1">Dari Wallet</label>
                <select
                  value={transferFromId}
                  onChange={(e) => setTransferFromId(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-2 text-xs font-semibold text-[#131B2E]"
                >
                  {wallets.filter((w) => w.is_active).map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#475569] block mb-1">Ke Wallet</label>
                <select
                  value={transferToId}
                  onChange={(e) => setTransferToId(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-2 text-xs font-semibold text-[#131B2E]"
                >
                  {wallets.filter((w) => w.is_active).map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-[#475569] block mb-1">Nominal (Rp)</label>
                <CurrencyInput
                  value={transferAmount}
                  onChange={setTransferAmount}
                  textAlign="right"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#475569] block mb-1">Tanggal</label>
                <input
                  type="date"
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-2 text-xs text-[#131B2E]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#475569] block mb-1">Catatan (Opsional)</label>
              <input
                type="text"
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                placeholder="misal: Tarik tunai ATM / Topup GoPay"
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#131B2E]"
              />
            </div>

            <button
              type="submit"
              disabled={transferAmount <= 0 || transferFromId === transferToId}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#006194] to-[#0284C7] disabled:opacity-40 text-white font-bold text-xs cursor-pointer"
            >
              Pindahkan Saldo
            </button>
          </form>

          {walletTransfers.length > 0 && (
            <div className="pt-2 border-t border-[#E2E8F0] space-y-1.5 max-h-40 overflow-y-auto">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block">
                Riwayat Transfer Terakhir
              </span>
              {walletTransfers.slice(0, 5).map((tr) => {
                const fromW = wallets.find((w) => w.id === tr.from_wallet_id)?.name || tr.from_wallet_id;
                const toW = wallets.find((w) => w.id === tr.to_wallet_id)?.name || tr.to_wallet_id;
                return (
                  <div key={tr.id} className="flex items-center justify-between text-[11px] bg-[#F8FAFC] px-3 py-1.5 rounded-xl">
                    <span className="font-semibold text-[#131B2E]">
                      {fromW} → {toW} <span className="text-[#64748B] font-normal">({tr.transfer_date})</span>
                    </span>
                    <span className="font-extrabold text-[#0284C7] font-inter">{formatRupiah(tr.amount)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

