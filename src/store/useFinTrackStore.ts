import { useState, useEffect, useCallback } from 'react';
import {
  AccountRecord,
  CategoryBudget,
  SavingsGoal,
  TransactionRecord,
} from '../types/fintrack';

const STORAGE_KEY = 'fintrack_web_state_v1';

interface FinTrackState {
  accounts: AccountRecord[];
  transactions: TransactionRecord[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  userName: string;
  userEmail: string;
}

function daysAgoIso(daysAgo: number, hour = 13, minute = 20): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function buildInitialState(): FinTrackState {
  return {
    userName: 'Вікторія',
    userEmail: 'victoria@fintrack.ua',
    accounts: [
      {
        id: 'acc-mono',
        name: 'Monobank',
        subtitle: 'Чорна картка • 4821',
        balanceCents: 1850000,
      },
      {
        id: 'acc-privat',
        name: 'ПриватБанк',
        subtitle: 'Універсальна • 9104',
        balanceCents: 640000,
      },
      {
        id: 'acc-cash',
        name: 'Готівка',
        subtitle: 'Гаманець',
        balanceCents: 215000,
      },
    ],
    transactions: [
      {
        id: 'tx-1',
        title: 'Зарплата за місяць',
        category: 'Зарплата',
        amountCents: 3200000,
        type: 'income',
        date: daysAgoIso(12, 10, 0),
        accountId: 'acc-mono',
        accountName: 'Monobank',
      },
      {
        id: 'tx-2',
        title: 'АТБ-Маркет',
        category: 'Продукти',
        amountCents: 64850,
        type: 'expense',
        date: daysAgoIso(0, 18, 15),
        accountId: 'acc-mono',
        accountName: 'Monobank',
        comment: 'Молоко, хліб, сир, яблука, курка',
      },
      {
        id: 'tx-3',
        title: 'Uklon поїздка',
        category: 'Транспорт',
        amountCents: 18500,
        type: 'expense',
        date: daysAgoIso(1, 9, 40),
        accountId: 'acc-mono',
        accountName: 'Monobank',
      },
      {
        id: 'tx-4',
        title: 'Кав’ярня Світ Кави',
        category: 'Ресторани та кафе',
        amountCents: 21500,
        type: 'expense',
        date: daysAgoIso(2, 14, 10),
        accountId: 'acc-privat',
        accountName: 'ПриватБанк',
        comment: 'Лате та круасан',
      },
      {
        id: 'tx-5',
        title: 'Сільпо',
        category: 'Продукти',
        amountCents: 112400,
        type: 'expense',
        date: daysAgoIso(4, 19, 5),
        accountId: 'acc-mono',
        accountName: 'Monobank',
      },
      {
        id: 'tx-6',
        title: 'Фріланс дизайн',
        category: 'Фріланс',
        amountCents: 850000,
        type: 'income',
        date: daysAgoIso(6, 16, 30),
        accountId: 'acc-privat',
        accountName: 'ПриватБанк',
      },
      {
        id: 'tx-7',
        title: 'Аптека Доброго Дня',
        category: 'Здоров’я',
        amountCents: 49000,
        type: 'expense',
        date: daysAgoIso(7, 11, 20),
        accountId: 'acc-cash',
        accountName: 'Готівка',
      },
      {
        id: 'tx-8',
        title: 'Rozetka навушники',
        category: 'Покупки',
        amountCents: 249900,
        type: 'expense',
        date: daysAgoIso(9, 15, 50),
        accountId: 'acc-mono',
        accountName: 'Monobank',
      },
    ],
    budgets: [
      { category: 'Продукти', limitCents: 650000 },
      { category: 'Транспорт', limitCents: 200000 },
      { category: 'Ресторани та кафе', limitCents: 250000 },
      { category: 'Покупки', limitCents: 350000 },
      { category: 'Здоров’я', limitCents: 150000 },
    ],
    goals: [
      {
        id: 'goal-1',
        name: 'Резервний фонд',
        emoji: '🛡️',
        targetCents: 10000000,
        savedCents: 4200000,
      },
      {
        id: 'goal-2',
        name: 'Новий ноутбук',
        emoji: '💻',
        targetCents: 5500000,
        savedCents: 2850000,
      },
      {
        id: 'goal-3',
        name: 'Відпустка в Карпатах',
        emoji: '🏔️',
        targetCents: 2500000,
        savedCents: 1400000,
      },
    ],
  };
}

function loadState(): FinTrackState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as FinTrackState;
    if (!parsed || !Array.isArray(parsed.transactions)) {
      return buildInitialState();
    }
    return parsed;
  } catch {
    return buildInitialState();
  }
}

