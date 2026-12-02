import {
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  PieChart,
  Plus,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  AccountRecord,
  AppTab,
  CategoryBudget,
  TransactionRecord,
  TransactionType,
} from '../types/fintrack';
import {
  formatHryvnia,
  formatMoneyCents,
  formatTransactionDate,
  getAccountBalances,
  getMonthTransactions,
} from '../utils/finance';
import { getCategoryVisual } from '../utils/categoryMeta';

interface HomeViewProps {
  userName: string;
  accounts: AccountRecord[];
  transactions: TransactionRecord[];
  budgets: CategoryBudget[];
  onNavigate: (tab: AppTab) => void;
  onOpenAddModal: (type: TransactionType) => void;
}

export function HomeView({
  userName,
  accounts,
  transactions,
  budgets,
  onNavigate,
  onOpenAddModal,
}: HomeViewProps) {
  const { byAccount, totalCents } = getAccountBalances(accounts, transactions);
  const monthTx = getMonthTransactions(transactions);
  const monthlyIncomeCents = monthTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amountCents, 0);
  const monthlyExpenseCents = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amountCents, 0);

  const recentTransactions = transactions.slice(0, 5);
  const totalBudgetLimit = budgets.reduce((s, b) => s + b.limitCents, 0);

  return (
    <div className="space-y-6">
      {/* Greeting header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6B7280]">Вітаємо у FinTrack</p>
          <h1 className="text-2xl font-extrabold text-[#1F2937] tracking-tight">
            Привіт, {userName}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="px-4 py-2.5 rounded-xl bg-white border border-[#E5E5E5] text-sm font-bold text-[#1D4D3E] flex items-center gap-2 hover:bg-[#E8F4EE] transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Запитати ШІ-Помічника</span>
        </button>
      </div>

      {/* Main 12-col desktop grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Balance Card + Quick Actions + Accounts */}
        <div className="lg:col-span-7 space-y-6">
          {/* FinTrack Forest Green Balance Card */}
          <section
            aria-label="Загальний баланс"
            className="rounded-3xl bg-[#185442] text-white p-6 shadow-sm"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#B8D9C9]">
                  Загальний баланс
                </p>
                <p className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight font-mono-num">
                  {formatMoneyCents(totalCents, { showDecimals: true })}{' '}
                  <span className="text-lg font-bold text-[#9BE7CB]">грн</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('wallets')}
                className="px-3 py-1.5 rounded-lg bg-[#286D58] text-xs font-semibold text-[#D4EED8] hover:bg-[#2F7D65] transition-colors cursor-pointer whitespace-nowrap"
              >
                Рахунки ({accounts.length})
              </button>
            </div>

            <div className="my-5 h-px bg-white/15" />

            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#286D58] flex items-center justify-center shrink-0">
                  <ArrowDownLeft className="w-4 h-4 text-[#6FE0B5]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-[#B8D9C9]">Дохід (місяць)</p>
                  <p className="text-sm sm:text-base font-bold font-mono-num truncate">
                    +{formatMoneyCents(monthlyIncomeCents, { showDecimals: false })} грн
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#53675F] flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4 text-[#FFA5A5]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-[#B8D9C9]">Витрати (місяць)</p>
                  <p className="text-sm sm:text-base font-bold font-mono-num truncate">
                    −{formatMoneyCents(monthlyExpenseCents, { showDecimals: false })} грн
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 5 Quick Actions matching Flutter HomeScreen */}
          <section aria-label="Швидкі дії">
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onOpenAddModal('income')}
                className="bg-white rounded-2xl p-2.5 sm:p-3.5 border border-[#E5E5E5] flex flex-col items-center gap-2 hover:border-[#1D4D3E]/40 transition-colors cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#E8F4EE] text-[#059669] flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-[#1F2937] text-center leading-tight">
                  Дохід
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAddModal('expense')}
                className="bg-white rounded-2xl p-2.5 sm:p-3.5 border border-[#E5E5E5] flex flex-col items-center gap-2 hover:border-[#1D4D3E]/40 transition-colors cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#FFF0F2] text-[#E11D48] flex items-center justify-center">
                  <TrendingDown className="w-5 h-5" />
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-[#1F2937] text-center leading-tight">
                  Витрати
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('budget')}
                className="bg-white rounded-2xl p-2.5 sm:p-3.5 border border-[#E5E5E5] flex flex-col items-center gap-2 hover:border-[#1D4D3E]/40 transition-colors cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#E8F4EE] text-[#1D4D3E] flex items-center justify-center">
                  <PieChart className="w-5 h-5" />
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-[#1F2937] text-center leading-tight">
                  Бюджет
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('goals')}
                className="bg-white rounded-2xl p-2.5 sm:p-3.5 border border-[#E5E5E5] flex flex-col items-center gap-2 hover:border-[#1D4D3E]/40 transition-colors cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#EDF4FF] text-[#2563EB] flex items-center justify-center">
                  <Target className="w-5 h-5" />
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-[#1F2937] text-center leading-tight">
                  Фінансові цілі
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('receipt')}
                className="bg-white rounded-2xl p-2.5 sm:p-3.5 border border-[#E5E5E5] flex flex-col items-center gap-2 hover:border-[#1D4D3E]/40 transition-colors cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#FFF8E3] text-[#D97706] flex items-center justify-center">
                  <Camera className="w-5 h-5" />
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-[#1F2937] text-center leading-tight">
                  Сканувати чек
                </span>
              </button>
            </div>
          </section>

          {/* Accounts & Cards */}
          <section aria-label="Рахунки та картки" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1F2937]">
                Рахунки та картки
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('wallets')}
                className="text-xs font-bold text-[#1D4D3E] hover:underline cursor-pointer"
              >
                Усі ({accounts.length})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {accounts.map((acc) => {
                const liveCents = byAccount[acc.id] ?? acc.balanceCents;
                return (
                  <div
                    key={acc.id}
                    className="bg-white rounded-2xl p-4 border border-[#E5E5E5]"
                  >
                    <p className="text-sm font-bold text-[#1F2937] truncate">
                      {acc.name}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                      {acc.subtitle}
                    </p>
                    <p className="text-base font-extrabold text-[#1F2937] mt-3 font-mono-num">
                      {formatHryvnia(liveCents)}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right column: Recent Transactions + Budget Snapshot */}
        <div className="lg:col-span-5 space-y-6">
          <section
            aria-label="Останні транзакції"
            className="bg-white rounded-2xl border border-[#E5E5E5] p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#1F2937]">
                Останні транзакції
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="text-xs font-bold text-[#1D4D3E] hover:underline cursor-pointer"
              >
                Більше
              </button>
            </div>

            {recentTransactions.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6B7280]">
                Транзакцій ще немає
              </p>
            ) : (
              <div className="divide-y divide-[#F0F2F2]">
                {recentTransactions.map((tx) => {
                  const visual = getCategoryVisual(
                    tx.category,
                    tx.type === 'income'
                  );
                  return (
                    <div
                      key={tx.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center gap-3"
                    >
                      <div
                        className={`w-10 h-10 rounded-xl ${visual.bgClass} flex items-center justify-center text-base shrink-0`}
                      >
                        {visual.emoji}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#1F2937] truncate">
                          {tx.title}
                        </p>
                        <p className="text-xs text-[#6B7280] truncate">
                          {tx.category} · {formatTransactionDate(tx.date)}
                        </p>
                      </div>
                      <p
                        className={`text-sm font-extrabold font-mono-num whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'text-[#059669]'
                            : 'text-[#1F2937]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '−'}
                        {formatHryvnia(tx.amountCents)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Quick Budget & Assistant Card */}
          <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1F2937]">
                Місячний бюджет
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('budget')}
                className="text-xs font-bold text-[#1D4D3E] hover:underline cursor-pointer"
              >
                Налаштувати
              </button>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-xs text-[#6B7280]">
                Витрачено з ліміту
              </span>
              <span className="text-sm font-bold font-mono-num text-[#1F2937]">
                {formatHryvnia(monthlyExpenseCents, false)} /{' '}
                {formatHryvnia(totalBudgetLimit, false)}
              </span>
            </div>

            <div className="h-2.5 rounded-full bg-[#F3F5F4] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  totalBudgetLimit > 0 && monthlyExpenseCents > totalBudgetLimit
                    ? 'bg-[#E11D48]'
                    : 'bg-[#1D4D3E]'
                }`}
                style={{
                  width: `${
                    totalBudgetLimit > 0
                      ? Math.min(
                          100,
                          Math.round((monthlyExpenseCents / totalBudgetLimit) * 100)
                        )
                      : 0
                  }%`,
                }}
              />
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('receipt')}
                className="flex-1 min-w-[140px] py-2.5 px-3 rounded-xl bg-[#FFF8E3] text-[#92400E] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#FEF0C7] transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Зчитати чек</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAddModal('expense')}
                className="flex-1 min-w-[140px] py-2.5 px-3 rounded-xl bg-[#E8F4EE] text-[#1D4D3E] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#D4EED8] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Додати витрату</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
