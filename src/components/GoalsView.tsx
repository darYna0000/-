import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { SavingsGoal } from '../types/fintrack';
import { formatHryvnia, parseMoneyToCents } from '../utils/finance';

interface GoalsViewProps {
  goals: SavingsGoal[];
  onAddGoal: (name: string, emoji: string, targetCents: number) => void;
  onContribute: (id: string, amountCents: number) => void;
  onRemoveGoal: (id: string) => void;
}

const GOAL_EMOJIS = ['🎯', '🛡️', '💻', '🏔️', '🚗', '🏠', '🎓', '✈️'];

export function GoalsView({
  goals,
  onAddGoal,
  onContribute,
  onRemoveGoal,
}: GoalsViewProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🎯');
  const [target, setTarget] = useState('');
  const [formError, setFormError] = useState('');

  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [contribAmount, setContribAmount] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cents = parseMoneyToCents(target);
    if (!name.trim()) {
      setFormError('Введіть назву цілі.');
      return;
    }
    if (!cents || cents <= 0) {
      setFormError('Введіть цільову суму більше нуля.');
      return;
    }
    onAddGoal(name.trim(), emoji, cents);
    setName('');
    setTarget('');
    setFormError('');
    setCreateOpen(false);
  };

  const handleContribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const cents = parseMoneyToCents(contribAmount);
    if (!cents || cents <= 0) return;
    onContribute(contribGoal.id, cents);
    setContribAmount('');
    setContribGoal(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2937]">
            Фінансові цілі
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Накопичення на важливі покупки та резерв
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold flex items-center gap-2 hover:bg-[#163B2F] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Нова ціль</span>
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E5E5] p-10 text-center">
          <p className="text-sm font-bold text-[#1F2937]">Цілей ще немає</p>
          <p className="text-xs text-[#6B7280] mt-1">
            Створіть першу фінансову ціль, щоб відстежувати прогрес.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {goals.map((g) => {
            const pct =
              g.targetCents > 0
                ? Math.min(100, Math.round((g.savedCents / g.targetCents) * 100))
                : 0;
            const remaining = Math.max(0, g.targetCents - g.savedCents);
            return (
              <div
                key={g.id}
                className="bg-white rounded-2xl border border-[#E5E5E5] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-11 h-11 rounded-xl bg-[#E8F4EE] flex items-center justify-center text-xl shrink-0">
                        {g.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1F2937] truncate">
                          {g.name}
                        </p>
                        <p className="text-xs text-[#6B7280]">
                          {pct >= 100
                            ? 'Ціль досягнуто'
                            : `Залишилось ${formatHryvnia(remaining, false)}`}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveGoal(g.id)}
                      aria-label={`Видалити ціль ${g.name}`}
                      className="w-8 h-8 rounded-lg text-[#9CA3AF] hover:text-[#E11D48] hover:bg-[#FFF0F2] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="h-2.5 rounded-full bg-[#F3F5F4] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1D4D3E] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="font-bold text-[#1D4D3E]">
                      {formatHryvnia(g.savedCents, false)} ({pct}%)
                    </span>
                    <span className="text-[#6B7280]">
                      {formatHryvnia(g.targetCents, false)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={pct >= 100}
                  onClick={() => {
                    setContribGoal(g);
                    setContribAmount('');
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#E8F4EE] text-[#1D4D3E] text-xs font-bold hover:bg-[#D4EED8] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Поповнити ціль
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Goal Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-[#1F2937]">
                Нова фінансова ціль
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Закрити"
                className="w-8 h-8 rounded-full bg-[#F3F5F4] flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {GOAL_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEmoji(em)}
                    className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center cursor-pointer ${
                      emoji === em
                        ? 'bg-[#1D4D3E] text-white'
                        : 'bg-[#F3F5F4] hover:bg-[#E5E5E5]'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="goal-name"
                  className="block text-xs font-bold text-[#4B5563] mb-1"
                >
                  Назва цілі
                </label>
                <input
                  id="goal-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Наприклад: Новий телефон"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="goal-target"
                  className="block text-xs font-bold text-[#4B5563] mb-1"
                >
                  Цільова сума, ₴
                </label>
                <input
                  id="goal-target"
                  type="text"
                  inputMode="decimal"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="25000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-base font-bold font-mono-num"
                />
              </div>

              {formError && (
                <p className="text-xs font-semibold text-[#E11D48]">{formError}</p>
              )}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold hover:bg-[#163B2F] cursor-pointer"
              >
                Створити ціль
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Contribute Modal */}
      {contribGoal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-[#1F2937]">
                Поповнити «{contribGoal.name}»
              </h3>
              <button
                type="button"
                onClick={() => setContribGoal(null)}
                aria-label="Закрити"
                className="w-8 h-8 rounded-full bg-[#F3F5F4] flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleContribute} className="space-y-4">
              <div>
                <label
                  htmlFor="contrib-amount"
                  className="block text-xs font-bold text-[#4B5563] mb-1"
                >
                  Сума поповнення, ₴
                </label>
                <input
                  id="contrib-amount"
                  type="text"
                  inputMode="decimal"
                  value={contribAmount}
                  onChange={(e) => setContribAmount(e.target.value)}
                  placeholder="1000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-base font-bold font-mono-num"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold hover:bg-[#163B2F] cursor-pointer"
              >
                Додати суму
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