export function useFinTrackStore() {
  const [state, setState] = useState<FinTrackState>(() => loadState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const addTransaction = useCallback(
    (tx: Omit<TransactionRecord, 'id'>) => {
      const record: TransactionRecord = {
        ...tx,
        id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setState((prev) => ({
        ...prev,
        transactions: [record, ...prev.transactions],
      }));
      return record;
    },
    []
  );

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  }, []);

  const upsertBudget = useCallback((category: string, limitCents: number) => {
    setState((prev) => {
      const exists = prev.budgets.some(
        (b) => b.category.toLowerCase() === category.toLowerCase()
      );
      const nextBudgets = exists
        ? prev.budgets.map((b) =>
            b.category.toLowerCase() === category.toLowerCase()
              ? { ...b, limitCents: Math.max(0, limitCents) }
              : b
          )
        : [...prev.budgets, { category, limitCents: Math.max(0, limitCents) }];
      nextBudgets.sort((a, b) => a.category.localeCompare(b.category, 'uk'));
      return { ...prev, budgets: nextBudgets };
    });
  }, []);

  const replaceBudgets = useCallback((next: CategoryBudget[]) => {
    setState((prev) => ({
      ...prev,
      budgets: next
        .filter((b) => b.limitCents > 0)
        .sort((a, b) => a.category.localeCompare(b.category, 'uk')),
    }));
  }, []);

  const deductFromBudget = useCallback((category: string, amountCents: number) => {
    setState((prev) => {
      const target = prev.budgets.find(
        (b) => b.category.toLowerCase() === category.toLowerCase()
      );
      if (!target) return prev;
      const updatedLimit = target.limitCents - amountCents;
      const nextBudgets =
        updatedLimit <= 0
          ? prev.budgets.filter((b) => b.category !== target.category)
          : prev.budgets.map((b) =>
              b.category === target.category
                ? { ...b, limitCents: updatedLimit }
                : b
            );
      return { ...prev, budgets: nextBudgets };
    });
  }, []);

  const removeBudget = useCallback((category: string) => {
    setState((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.category !== category),
    }));
  }, []);

  const addAccount = useCallback(
    (name: string, subtitle: string, balanceCents: number) => {
      const account: AccountRecord = {
        id: `acc-${Date.now()}`,
        name,
        subtitle,
        balanceCents,
      };
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, account],
      }));
    },
    []
  );

  const addGoal = useCallback(
    (name: string, emoji: string, targetCents: number) => {
      const goal: SavingsGoal = {
        id: `goal-${Date.now()}`,
        name,
        emoji,
        targetCents,
        savedCents: 0,
      };
      setState((prev) => ({
        ...prev,
        goals: [goal, ...prev.goals],
      }));
    },
    []
  );

  const contributeGoal = useCallback((id: string, amountCents: number) => {
    if (amountCents <= 0) return;
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === id
          ? {
              ...g,
              savedCents: Math.min(g.targetCents, g.savedCents + amountCents),
            }
          : g
      ),
    }));
  }, []);

  const removeGoal = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = buildInitialState();
    setState(fresh);
  }, []);

  return {
    ...state,
    addTransaction,
    deleteTransaction,
    upsertBudget,
    replaceBudgets,
    deductFromBudget,
    removeBudget,
    addAccount,
    addGoal,
    contributeGoal,
    removeGoal,
    resetDemoData,
  };
}
