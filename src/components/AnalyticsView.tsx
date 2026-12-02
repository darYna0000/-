import { useMemo, useState } from 'react';
import { AlertTriangle, BrainCircuit, TrendingUp } from 'lucide-react';
import { TransactionRecord } from '../types/fintrack';
import {
  forecastMonthlySpending,
  formatHryvnia,
  getExpenseTotalsByCategory,
  predictCategoryML,
} from '../utils/finance';
import { getCategoryVisual } from '../utils/categoryMeta';

interface AnalyticsViewProps {
  transactions: TransactionRecord[];
}

export function AnalyticsView({ transactions }: AnalyticsViewProps) {
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [mlTestInput, setMlTestInput] = useState('АТБ Молоко та сир');

  const periodData = useMemo(() => {
    const now = new Date();
    let start: Date;
    let labels: string[];
    let buckets: number[];

    if (period === 'week') {
      const dayOfWeek = (now.getDay() + 6) % 7; // Mon=0
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
      labels = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
      buckets = Array(7).fill(0);
    } else if (period === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      labels = ['1–5', '6–10', '11–15', '16–20', '21–25', '26–31'];
      buckets = Array(6).fill(0);
    } else {
      start = new Date(now.getFullYear(), 0, 1);
      labels = [
        'Січ',
        'Лют',
        'Бер',
        'Кві',
        'Тра',
        'Чер',
        'Лип',
        'Сер',
        'Вер',
        'Жов',
        'Лис',
        'Гру',
      ];
      buckets = Array(12).fill(0);
    }

    const expenses = transactions.filter(
      (t) => t.type === 'expense' && new Date(t.date) >= start
    );

    for (const tx of expenses) {
      const d = new Date(tx.date);
      if (period === 'week') {
        const idx = Math.floor(
          (d.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (idx >= 0 && idx < 7) buckets[idx] += tx.amountCents;
      } else if (period === 'month') {
        const idx = Math.min(5, Math.floor((d.getDate() - 1) / 5));
        buckets[idx] += tx.amountCents;
      } else {
        buckets[d.getMonth()] += tx.amountCents;
      }
    }

    const totalCents = expenses.reduce((s, t) => s + t.amountCents, 0);
    const byCategory = Object.entries(getExpenseTotalsByCategory(expenses)).sort(
      (a, b) => b[1] - a[1]
    );
    const maxBucket = Math.max(1, ...buckets);

    return { labels, buckets, maxBucket, totalCents, byCategory };
  }, [transactions, period]);

  const mlForecast = useMemo(
    () => forecastMonthlySpending(transactions),
    [transactions]
  );

  const mlPrediction = useMemo(
    () => predictCategoryML(mlTestInput, transactions),
    [mlTestInput, transactions]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2937]">Аналітика</h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Динаміка витрат, категорії та ML-прогноз
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E5E5] rounded-xl">
          {(
            [
              { id: 'week', label: 'Тиждень' },
              { id: 'month', label: 'Місяць' },
              { id: 'year', label: 'Рік' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                period === tab.id
                  ? 'bg-[#1D4D3E] text-white'
                  : 'text-[#6B7280] hover:text-[#1F2937]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Spending Bar Chart */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-[#E5E5E5] p-6">
          <div className="flex items-baseline justify-between mb-6">
            <div>
              <p className="text-xs text-[#6B7280]">Усього витрачено</p>
              <p className="text-2xl font-extrabold text-[#1F2937] font-mono-num mt-1">
                {formatHryvnia(periodData.totalCents)}
              </p>
            </div>
            <span className="text-xs font-medium text-[#6B7280]">
              {period === 'week'
                ? 'Поточний тиждень'
                : period === 'month'
                ? 'Поточний місяць'
                : 'Поточний рік'}
            </span>
          </div>

          <div className="h-52 flex items-end gap-2 sm:gap-3 pt-4 border-b border-[#F0F2F1]">
            {periodData.buckets.map((val, idx) => {
              const heightPct =
                val === 0
                  ? 4
                  : Math.max(10, Math.round((val / periodData.maxBucket) * 100));
              return (
                <div
                  key={periodData.labels[idx]}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end group"
                >
                  <span className="text-[10px] font-mono-num text-[#6B7280] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    {val > 0 ? formatHryvnia(val, false) : ''}
                  </span>
                  <div
                    className={`w-full max-w-[40px] rounded-t-lg transition-all ${
                      val > 0 ? 'bg-[#1D4D3E]' : 'bg-[#D4EED8]'
                    }`}
                    style={{ height: `${heightPct}%` }}
                    title={`${periodData.labels[idx]}: ${formatHryvnia(val)}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex gap-2 sm:gap-3 pt-2">
            {periodData.labels.map((label) => (
              <div
                key={label}
                className="flex-1 text-center text-[11px] font-medium text-[#6B7280]"
              >
                {label}
              </div>
            ))}
          </div>
        </section>

        {/* Category breakdown */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E5E5E5] p-6">
          <h2 className="text-base font-bold text-[#1F2937] mb-4">
            Витрати за категоріями
          </h2>

          {periodData.byCategory.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6B7280]">
              Немає витрат за цей період.
            </p>
          ) : (
            <div className="space-y-4">
              {periodData.byCategory.map(([cat, cents]) => {
                const pct =
                  periodData.totalCents > 0
                    ? Math.round((cents / periodData.totalCents) * 100)
                    : 0;
                const visual = getCategoryVisual(cat);
                return (
                  <div key={cat} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-[#1F2937] flex items-center gap-2">
                        <span>{visual.emoji}</span>
                        <span>{cat}</span>
                      </span>
                      <span className="font-bold font-mono-num text-[#1F2937]">
                        {formatHryvnia(cents, false)}{' '}
                        <span className="text-xs font-medium text-[#6B7280]">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F3F5F4] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: visual.barColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* ML Insights Section */}
      <section className="bg-white rounded-2xl border border-[#E5E5E5] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#E8F4EE] text-[#1D4D3E] flex items-center justify-center">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1F2937]">
              ML-аналітика та прогнози
            </h2>
            <p className="text-xs text-[#6B7280]">
              Лінійна регресія витрат, детектор аномалій (Z-score) та авто-класифікатор
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#F3F5F4] p-4 space-y-1">
            <p className="text-xs font-semibold text-[#6B7280] flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#1D4D3E]" />
              Прогноз до кінця місяця
            </p>
            <p className="text-xl font-extrabold font-mono-num text-[#1F2937]">
              {formatHryvnia(mlForecast.projectedMonthCents, false)}
            </p>
            <p className="text-xs text-[#6B7280]">
              Темп: {formatHryvnia(mlForecast.dailyPaceCents, false)} / день
            </p>
          </div>

          <div className="rounded-xl bg-[#F3F5F4] p-4 space-y-1">
            <p className="text-xs font-semibold text-[#6B7280] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" />
              Аномальні витрати (Z-score &gt; 1.65)
            </p>
            {mlForecast.anomalies.length === 0 ? (
              <p className="text-sm font-bold text-[#059669] pt-1">
                Аномалій не виявлено
              </p>
            ) : (
              <div className="pt-1 space-y-1">
                {mlForecast.anomalies.slice(0, 2).map((a) => (
                  <p key={a.id} className="text-xs font-bold text-[#E11D48]">
                    {a.title} — {formatHryvnia(a.amountCents, false)} ({a.category})
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#F3F5F4] p-4 space-y-2">
            <label
              htmlFor="ml-cat-test"
              className="block text-xs font-semibold text-[#6B7280]"
            >
              Тест ML-класифікатора товару
            </label>
            <input
              id="ml-cat-test"
              type="text"
              value={mlTestInput}
              onChange={(e) => setMlTestInput(e.target.value)}
              placeholder="Наприклад: Кава або Uklon"
              className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#E5E5E5] text-xs focus:outline-none focus:border-[#1D4D3E]"
            />
            <p className="text-xs font-bold text-[#1D4D3E]">
              Категорія: {mlPrediction.category} ({Math.round(mlPrediction.confidence * 100)}%)
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
