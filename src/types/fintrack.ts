export type TransactionType = 'income' | 'expense';

export const EXPENSE_CATEGORIES = [
  'Продукти',
  'Транспорт',
  'Ресторани та кафе',
  'Покупки',
  'Здоров’я',
  'Розваги',
  'Освіта',
  'Дім',
  'Інше',
] as const;

export const INCOME_CATEGORIES = [
  'Зарплата',
  'Фріланс',
  'Інвестиції',
  'Подарунок',
  'Інше',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];

export interface TransactionRecord {
  id: string;
  title: string;
  category: string;
  amountCents: number;
  type: TransactionType;
  date: string; // ISO string
  accountId?: string;
  accountName?: string;
  comment?: string;
}

export interface CategoryBudget {
  category: string;
  limitCents: number;
}

export interface AccountRecord {
  id: string;
  name: string;
  subtitle: string;
  balanceCents: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  emoji: string;
  targetCents: number;
  savedCents: number;
}

export interface ReceiptItem {
  id: string;
  name: string;
  price: string; // Editable decimal string e.g. "64.50"
}

export interface ImageQualityReport {
  isOk: boolean;
  brightness: number; // 0..255
  sharpness: number; // variance of Laplacian
  reason: 'too_dark' | 'too_blurry' | 'both' | 'ok';
  message: string;
}

export interface AssistantAction {
  type: 'distribute_budget' | 'deduct_budget' | 'add_expense' | 'none';
  budgets?: Array<{ category: string; amount: number }>;
  category?: string;
  amount?: number;
  title?: string;
}

export interface AssistantMessage {
  id: string;
  text: string;
  isUser: boolean;
  actionSummary?: string;
}

export type AppTab =
  | 'home'
  | 'transactions'
  | 'analytics'
  | 'budget'
  | 'goals'
  | 'wallets'
  | 'receipt'
  | 'assistant'
  | 'ml-python';
