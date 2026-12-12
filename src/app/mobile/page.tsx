"use client";

import { useState, useMemo, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { formatRupiah } from "@/lib/utils";
import { Check } from "lucide-react";
import { CashflowTransaction } from "@/types";

import { MobileTab } from "@/components/mobile/types";
import { MobileTopBar } from "@/components/mobile/MobileTopBar";
import { MobileNavTabs } from "@/components/mobile/MobileNavTabs";
import { HomeMobileTab } from "@/components/mobile/tabs/HomeMobileTab";
import { TransactionsTab } from "@/components/mobile/tabs/TransactionsTab";
import { ChartTab } from "@/components/mobile/tabs/ChartTab";
import { AssetsMobileTab } from "@/components/mobile/tabs/AssetsMobileTab";
import { SelfLoanMobileTab } from "@/components/mobile/tabs/SelfLoanMobileTab";
import { WishlistTab } from "@/components/mobile/tabs/WishlistTab";
import { RecordTransactionModal } from "@/components/mobile/modals/RecordTransactionModal";
import { BankBalanceModal } from "@/components/mobile/modals/BankBalanceModal";

export default function MobilePage() {
  const {
    assets,
    cashflowUnits,
    categories,
    currentMonthData,
    wishlists,
    wallets,
    transactions,
    selfLoans,
    payrollSettings,
    getPreviousMonthUnitNominal,
    selectedMonth,
    setSelectedMonth,
    updateBankBalance,
    updateWalletBalance,
    transferBetweenWallets,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    toggleItemRealized,
    toggleWishlistBought,
    createWishlist,
    updateWishlist,
    deleteWishlist,
  } = useApp();

  const [activeTab, setActiveTab] = useState<MobileTab>("home");

  // Privacy feature: Hide/Show Balance
  const [isBalanceHidden, setIsBalanceHidden] = useState(false);

  // Modals state
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<CashflowTransaction | null>(null);
  const [txModalPreselectedUnitId, setTxModalPreselectedUnitId] = useState<string | undefined>();
  const [txModalDefaultType, setTxModalDefaultType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [isSuccessToast, setIsSuccessToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("Transaksi berhasil dicatat!");

  const budgetItems = currentMonthData.items;

  useEffect(() => {
    try {
      const saved = localStorage.getItem("scf_hide_balance");
      if (saved !== null) {
        setIsBalanceHidden(saved === "true");
      }
    } catch {}
  }, []);

  const toggleHideBalance = () => {
    setIsBalanceHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("scf_hide_balance", String(next));
      } catch {}
      return next;
    });
  };

  const maskNominal = (amount: number, hideSymbol = false) => {
    if (isBalanceHidden) {
      return hideSymbol ? "••••••••" : "Rp ••••••••";
    }
    return formatRupiah(amount);
  };

  const handleLogout = async () => {
    if (window.confirm("Yakin mau keluar dari NineTally?")) {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/login";
    }
  };

  // Net Worth Tiers Calculation
  const netWorthSummary = useMemo(() => {
    let liquid = 0;
    let semiLiquid = 0;
    let illiquid = 0;

    assets.forEach((a) => {
      if (a.liquidity_tier === "LIQUID") liquid += a.total_value;
      else if (a.liquidity_tier === "SEMI_LIQUID") semiLiquid += a.total_value;
      else if (a.liquidity_tier === "ILLIQUID") illiquid += a.total_value;
    });

    const totalDuitCok = liquid + semiLiquid + illiquid;
    return { totalDuitCok, liquid, semiLiquid, illiquid };
  }, [assets]);

  // Transactions for the currently selected month
  const monthTransactions = useMemo(() => {
    return transactions
      .filter((t) => t.period_id === selectedMonth)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, selectedMonth]);

  // Cashflow Metrics based on actual transactions & dynamic additional income
  const cashflowMetrics = useMemo(() => {
    const targetIncomeUnit =
      cashflowUnits.find((u) => u.id === payrollSettings.target_unit_id) ||
      cashflowUnits.find((u) => u.unit_type === "INCOME");
    const incomeUnitId = targetIncomeUnit ? targetIncomeUnit.id : payrollSettings.target_unit_id;
    const prevMonthSalaryNominal = targetIncomeUnit
      ? getPreviousMonthUnitNominal(targetIncomeUnit.id)
      : null;
    const baseSalaryForCurrentMonth = payrollSettings.next_month_allocation
      ? prevMonthSalaryNominal ?? (currentMonthData.salary_budget || payrollSettings.monthly_salary)
      : 0;

    let realizedExpenses = 0;
    let realizedIncome = 0;
    let outcomeCount = 0;
    let incomeCount = 0;
    const realizedIncomeByUnit = new Map<string, number>();
    const spentByUnit = new Map<string, number>();

    monthTransactions.forEach((t) => {
      const unit = cashflowUnits.find((u) => u.id === t.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") {
        realizedIncome += t.amount;
        incomeCount++;
        realizedIncomeByUnit.set(
          t.cashflow_unit_id,
          (realizedIncomeByUnit.get(t.cashflow_unit_id) || 0) + t.amount
        );
      } else {
        realizedExpenses += t.amount;
        outcomeCount++;
        spentByUnit.set(
          t.cashflow_unit_id,
          (spentByUnit.get(t.cashflow_unit_id) || 0) + t.amount
        );
      }
    });

    const budgetedIncomeByUnit = new Map<string, number>();
    let remainingPendingExpenses = 0;
    currentMonthData.items.forEach((item) => {
      const unit = cashflowUnits.find((u) => u.id === item.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") {
        budgetedIncomeByUnit.set(item.cashflow_unit_id, item.budget_amount);
      } else if (!item.is_realized) {
        const spent = spentByUnit.get(item.cashflow_unit_id) ?? item.realization_amount ?? 0;
        if (item.budget_amount > spent) {
          remainingPendingExpenses += item.budget_amount - spent;
        }
      }
    });

    const allIncomeUnitIds = new Set<string>([
      ...budgetedIncomeByUnit.keys(),
      ...realizedIncomeByUnit.keys(),
    ]);

    let additionalIncomeTotal = 0;
    allIncomeUnitIds.forEach((unitId) => {
      const isRolloverSalary = payrollSettings.next_month_allocation && unitId === incomeUnitId;
      if (isRolloverSalary) return;
      const budgeted = budgetedIncomeByUnit.get(unitId) || 0;
      const realized = realizedIncomeByUnit.get(unitId) || 0;
      additionalIncomeTotal += Math.max(budgeted, realized);
    });

    const targetIncome = payrollSettings.next_month_allocation
      ? baseSalaryForCurrentMonth + Math.max(currentMonthData.additional_budget, additionalIncomeTotal)
      : Math.max(currentMonthData.salary_budget + currentMonthData.additional_budget, additionalIncomeTotal);

    const sisaAnggaran = targetIncome - realizedExpenses;
    const netCashflow = realizedIncome - realizedExpenses;
    const operationalWalletSum = wallets
      .filter((w) => w.is_operational && w.is_active)
      .reduce((s, w) => s + w.balance, 0);
    const realTotalCash =
      operationalWalletSum > 0
        ? operationalWalletSum
        : currentMonthData.real_bca_balance + currentMonthData.real_jago_balance;

    return {
      totalIncome: targetIncome,
      realizedSum: realizedExpenses,
      realizedIncome,
      netCashflow,
      outcomeCount,
      incomeCount,
      sisaAnggaran,
      remainingPendingExpenses,
      realTotalCash,
    };
  }, [
    monthTransactions,
    currentMonthData,
    cashflowUnits,
    wallets,
    payrollSettings,
    getPreviousMonthUnitNominal,
  ]);

  // Chart Data dynamically sourced from master categories (expenses only)
  const chartData = useMemo(() => {
    const catMap = new Map(categories.map((c) => [c.code, c]));
    const categoryTotals: Record<string, number> = {};

    monthTransactions.forEach((tx) => {
      const unit = cashflowUnits.find((u) => u.id === tx.cashflow_unit_id);
      if (unit?.unit_type === "INCOME") return;
      if (unit?.category) {
        categoryTotals[unit.category] = (categoryTotals[unit.category] || 0) + tx.amount;
      }
    });

    return Object.entries(categoryTotals)
      .filter(([, val]) => val > 0)
      .map(([code, val]) => {
        const cat = catMap.get(code);
        return {
          name: cat?.name || code,
          value: val,
          color: cat?.color || "#2196F3",
        };
      });
  }, [monthTransactions, cashflowUnits, categories]);

  const openTxModal = (preselectedUnitId?: string, defaultType: "EXPENSE" | "INCOME" = "EXPENSE") => {
    setEditingTx(null);
    setTxModalPreselectedUnitId(preselectedUnitId);
    setTxModalDefaultType(defaultType);
    setIsTxModalOpen(true);
  };

  const handleEditTransaction = (tx: CashflowTransaction) => {
    setEditingTx(tx);
    setTxModalPreselectedUnitId(undefined);
    setIsTxModalOpen(true);
  };

  const handleSaveTransaction = (
    data: {
      period_id: string;
      cashflow_unit_id: string;
      amount: number;
      date: string;
      notes?: string;
      tag?: string;
      wallet_id?: string;
    },
    options?: { markSettled?: boolean },
    editingTxId?: string
  ) => {
    if (editingTxId) {
      updateTransaction(editingTxId, data, options);
      setToastMessage(
        options?.markSettled
          ? "Transaksi diperbarui & pos ditandai selesai!"
          : "Transaksi berhasil diperbarui!"
      );
    } else {
      addTransaction(data, options);
      setToastMessage(
        options?.markSettled
          ? "Transaksi dicatat & pos ditandai selesai!"
          : "Transaksi berhasil dicatat!"
      );
    }
    setEditingTx(null);
    setIsTxModalOpen(false);
    setIsSuccessToast(true);
    setTimeout(() => setIsSuccessToast(false), 2500);
  };

  const handleSaveBankBalance = (bca: number, jago: number) => {
    updateBankBalance(bca, jago);
    setIsBankModalOpen(false);
    setToastMessage("Saldo bank berhasil disimpan!");
    setIsSuccessToast(true);
    setTimeout(() => setIsSuccessToast(false), 2500);
  };

  return (
    <div className="min-h-screen bg-[#FAF8FF] pb-28 text-[#131B2E]">
      {/* Top Mobile Bar with Inline MonthPicker */}
      <MobileTopBar
        onLogout={handleLogout}
        selectedMonth={selectedMonth}
        setSelectedMonth={setSelectedMonth}
      />

      <div className="max-w-md mx-auto px-4 pt-4 space-y-4">
        {/* Tab Contents */}
        {activeTab === "home" && (
          <HomeMobileTab
            wallets={wallets}
            isBalanceHidden={isBalanceHidden}
            toggleHideBalance={toggleHideBalance}
            maskNominal={maskNominal}
            onOpenBankModal={() => setIsBankModalOpen(true)}
            cashflowMetrics={cashflowMetrics}
            budgetItems={budgetItems}
            cashflowUnits={cashflowUnits}
            onToggleItemRealized={toggleItemRealized}
          />
        )}

        {activeTab === "transactions" && (
          <TransactionsTab
            budgetItems={budgetItems}
            cashflowUnits={cashflowUnits}
            wallets={wallets}
            monthTransactions={monthTransactions}
            selectedMonth={selectedMonth}
            monthlyIncome={cashflowMetrics.totalIncome}
            onOpenTxModal={openTxModal}
            onEditTransaction={handleEditTransaction}
            onDeleteTransaction={deleteTransaction}
            onToggleItemRealized={toggleItemRealized}
          />
        )}

        {activeTab === "chart" && (
          <ChartTab
            chartData={chartData}
            monthTransactionsCount={monthTransactions.length}
            monthTransactions={monthTransactions}
            cashflowUnits={cashflowUnits}
            budgetItems={budgetItems}
            selfLoans={selfLoans}
            selectedMonth={selectedMonth}
            monthlyIncome={cashflowMetrics.totalIncome}
            realTotalCash={cashflowMetrics.realTotalCash}
          />
        )}

        {activeTab === "assets" && <AssetsMobileTab assets={assets} />}

        {activeTab === "loan" && (
          <SelfLoanMobileTab
            onShowToast={(msg) => {
              setToastMessage(msg);
              setIsSuccessToast(true);
              setTimeout(() => setIsSuccessToast(false), 3000);
            }}
          />
        )}

        {activeTab === "wishlist" && (
          <WishlistTab
            wishlists={wishlists}
            toggleWishlistBought={toggleWishlistBought}
            onCreateWishlist={createWishlist}
            onUpdateWishlist={updateWishlist}
            onDeleteWishlist={deleteWishlist}
          />
        )}
      </div>

      {/* Bottom Navigation Dock with Center (+) FAB */}
      <MobileNavTabs
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onQuickAdd={() => openTxModal()}
      />

      {/* Success Feedback Toast */}
      {isSuccessToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#3525CD] text-white px-4 py-2 rounded-full shadow-lg text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 stroke-[3]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modal: Catat & Edit Transaksi */}
      <RecordTransactionModal
        isOpen={isTxModalOpen}
        onClose={() => {
          setIsTxModalOpen(false);
          setEditingTx(null);
        }}
        budgetItems={budgetItems}
        cashflowUnits={cashflowUnits}
        transactions={transactions}
        wallets={wallets}
        preselectedUnitId={txModalPreselectedUnitId}
        defaultType={txModalDefaultType}
        selectedMonth={selectedMonth}
        editingTransaction={editingTx}
        onSaveTransaction={handleSaveTransaction}
      />

      {/* Modal: Update Saldo Bank & Wallets */}
      <BankBalanceModal
        isOpen={isBankModalOpen}
        onClose={() => setIsBankModalOpen(false)}
        selectedMonth={selectedMonth}
        currentBca={currentMonthData.real_bca_balance || 0}
        currentJago={currentMonthData.real_jago_balance || 0}
        onSaveBankBalance={handleSaveBankBalance}
        wallets={wallets}
        onUpdateWalletBalance={updateWalletBalance}
        onTransferWallets={transferBetweenWallets}
      />
    </div>
  );
}
