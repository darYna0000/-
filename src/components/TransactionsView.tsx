import { useState, useMemo } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TransactionRecord,
  TransactionType,
} from '../types/fintrack';
import {
  formatHryvnia,
  formatTime,
  formatTransactionDate,
} from '../utils/finance';
import { getCategoryVisual } from '../utils/categoryMeta';

interface TransactionsViewProps {
  transactions: TransactionRecord[];
  onAdd: (type: TransactionType) => void;
  onDelete: (id: string) => void;
}

export function TransactionsView({
  transactions,
  onAdd,
  onDelete,
}: TransactionsViewProps) {
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('Усі');
  const [query, setQuery] = useState('');

  const allCategories = useMemo(
    () => Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])),
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (filterCategory !== 'Усі' && t.category !== filterCategory) return false;
      if (q) {
        const hay = `${t.title} ${t.category} ${t.comment ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, filterType, filterCategory, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2937]">Операції</h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Повна історія доходів та витрат ({filtered.length})
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAdd('expense')}
          className="px-4 py-2.5 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold flex items-center gap-2 hover:bg-[#163B2F] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Додати операцію</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E5E5E5] p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук за назвою або коментарем..."
            aria-label="Пошук операцій"
            className="w-full pl-10 pr-3.5 py-2 rounded-xl bg-[#F3F5F4] text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4D3E]/20"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F3F5F4] rounded-xl shrink-0">
          {(
            [
              { id: 'all', label: 'Усі' },
              { id: 'expense', label: 'Витрати' },
              { id: 'income', label: 'Доходи' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                filterType === tab.id
                  ? 'bg-white text-[#1D4D3E] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#1F2937]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          aria-label="Фільтр за категорією"
          className="px-3 py-2 rounded-xl bg-[#F3F5F4] text-xs font-bold text-[#1F2937] focus:outline-none"
        >
          <option value="Усі">Усі категорії</option>
          {allCategories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Transactions List */}
      <div className="bg-white rounded-2xl border border-[#E5E5E5] divide-y divide-[#F0F2F2]">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#6B7280]">
            За обраними фільтрами операцій не знайдено.
          </div>
        ) : (
          filtered.map((tx) => {
            const visual = getCategoryVisual(tx.category, tx.type === 'income');
            return (
              <div
                key={tx.id}
                className="px-5 py-3.5 flex items-center gap-3.5 hover:bg-[#FAFAFA] transition-colors"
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
                    {tx.category} · {formatTransactionDate(tx.date)}, {formatTime(tx.date)}
                    {tx.accountName ? ` · ${tx.accountName}` : ''}
                  </p>
                  {tx.comment && (
                    <p className="text-xs text-[#9CA3AF] truncate mt-0.5">
                      {tx.comment}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-sm font-extrabold font-mono-num ${
                      tx.type === 'income' ? 'text-[#059669]' : 'text-[#1F2937]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '−'}
                    {formatHryvnia(tx.amountCents)}
                  </span>

                  <button
                    type="button"
                    onClick={() => onDelete(tx.id)}
                    aria-label={`Видалити операцію ${tx.title}`}
                    className="w-8 h-8 rounded-lg text-[#9CA3AF] hover:text-[#E11D48] hover:bg-[#FFF0F2] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
