import React, { useState } from 'react';
import { CreditCard, Plus, RotateCcw, X } from 'lucide-react';
import { AccountRecord, TransactionRecord } from '../types/fintrack';
import {
  formatHryvnia,
  getAccountBalances,
  parseMoneyToCents,
} from '../utils/finance';

interface WalletsViewProps {
  accounts: AccountRecord[];
  transactions: TransactionRecord[];
  onAddAccount: (name: string, subtitle: string, balanceCents: number) => void;
  onResetDemo: () => void;
}

export function WalletsView({
  accounts,
  transactions,
  onAddAccount,
  onResetDemo,
}: WalletsViewProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [balance, setBalance] = useState('');

  const { byAccount, totalCents } = getAccountBalances(accounts, transactions);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const cents = parseMoneyToCents(balance || '0') ?? 0;
    onAddAccount(name.trim(), subtitle.trim() || 'Картка', cents);
    setName('');
    setSubtitle('');
    setBalance('');
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2937]">
            Гаманці та рахунки
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Загальний баланс: {formatHryvnia(totalCents)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetDemo}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E5E5E5] text-xs font-bold text-[#4B5563] flex items-center gap-1.5 hover:bg-[#F3F5F4] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Скинути демо-дані</span>
          </button>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold flex items-center gap-2 hover:bg-[#163B2F] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Додати рахунок</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {accounts.map((acc) => {
          const live = byAccount[acc.id] ?? acc.balanceCents;
          return (
            <div
              key={acc.id}
              className="bg-white rounded-2xl border border-[#E5E5E5] p-5 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E8F4EE] text-[#1D4D3E] flex items-center justify-center">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1F2937] truncate">
                    {acc.name}
                  </p>
                  <p className="text-xs text-[#6B7280] truncate">{acc.subtitle}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-[#F0F2F1]">
                <p className="text-[11px] text-[#6B7280]">Поточний баланс</p>
                <p className="text-xl font-extrabold font-mono-num text-[#1F2937] mt-0.5">
                  {formatHryvnia(live)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-[#1F2937]">
                Новий рахунок
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Закрити"
                className="w-8 h-8 rounded-full bg-[#F3F5F4] flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="acc-name"
                  className="block text-xs font-bold text-[#4B5563] mb-1"
                >
                  Назва банку або гаманця
                </label>
                <input
                  id="acc-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Наприклад: ПУМБ"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="acc-sub"
                  className="block text-xs font-bold text-[#4B5563] mb-1"
                >
                  Опис або останні 4 цифри
                </label>
                <input
                  id="acc-sub"
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Дебетова картка • 1234"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="acc-bal"
                  className="block text-xs font-bold text-[#4B5563] mb-1"
                >
                  Початковий баланс, ₴
                </label>
                <input
                  id="acc-bal"
                  type="text"
                  inputMode="decimal"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  placeholder="5000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-base font-bold font-mono-num"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold hover:bg-[#163B2F] cursor-pointer"
              >
                Додати рахунок
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
