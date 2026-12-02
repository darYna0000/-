import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  CategoryBudget,
  EXPENSE_CATEGORIES,
  TransactionRecord,
} from '../types/fintrack';
import {
  formatHryvnia,
  getExpenseTotalsByCategory,
  getMonthTransactions,
  parseMoneyToCents,
  UKRAINIAN_MONTHS_NOMINATIVE,
} from '../utils/finance';
import { getCategoryVisual } from '../utils/categoryMeta';

interface BudgetViewProps {
  budgets: CategoryBudget[];
  transactions: TransactionRecord[];
  onUpsert: (category: string, limitCents: number) => void;
  onRemove: (category: string) => void;
}

export function BudgetView({
  budgets,
  transactions,
  onUpsert,
  onRemove,
}: BudgetViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryBudget | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [limitInput, setLimitInput] = useState('');
  const [error, setError] = useState('');

  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysRemaining = Math.max(0, daysInMonth - now.getDate() + 1);
  const monthName = UKRAINIAN_MONTHS_NOMINATIVE[now.getMonth()];

  const monthTx = getMonthTransactions(transactions);
  const spentByCat = getExpenseTotalsByCategory(monthTx);

  const totalSpentCents = Object.values(spentByCat).reduce((s, v) => s + v, 0);
  const totalLimitCents = budgets.reduce((s, b) => s + b.limitCents, 0);

  const availableCategories = EXPENSE_CATEGORIES.filter(
    (c) => !budgets.some((b) => b.category === c)
  );

  const openCreate = () => {
    setEditing(null);
    setSelectedCategory(availableCategories[0] ?? EXPENSE_CATEGORIES[0]);
    setLimitInput('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (b: CategoryBudget) => {
    setEditing(b);
    setSelectedCategory(b.category);
    setLimitInput(String(Math.round(b.limitCents / 100)));
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cents = parseMoneyToCents(limitInput);
    if (!cents || cents <= 0) {
      setError('Введіть ліміт більше нуля.');
      return;
    }
    onUpsert(selectedCategory, cents);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2937]">Бюджет</h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            {monthName} · залишилось {daysRemaining} днів до кінця місяця
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          disabled={!editing && availableCategories.length === 0}
          className="px-4 py-2.5 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold flex items-center gap-2 hover:bg-[#163B2F] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Новий ліміт</span>
        </button>
      </div>

      {/* Total Budget Summary Card */}
      <section className="rounded-3xl bg-[#185442] text-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <p className="text-xs text-[#B8D9C9]">Загальні витрати за місяць</p>
            <p className="text-3xl font-extrabold font-mono-num mt-1">
              {formatHryvnia(totalSpentCents, false)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#B8D9C9]">Загальний ліміт</p>
            <p className="text-xl font-bold font-mono-num text-[#9BE7CB] mt-1">
              {formatHryvnia(totalLimitCents, false)}
            </p>
          </div>
        </div>

        <div className="mt-5 h-3 rounded-full bg-white/15 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              totalLimitCents > 0 && totalSpentCents > totalLimitCents
                ? 'bg-[#FDA4AF]'
                : 'bg-[#6FE0B5]'
            }`}
            style={{
              width: `${
                totalLimitCents > 0
                  ? Math.min(100, Math.round((totalSpentCents / totalLimitCents) * 100))
                  : 0
              }%`,
            }}
          />
        </div>
      </section>

      {/* Per-Category Budget Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#6B7280]">За категоріями</h2>
          <span className="text-xs text-[#6B7280]">{budgets.length} категорій</span>
        </div>

        {budgets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5E5E5] p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#1F2937]">
              Бюджетні ліміти ще не задані
            </p>
            <p className="text-xs text-[#6B7280]">
              Додайте ліміт вручну або попросіть ШІ-Помічника: «Розпиши мені бюджет на 20 000 грн по категоріях».
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {budgets.map((b) => {
              const spent = spentByCat[b.category] ?? 0;
              const pct =
                b.limitCents > 0 ? Math.round((spent / b.limitCents) * 100) : 0;
              const exceeded = spent > b.limitCents;
              const remaining = b.limitCents - spent;
              const visual = getCategoryVisual(b.category);

              return (
                <div
                  key={b.category}
                  className="bg-white rounded-2xl border border-[#E5E5E5] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-xl ${visual.bgClass} flex items-center justify-center text-base shrink-0`}
                      >
                        {visual.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1F2937] truncate">
                          {b.category}
                        </p>
                        <p
                          className={`text-xs font-semibold ${
                            exceeded ? 'text-[#E11D48]' : 'text-[#6B7280]'
                          }`}
                        >
                          {exceeded
                            ? `Перевищено на ${formatHryvnia(Math.abs(remaining), false)}`
                            : `Залишок: ${formatHryvnia(remaining, false)}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        aria-label={`Редагувати ліміт ${b.category}`}
                        className="w-8 h-8 rounded-lg text-[#6B7280] hover:bg-[#F3F5F4] flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(b.category)}
                        aria-label={`Видалити ліміт ${b.category}`}
                        className="w-8 h-8 rounded-lg text-[#9CA3AF] hover:text-[#E11D48] hover:bg-[#FFF0F2] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="h-2.5 rounded-full bg-[#F3F5F4] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        exceeded
                          ? 'bg-[#E11D48]'
                          : pct >= 80
                          ? 'bg-[#F59E0B]'
                          : 'bg-[#1D4D3E]'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="font-bold text-[#1F2937]">
                      {formatHryvnia(spent, false)} ({pct}%)
                    </span>
                    <span className="text-[#6B7280]">
                      Ліміт: {formatHryvnia(b.limitCents, false)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create / Edit Budget Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-[#1F2937]">
                {editing ? 'Змінити ліміт' : 'Новий ліміт'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Закрити"
                className="w-8 h-8 rounded-full bg-[#F3F5F4] flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label
                  htmlFor="budget-category"
                  className="block text-xs font-bold text-[#4B5563] mb-1.5"
                >
                  Категорія
                </label>
                <select
                  id="budget-category"
                  value={selectedCategory}
                  disabled={Boolean(editing)}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm font-medium disabled:opacity-70"
                >
                  {(editing ? [editing.category] : availableCategories).map((c) => (
                    <option key={c} value={c}>
                      {getCategoryVisual(c).emoji} {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="budget-limit"
                  className="block text-xs font-bold text-[#4B5563] mb-1.5"
                >
                  Місячний ліміт, ₴
                </label>
                <input
                  id="budget-limit"
                  type="text"
                  inputMode="decimal"
                  value={limitInput}
                  onChange={(e) => {
                    setLimitInput(e.target.value);
                    setError('');
                  }}
                  placeholder="5000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-base font-bold font-mono-num focus:outline-none focus:border-[#1D4D3E]"
                />
              </div>

              {error && <p className="text-xs font-semibold text-[#E11D48]">{error}</p>}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold hover:bg-[#163B2F] transition-colors cursor-pointer"
              >
                Зберегти ліміт
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
