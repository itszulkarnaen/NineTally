"use client";

import React, { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { formatRupiah } from "@/lib/utils";
import {
  HandCoins,
  Plus,
  CheckCircle2,
  Clock,
  Trash2,
  ChevronDown,
  ChevronUp,
  ArrowDownLeft,
  Landmark,
  Wallet,
} from "lucide-react";
import { SelfLoan } from "@/types";
import { ValidationAlertState } from "../types";
import { ConfirmDeleteModal } from "@/components/common/ConfirmDeleteModal";
import { CreateSelfLoanModal, RepaySelfLoanModal } from "@/components/common/SelfLoanModals";

interface SelfLoanTabProps {
  setValidationAlert: (alert: ValidationAlertState | null) => void;
  setToast: (msg: string | null) => void;
}

export const SelfLoanTab: React.FC<SelfLoanTabProps> = ({
  setValidationAlert,
  setToast,
}) => {
  const {
    assets,
    selfLoans,
    selfLoanPayments,
    selectedMonth,
    createSelfLoan,
    repaySelfLoan,
    deleteSelfLoan,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "PAID">("ALL");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [repayTargetLoan, setRepayTargetLoan] = useState<SelfLoan | null>(null);
  const [pendingDeleteLoan, setPendingDeleteLoan] = useState<SelfLoan | null>(null);
  const [expandedLoanIds, setExpandedLoanIds] = useState<Record<string, boolean>>({});

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const summary = useMemo(() => {
    let activeRemaining = 0;
    let totalPrincipal = 0;
    let totalPaid = 0;
    let activeCount = 0;
    let paidCount = 0;

    selfLoans.forEach((l) => {
      totalPrincipal += l.principal_amount;
      totalPaid += l.paid_amount;
      if (l.status === "ACTIVE" && l.remaining_amount > 0) {
        activeRemaining += l.remaining_amount;
        activeCount += 1;
      } else {
        paidCount += 1;
      }
    });

    const overallProgress =
      totalPrincipal > 0 ? Math.min(100, Math.round((totalPaid / totalPrincipal) * 100)) : 0;

    return { activeRemaining, totalPrincipal, totalPaid, activeCount, paidCount, overallProgress };
  }, [selfLoans]);

  const filteredLoans = useMemo(() => {
    if (statusFilter === "ALL") return selfLoans;
    return selfLoans.filter((l) => l.status === statusFilter);
  }, [selfLoans, statusFilter]);

  const toggleHistory = (loanId: string) => {
    setExpandedLoanIds((prev) => ({ ...prev, [loanId]: !prev[loanId] }));
  };

  const confirmDelete = async () => {
    if (!pendingDeleteLoan) return;
    const res = await deleteSelfLoan(pendingDeleteLoan.id);
    setPendingDeleteLoan(null);
    if (!res.success) {
      setValidationAlert({
        title: "Hapus Self-Loan Ditolak",
        message: res.message || "Pinjaman aktif belum bisa dihapus sebelum lunas.",
      });
    } else {
      showToast("Riwayat Self-Loan berhasil dihapus.");
    }
  };

  const remainingPct = Math.max(0, 100 - summary.overallProgress);
  const ringCircumference = 2 * Math.PI * 40;
  const ringDashOffset = ringCircumference * (1 - summary.overallProgress / 100);

  return (
    <div className="space-y-5">
      {/* 1. SUMMARY METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="neo-card rounded-3xl p-5 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span className="font-bold text-[10px] uppercase tracking-wider">Sisa Utang ke Diri</span>
            <span className="w-7 h-7 rounded-xl bg-[#F2F5FF] text-[#0284C7] flex items-center justify-center">
              <HandCoins className="w-4 h-4" />
            </span>
          </div>
          <span className="text-xl font-extrabold text-[#131B2E] font-inter">
            {formatRupiah(summary.activeRemaining)}
          </span>
          <span className="text-[11px] text-[#64748B]">
            • {summary.activeCount} pinjaman aktif • 0% bunga
          </span>
        </div>

        <div className="neo-card rounded-3xl p-5 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span className="font-bold text-[10px] uppercase tracking-wider">Total Pokok Dicairkan</span>
            <span className="w-7 h-7 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <span className="text-xl font-extrabold text-[#131B2E] font-inter">
            {formatRupiah(summary.totalPrincipal)}
          </span>
          <span className="text-[11px] text-[#64748B]">Total dana dipinjam</span>
        </div>

        <div className="neo-card rounded-3xl p-5 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span className="font-bold text-[10px] uppercase tracking-wider">Sudah Dikembalikan</span>
            <span className="w-7 h-7 rounded-xl bg-[#ECFDF5] text-[#006C49] flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <span className="text-xl font-extrabold text-[#006C49] font-inter">
            {formatRupiah(summary.totalPaid)}
          </span>
          <span className="text-[11px] text-[#64748B]">
            • Progress pelunasan: {summary.overallProgress}%
          </span>
        </div>

        <div className="neo-card rounded-3xl p-5 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span className="font-bold text-[10px] uppercase tracking-wider">Status Riwayat</span>
            <span className="w-7 h-7 rounded-xl bg-[#F2F5FF] text-[#475569] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <span className="text-xl font-extrabold text-[#131B2E] font-inter">
            {summary.paidCount} Lunas
          </span>
          <span className="text-[11px] text-[#64748B]">
            {summary.activeCount} pinjaman berjalan
          </span>
        </div>
      </div>

      {/* 2. ACTION BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-full border border-[#E2E8F0] shadow-xs">
          {[
            { id: "ALL" as const, label: `Semua (${selfLoans.length})` },
            { id: "ACTIVE" as const, label: `Aktif (${summary.activeCount})` },
            { id: "PAID" as const, label: `Lunas (${summary.paidCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#006194] text-white shadow-xs"
                  : "text-[#64748B] hover:text-[#131B2E]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="px-5 py-2.5 bg-gradient-to-r from-[#006194] to-[#0284C7] hover:brightness-110 text-white font-bold text-xs rounded-full transition flex items-center gap-1.5 shadow-[0_8px_20px_-4px_rgba(2,132,199,0.35)] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Self-Loan (Cairkan Aset)</span>
        </button>
      </div>

      {/* 3. MAIN 2-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT (8 cols): LOANS LIST + EDUCATIONAL CARD */}
        <div className="lg:col-span-8 space-y-5">
          {filteredLoans.length === 0 ? (
            <div className="neo-card rounded-3xl p-10 text-center space-y-2 border-dashed">
              <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] text-[#0284C7] mx-auto flex items-center justify-center">
                <HandCoins className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-extrabold text-[#131B2E]">Belum Ada Self-Loan</h4>
              <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
                Saat butuh dana mendadak, cairkan aset non-eksternalmu di sini agar tercatat sebagai
                utang ke diri sendiri dan bisa dicicil balik hingga lunas.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredLoans.map((loan) => {
                const pct =
                  loan.principal_amount > 0
                    ? Math.min(100, Math.round((loan.paid_amount / loan.principal_amount) * 100))
                    : 0;
                const isPaid = loan.status === "PAID" || loan.remaining_amount <= 0;
                const loanPayments = selfLoanPayments.filter((p) => p.loan_id === loan.id);
                const isExpanded = Boolean(expandedLoanIds[loan.id]);

                return (
                  <div key={loan.id} className="neo-card rounded-3xl p-6 space-y-4">
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                          <Landmark className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-base font-extrabold text-[#131B2E]">{loan.title}</h4>
                            <span
                              className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold inline-flex items-center gap-1 ${
                                isPaid
                                  ? "bg-[#6CF8BB]/60 text-[#005236]"
                                  : "bg-[#6CF8BB]/45 text-[#005236]"
                              }`}
                            >
                              {isPaid ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              <span>{isPaid ? "Lunas" : "Aktif"}</span>
                            </span>
                          </div>
                          <span className="text-[11px] text-[#64748B] font-inter block mt-0.5">
                            ID: {loan.id}
                          </span>
                        </div>
                      </div>

                      {isPaid && (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteLoan(loan)}
                          className="p-2 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                          title="Hapus riwayat pinjaman lunas"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Source & Target Pill Bar */}
                    <div className="bg-[#F2F5FF] rounded-2xl px-4 py-2.5 flex items-center gap-2 flex-wrap text-xs">
                      <span className="font-bold text-[#006194]">Sumber: {loan.asset_name}</span>
                      <span className="text-[#94A3B8]">→</span>
                      <span className="font-bold text-[#006C49] inline-flex items-center gap-1">
                        <Landmark className="w-3.5 h-3.5" />
                        Cair ke Rekening {loan.target_bank}
                      </span>
                      <span className="text-[#94A3B8]">•</span>
                      <span className="text-[#475569] font-medium">{loan.loan_date}</span>
                      {loan.due_date && (
                        <span className="text-amber-700 font-semibold">
                          • Target: {loan.due_date}
                        </span>
                      )}
                    </div>

                    {/* 3 Stat Boxes */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-[#F8FAFC] rounded-2xl p-3.5">
                        <span className="text-[11px] text-[#64748B] block">Pokok Pinjaman</span>
                        <span className="text-base font-extrabold text-[#131B2E] font-inter block mt-1">
                          {formatRupiah(loan.principal_amount)}
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">Dicairkan utuh</span>
                      </div>
                      <div className="bg-[#ECFDF5]/70 rounded-2xl p-3.5">
                        <span className="text-[11px] text-[#64748B] block">Sudah Dibayar</span>
                        <span className="text-base font-extrabold text-[#006C49] font-inter block mt-1">
                          {formatRupiah(loan.paid_amount)}
                        </span>
                        <span className="text-[10px] text-[#006C49] font-semibold">
                          {pct}% dari target
                        </span>
                      </div>
                      <div className="bg-[#F8FAFC] rounded-2xl p-3.5">
                        <span className="text-[11px] text-[#64748B] block">Sisa Utang Pribadi</span>
                        <span
                          className={`text-base font-extrabold font-inter block mt-1 ${
                            isPaid ? "text-[#006C49]" : "text-[#131B2E]"
                          }`}
                        >
                          {formatRupiah(loan.remaining_amount)}
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">
                          {isPaid ? "Lunas sepenuhnya" : "Menunggu cicilan"}
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                        <span>Progress Pengembalian Mandiri</span>
                        <span className="text-[#131B2E] font-bold">{pct}% Selesai</span>
                      </div>
                      <div className="h-2.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 rounded-full ${
                            isPaid ? "bg-[#10B981]" : "bg-[#006C49]"
                          }`}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                      {loan.disbursed_units !== undefined && loan.disbursed_units > 0 && (
                        <span className="text-[11px] text-amber-800 font-medium block">
                          Emas: -{loan.disbursed_units} gr | Kembali: +{loan.returned_units ?? 0} gr
                        </span>
                      )}
                    </div>

                    {loan.notes && (
                      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-3.5 text-xs text-[#475569]">
                        <span className="font-bold text-[#131B2E] block mb-0.5">
                          Catatan Penggunaan:
                        </span>
                        <span className="italic">&ldquo;{loan.notes}&rdquo;</span>
                      </div>
                    )}

                    {/* Footer Actions */}
                    <div className="pt-2 border-t border-[#E2E8F0] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleHistory(loan.id)}
                          className="text-xs font-bold text-[#475569] hover:text-[#131B2E] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                          <span>Riwayat Cicilan ({loanPayments.length} Kali Pembayaran)</span>
                        </button>

                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => setRepayTargetLoan(loan)}
                            className="px-4 py-2 bg-[#006C49] hover:bg-[#005236] text-white font-bold text-xs rounded-full transition shadow-xs cursor-pointer"
                          >
                            Bayar / Cicil Pinjaman
                          </button>
                        )}
                      </div>

                      {isExpanded && (
                        <div className="space-y-1.5 pt-1">
                          {loanPayments.length === 0 ? (
                            <p className="text-xs text-[#64748B] italic">
                              Belum ada pembayaran cicilan tercatat.
                            </p>
                          ) : (
                            loanPayments.map((pay) => (
                              <div
                                key={pay.id}
                                className="flex items-center justify-between text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5"
                              >
                                <div>
                                  <span className="font-bold text-[#131B2E]">
                                    {pay.payment_date}
                                  </span>
                                  <span className="text-[#64748B] ml-1.5">
                                    • via {pay.source_bank}
                                  </span>
                                  {pay.notes && (
                                    <span className="text-[#64748B] block text-[11px]">
                                      {pay.notes}
                                    </span>
                                  )}
                                </div>
                                <div className="text-right">
                                  <span className="font-extrabold text-[#006C49] block font-inter">
                                    +{formatRupiah(pay.amount)}
                                  </span>
                                  {pay.units_restored !== undefined && pay.units_restored > 0 && (
                                    <span className="text-[10px] text-amber-800">
                                      +{pay.units_restored} gr
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Educational Card */}
          <div className="neo-card rounded-3xl p-5 flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#6CF8BB]/45 text-[#005236] flex items-center justify-center shrink-0 text-lg">
              🛡️
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-[#131B2E]">
                Mengapa Self-Loan Lebih Bijak?
              </h4>
              <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                Menjadikan aset sendiri sebagai sumber talangan darurat menghindarkanmu dari
                perangkap bunga kredit konsumtif atau pinjaman online. Kuncinya adalah{" "}
                <strong>komitmen pencatatan</strong> agar nilai portofolio investasimu pulih
                seiring berjalannya waktu.
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT (4 cols): TIPS SEHAT + DONUT PROGRESS */}
        <div className="lg:col-span-4 space-y-5">
          <div className="neo-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-[#6CF8BB]/50 text-[#005236] px-2.5 py-0.5 rounded-full">
                Tips Sehat
              </span>
              <span className="text-base">🦊</span>
            </div>
            <div>
              <h4 className="text-base font-extrabold text-[#131B2E]">
                Zero Anxiety, Full Integrity
              </h4>
              <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">
                Self-loan melindungi kamu dari bunga pinjol tinggi. Perlakukan pinjaman ke diri
                sendiri dengan komitmen yang sama! 💪
              </p>
            </div>

            <div className="bg-[#F8FAFC] rounded-2xl p-5 flex flex-col items-center space-y-4">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#006194"
                    strokeWidth="10"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="10"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-base font-extrabold text-[#131B2E] font-inter">
                    {remainingPct}%
                  </span>
                  <span className="text-[10px] text-[#64748B] font-semibold">Sisa Pokok</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-4 text-[11px] font-semibold text-[#475569]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#006194]" />
                  Terpakai {formatRupiah(summary.activeRemaining)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                  Lunas {formatRupiah(summary.totalPaid)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <CreateSelfLoanModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        assets={assets}
        selectedMonth={selectedMonth}
        onCreate={createSelfLoan}
        onError={(title, message) => setValidationAlert({ title, message })}
        onSuccess={showToast}
      />

      <RepaySelfLoanModal
        loan={repayTargetLoan}
        assets={assets}
        selectedMonth={selectedMonth}
        onClose={() => setRepayTargetLoan(null)}
        onRepay={repaySelfLoan}
        onError={(title, message) => setValidationAlert({ title, message })}
        onSuccess={showToast}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeleteLoan)}
        title="Hapus Riwayat Self-Loan?"
        message={
          pendingDeleteLoan
            ? `Yakin mau menghapus riwayat pinjaman lunas '${pendingDeleteLoan.title}'? (Nilai aset dan saldo bank tidak akan diubah).`
            : ""
        }
        onConfirm={confirmDelete}
        onCancel={() => setPendingDeleteLoan(null)}
      />
    </div>
  );
};

