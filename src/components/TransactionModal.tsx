import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import {
  AccountRecord,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TransactionRecord,
  TransactionType,
} from '../types/fintrack';
import { parseMoneyToCents, predictCategoryML } from '../utils/finance';
import { getCategoryVisual } from '../utils/categoryMeta';

interface TransactionModalProps {
  open: boolean;
  initialType: TransactionType;
  accounts: AccountRecord[];
  history: TransactionRecord[];
  onClose: () => void;
  onSave: (tx: Omit<TransactionRecord, 'id'>) => void;
}

export function TransactionModal({
  open,
  initialType,
  accounts,
  history,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(
    initialType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
  );
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? '');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [mlSuggested, setMlSuggested] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setType(initialType);
      setAmount('');
      setTitle('');
      setCategory(
        initialType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
      );
      setAccountId(accounts[0]?.id ?? '');
      setComment('');
      setError('');
      setMlSuggested(null);
    }
  }, [open, initialType, accounts]);

  if (!open) return null;

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (type === 'expense' && val.trim().length >= 3) {
      const prediction = predictCategoryML(val, history);
      if (prediction.confidence >= 0.55) {
        setCategory(prediction.category);
        setMlSuggested(prediction.category);
      }
    } else {
      setMlSuggested(null);
    }
  };

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(
      nextType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
    );
    setMlSuggested(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cents = parseMoneyToCents(amount);
    if (!cents || cents <= 0) {
      setError('Введіть коректну суму більше нуля.');
      return;
    }
    const cleanTitle = title.trim() || category;
    const acc = accounts.find((a) => a.id === accountId);

    onSave({
      title: cleanTitle,
      category,
      amountCents: cents,
      type,
      date: new Date().toISOString(),
      accountId: acc?.id,
      accountName: acc?.name,
      comment: comment.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h2 id="tx-modal-title" className="text-lg font-extrabold text-[#1F2937]">
            Нова операція
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити вікно"
            className="w-9 h-9 rounded-full bg-[#F3F5F4] flex items-center justify-center text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F3F5F4] rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                type === 'expense'
                  ? 'bg-[#E11D48] text-white'
                  : 'text-[#6B7280] hover:text-[#1F2937]'
              }`}
            >
              Витрата
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                type === 'income'
                  ? 'bg-[#059669] text-white'
                  : 'text-[#6B7280] hover:text-[#1F2937]'
              }`}
            >
              Дохід
            </button>
          </div>

          <div>
            <label
              htmlFor="tx-amount"
              className="block text-xs font-bold text-[#4B5563] mb-1.5"
            >
              Сума, ₴
            </label>
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
              placeholder="0,00"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-lg font-extrabold font-mono-num focus:outline-none focus:border-[#1D4D3E]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="tx-title"
                className="block text-xs font-bold text-[#4B5563]"
              >
                Назва або магазин
              </label>
              {mlSuggested && (
                <span className="text-[11px] font-semibold text-[#1D4D3E]">
                  ML підказав: {mlSuggested}
                </span>
              )}
            </div>
            <input
              id="tx-title"
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder={type === 'income' ? 'Наприклад: Зарплата' : 'Наприклад: АТБ або Uklon'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm focus:outline-none focus:border-[#1D4D3E]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-category"
                className="block text-xs font-bold text-[#4B5563] mb-1.5"
              >
                Категорія
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm font-medium focus:outline-none focus:border-[#1D4D3E]"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {getCategoryVisual(cat, type === 'income').emoji} {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-account"
                className="block text-xs font-bold text-[#4B5563] mb-1.5"
              >
                Рахунок
              </label>
              <select
                id="tx-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm font-medium focus:outline-none focus:border-[#1D4D3E]"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-comment"
              className="block text-xs font-bold text-[#4B5563] mb-1.5"
            >
              Коментар (необов’язково)
            </label>
            <input
              id="tx-comment"
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Деталі операції"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm focus:outline-none focus:border-[#1D4D3E]"
            />
          </div>

          {error && <p className="text-xs font-semibold text-[#E11D48]">{error}</p>}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold hover:bg-[#163B2F] transition-colors cursor-pointer"
          >
            Зберегти операцію
          </button>
        </form>
      </div>
    </div>
  );
}
