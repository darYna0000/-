import React, { useState } from 'react';
import { Loader2, Send, Sparkles } from 'lucide-react';
import {
  AccountRecord,
  AssistantAction,
  AssistantMessage,
  CategoryBudget,
  EXPENSE_CATEGORIES,
  TransactionRecord,
} from '../types/fintrack';
import {
  formatHryvnia,
  getAccountBalances,
  getExpenseTotalsByCategory,
  getMonthTransactions,
} from '../utils/finance';

interface AssistantViewProps {
  accounts: AccountRecord[];
  transactions: TransactionRecord[];
  budgets: CategoryBudget[];
  onReplaceBudgets: (next: CategoryBudget[]) => void;
  onDeductBudget: (category: string, amountCents: number) => void;
  onAddExpense: (tx: Omit<TransactionRecord, 'id'>) => void;
}

const SUGGESTIONS = [
  'Розпиши мені бюджет на 20 000 грн по категоріях',
  'Спиши 500 грн з категорії Продукти',
  'Яка категорія витрат найбільша?',
  'Покажи підсумок місяця',
];

export function AssistantView({
  accounts,
  transactions,
  budgets,
  onReplaceBudgets,
  onDeductBudget,
  onAddExpense,
}: AssistantViewProps) {
  const monthTx = getMonthTransactions(transactions);
  const expenseTotals = getExpenseTotalsByCategory(monthTx);
  const { totalCents } = getAccountBalances(accounts, transactions);

  const buildWelcomeMessage = (): string => {
    const spent = monthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amountCents, 0);
    if (spent === 0) {
      return 'Привіт! Я FinAI Помічник. Запитай про витрати або попроси розписати бюджет по категоріях.';
    }
    const sorted = Object.entries(expenseTotals).sort((a, b) => b[1] - a[1]);
    const top = sorted[0];
    const pct = Math.round((top[1] / spent) * 100);
    return `Привіт! За цей місяць витрачено ${formatHryvnia(spent, false)}. Найбільша категорія — «${top[0]}» (${formatHryvnia(top[1], false)}, ${pct}%). Можу розписати бюджет по категоріях або списати суму з ліміту.`;
  };

  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      text: buildWelcomeMessage(),
      isUser: false,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [backendMode, setBackendMode] = useState<'cloud' | 'local-ollama'>('cloud');

  const applyAction = (action?: AssistantAction): string | undefined => {
    if (!action || action.type === 'none') return undefined;

    if (action.type === 'distribute_budget' && Array.isArray(action.budgets)) {
      const valid = action.budgets
        .filter(
          (b) =>
            EXPENSE_CATEGORIES.includes(
              b.category as (typeof EXPENSE_CATEGORIES)[number]
            ) && b.amount > 0
        )
        .map((b) => ({
          category: b.category,
          limitCents: Math.round(b.amount * 100),
        }));
      if (valid.length > 0) {
        onReplaceBudgets(valid);
        const total = valid.reduce((s, v) => s + v.limitCents, 0);
        return `Оновлено бюджет (${valid.length} категорій на суму ${formatHryvnia(total, false)})`;
      }
    }

    if (
      action.type === 'deduct_budget' &&
      action.category &&
      typeof action.amount === 'number' &&
      action.amount > 0
    ) {
      const cents = Math.round(action.amount * 100);
      onDeductBudget(action.category, cents);
      return `Списано ${formatHryvnia(cents, false)} з бюджету «${action.category}»`;
    }

    if (
      action.type === 'add_expense' &&
      typeof action.amount === 'number' &&
      action.amount > 0
    ) {
      const cents = Math.round(action.amount * 100);
      const cat =
        action.category &&
        EXPENSE_CATEGORIES.includes(
          action.category as (typeof EXPENSE_CATEGORIES)[number]
        )
          ? action.category
          : 'Інше';
      onAddExpense({
        title: action.title || cat,
        category: cat,
        amountCents: cents,
        type: 'expense',
        date: new Date().toISOString(),
        accountId: accounts[0]?.id,
        accountName: accounts[0]?.name,
      });
      return `Додано витрату ${formatHryvnia(cents, false)} у «${cat}»`;
    }

    return undefined;
  };

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;

    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, text: query, isUser: true },
    ]);
    setLoading(true);

    const monthlyIncomeUah =
      monthTx
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amountCents, 0) / 100;
    const monthlyExpenseUah =
      monthTx
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amountCents, 0) / 100;

    const categoryTotalsUah: Record<string, number> = {};
    for (const [k, v] of Object.entries(expenseTotals)) {
      categoryTotalsUah[k] = Math.round((v / 100) * 100) / 100;
    }

    try {
      const endpoint =
        backendMode === 'local-ollama'
          ? 'http://localhost:8000/chat'
          : '/api/assistant';

      const body =
        backendMode === 'local-ollama'
          ? {
              message: query,
              transactions: monthTx.map((t) => ({
                title: t.title,
                category: t.category,
                amount: t.amountCents / 100,
                type: t.type,
              })),
              budgets: budgets.map((b) => ({
                category: b.category,
                limit: b.limitCents / 100,
              })),
            }
          : {
              message: query,
              context: {
                totalBalanceUah: Math.round((totalCents / 100) * 100) / 100,
                monthlyIncomeUah,
                monthlyExpenseUah,
                categoryTotalsUah,
                budgetsUah: budgets.map((b) => ({
                  category: b.category,
                  limit: b.limitCents / 100,
                })),
              },
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            text:
              err.error ||
              'Не вдалося отримати відповідь від сервера. Перевірте API-ключ або локальний Ollama сервер.',
            isUser: false,
          },
        ]);
        return;
      }

      const data = (await res.json()) as {
        reply?: string;
        action?: AssistantAction;
      };
      const summary = applyAction(data.action);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          text: data.reply || 'Готово.',
          isUser: false,
          actionSummary: summary,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          text:
            backendMode === 'local-ollama'
              ? 'Не вдалося з’єднатися з http://localhost:8000/chat. Переконайтеся, що uvicorn app:app та Ollama запущені на вашому ПК.'
              : 'Помилка мережі при зверненні до ШІ-помічника.',
          isUser: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#1D4D3E] text-white flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#1F2937]">
              FinAI Помічник
            </h1>
            <p className="text-xs text-[#059669] font-semibold">
              Аналізує твої реальні дані та керує бюджетом
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E5E5] rounded-xl">
          <button
            type="button"
            onClick={() => setBackendMode('cloud')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              backendMode === 'cloud'
                ? 'bg-[#1D4D3E] text-white'
                : 'text-[#6B7280] hover:text-[#1F2937]'
            }`}
          >
            Cloud API
          </button>
          <button
            type="button"
            onClick={() => setBackendMode('local-ollama')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              backendMode === 'local-ollama'
                ? 'bg-[#1D4D3E] text-white'
                : 'text-[#6B7280] hover:text-[#1F2937]'
            }`}
          >
            Локальна Ollama (8000)
          </button>
        </div>
      </div>

      {/* Chat Card */}
      <div className="bg-white rounded-2xl border border-[#E5E5E5] flex flex-col h-[540px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.isUser
                    ? 'bg-[#1D4D3E] text-white rounded-br-xs'
                    : 'bg-[#F3F5F4] text-[#1F2937] rounded-bl-xs'
                }`}
              >
                <p>{msg.text}</p>
                {msg.actionSummary && (
                  <p className="mt-2 pt-2 border-t border-[#D1D5DB] text-xs font-bold text-[#1D4D3E]">
                    Дія виконана: {msg.actionSummary}
                  </p>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-3 bg-[#F3F5F4] text-xs font-semibold text-[#6B7280] flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#1D4D3E]" />
                <span>FinAI формує відповідь...</span>
              </div>
            </div>
          )}
        </div>

        {/* Suggestions */}
        <div className="px-5 py-2.5 border-t border-[#F0F2F1] flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(s)}
              className="px-3 py-1.5 rounded-lg bg-[#E8F4EE] text-[#1D4D3E] text-xs font-semibold hover:bg-[#D4EED8] transition-colors cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-[#E5E5E5] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Запитати FinAI або попросити розподілити бюджет..."
            aria-label="Повідомлення для FinAI"
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#F3F5F4] text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4D3E]/25"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Надіслати"
            className="w-11 h-11 rounded-xl bg-[#1D4D3E] text-white flex items-center justify-center hover:bg-[#163B2F] disabled:opacity-45 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
