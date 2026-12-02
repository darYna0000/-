import {
  CategoryBudget,
  EXPENSE_CATEGORIES,
  ImageQualityReport,
  TransactionRecord,
} from '../types/fintrack';

const UKRAINIAN_MONTHS_GENITIVE = [
  'Січня',
  'Лютого',
  'Березня',
  'Квітня',
  'Травня',
  'Червня',
  'Липня',
  'Серпня',
  'Вересня',
  'Жовтня',
  'Листопада',
  'Грудня',
];

export const UKRAINIAN_MONTHS_NOMINATIVE = [
  'січень',
  'лютий',
  'березень',
  'квітень',
  'травень',
  'червень',
  'липень',
  'серпень',
  'вересень',
  'жовтень',
  'листопад',
  'грудень',
];

export function formatMoneyCents(
  cents: number,
  options: {
    groupSeparator?: string;
    decimalSeparator?: string;
    showDecimals?: boolean;
  } = {}
): string {
  const {
    groupSeparator = ' ',
    decimalSeparator = ',',
    showDecimals = cents % 100 !== 0,
  } = options;

  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100).toString();
  const formattedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, groupSeparator);
  const sign = cents < 0 ? '−' : '';

  if (!showDecimals) {
    return `${sign}${formattedWhole}`;
  }
  const decimals = (abs % 100).toString().padStart(2, '0');
  return `${sign}${formattedWhole}${decimalSeparator}${decimals}`;
}

export function formatHryvnia(cents: number, showDecimals?: boolean): string {
  return `${formatMoneyCents(cents, {
    showDecimals: showDecimals ?? cents % 100 !== 0,
  })} ₴`;
}

export function parseMoneyToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const value = Number.parseFloat(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

export function formatTransactionDate(isoDate: string, now = new Date()): string {
  const date = new Date(isoDate);
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24)
  );
  const month = UKRAINIAN_MONTHS_GENITIVE[date.getMonth()];
  const base =
    date.getFullYear() === now.getFullYear()
      ? `${date.getDate()} ${month}`
      : `${date.getDate()} ${month} ${date.getFullYear()}`;

  if (diffDays === 0) return `Сьогодні, ${base}`;
  if (diffDays === 1) return `Вчора, ${base}`;
  return base;
}

export function formatTime(isoDate: string): string {
  const d = new Date(isoDate);
  return `${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

export function getMonthTransactions(
  transactions: TransactionRecord[],
  refDate = new Date()
): TransactionRecord[] {
  const start = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
  const end = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 1);
  return transactions.filter((t) => {
    const d = new Date(t.date);
    return d >= start && d < end;
  });
}

export function getExpenseTotalsByCategory(
  transactions: TransactionRecord[]
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    totals[t.category] = (totals[t.category] ?? 0) + t.amountCents;
  }
  return totals;
}

export function getAccountBalances(
  accounts: Array<{ id: string; balanceCents: number }>,
  transactions: TransactionRecord[]
): { byAccount: Record<string, number>; totalCents: number } {
  const byAccount: Record<string, number> = {};
  for (const acc of accounts) {
    byAccount[acc.id] = acc.balanceCents;
  }
  let unlinkedDelta = 0;
  for (const t of transactions) {
    const delta = t.type === 'income' ? t.amountCents : -t.amountCents;
    if (t.accountId && t.accountId in byAccount) {
      byAccount[t.accountId] += delta;
    } else {
      unlinkedDelta += delta;
    }
  }
  const totalAccounts = Object.values(byAccount).reduce((s, v) => s + v, 0);
  return { byAccount, totalCents: totalAccounts + unlinkedDelta };
}

export function evaluateImageQualityFromStats(
  brightness: number,
  sharpness: number
): ImageQualityReport {
  const isDark = brightness < 55;
  const isBlurry = sharpness < 10;

  if (isDark && isBlurry) {
    return {
      isOk: false,
      brightness,
      sharpness,
      reason: 'both',
      message:
        'Фото занадто темне та розмите. Будь ласка, увімкніть світло та зробіть чітке фото чека.',
    };
  }
  if (isDark) {
    return {
      isOk: false,
      brightness,
      sharpness,
      reason: 'too_dark',
      message:
        'Фото занадто темне. Зробіть чітке фото чека при кращому освітленні.',
    };
  }
  if (isBlurry) {
    return {
      isOk: false,
      brightness,
      sharpness,
      reason: 'too_blurry',
      message:
        'Зображення недостатньо чітке (розмите). Зафіксуйте камеру та зробіть чітке фото чека.',
    };
  }
  return {
    isOk: true,
    brightness,
    sharpness,
    reason: 'ok',
    message: 'Якість фото хороша. Можна розпізнавати товари.',
  };
}

/**
 * Computes brightness and Laplacian sharpness variance directly on grayscale pixel array.
 */
export function analyzeGrayscalePixels(
  gray: Uint8Array | number[],
  width: number,
  height: number
): ImageQualityReport {
  if (width < 3 || height < 3 || gray.length < width * height) {
    return evaluateImageQualityFromStats(0, 0);
  }
  let sum = 0;
  for (let i = 0; i < width * height; i++) {
    sum += gray[i];
  }
  const brightness = sum / (width * height);

  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x;
      const lap =
        gray[idx - width] +
        gray[idx + width] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }

  const meanLap = count > 0 ? lapSum / count : 0;
  const variance = count > 0 ? lapSqSum / count - meanLap * meanLap : 0;

  return evaluateImageQualityFromStats(
    Math.round(brightness),
    Math.round(variance * 10) / 10
  );
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Продукти: [
    'молоко',
    'хліб',
    'сир',
    'яйця',
    'атб',
    'сільпо',
    'фора',
    'novus',
    'varus',
    'ашан',
    'продукт',
    'овоч',
    'фрукт',
    'мʼясо',
    'курка',
    'вода',
    'крупа',
    'масло',
    'йогурт',
    'цукор',
    'чай',
    'кава зерн',
  ],
  Транспорт: [
    'uber',
    'uklon',
    'bolt',
    'таксі',
    'метро',
    'пальне',
    'бензин',
    'okko',
    'wog',
    'азс',
    'проїзд',
    'квиток',
    'укрзалізниця',
    'парковка',
  ],
  'Ресторани та кафе': [
    'кава',
    'лате',
    'капучино',
    'піца',
    'суші',
    'бургер',
    'макдональдз',
    'mcdonald',
    'kfc',
    'кафе',
    'ресторан',
    'обід',
    'сніданок',
    'доставка їжі',
    'glovo',
    'круасан',
  ],
  Покупки: [
    'rozetka',
    'prom',
    'одяг',
    'взуття',
    'zara',
    'sinsay',
    'техніка',
    'навушники',
    'чохол',
    'косметика',
    'eva',
    'prostor',
    'подарунок',
  ],
  'Здоров’я': [
    'аптека',
    'ліки',
    'таблет',
    'вітамін',
    'лікар',
    'стоматолог',
    'аналіз',
    'сінево',
    'клініка',
    'нурофен',
    'парацетамол',
  ],
  Розваги: [
    'кіно',
    'мультиплекс',
    'netflix',
    'spotify',
    'steam',
    'гра',
    'концерт',
    'театр',
    'боулінг',
    'підписка',
  ],
  Освіта: [
    'курс',
    'книга',
    'книгарня',
    'навчання',
    'udemy',
    'coursera',
    'репетитор',
    'зошит',
    'семінар',
  ],
  Дім: [
    'оренда',
    'комунал',
    'епіцентр',
    'jysk',
    'ikea',
    'світло',
    'інтернет',
    'порошок',
    'мийний',
    'ремонт',
    'квартира',
  ],
};

/**
 * Lightweight token-scoring ML classifier (Naive-Bayes style keyword matching)
 * trained on Ukrainian retail/expense vocabulary + user's own history.
 */
export function predictCategoryML(
  text: string,
  history: TransactionRecord[] = []
): { category: string; confidence: number } {
  const normalized = text.toLowerCase().trim();
  if (!normalized) {
    return { category: 'Інше', confidence: 0.4 };
  }

  const scores: Record<string, number> = {};
  for (const cat of EXPENSE_CATEGORIES) {
    scores[cat] = 0;
  }

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const kw of keywords) {
      if (normalized.includes(kw)) {
        scores[category] = (scores[category] ?? 0) + (kw.length > 4 ? 3 : 2);
      }
    }
  }

  // Learn from user's own past transactions
  const words = normalized.split(/[\s,.;:!?()]+/).filter((w) => w.length >= 3);
  for (const tx of history) {
    if (tx.type !== 'expense') continue;
    const txText = `${tx.title} ${tx.comment ?? ''}`.toLowerCase();
    for (const word of words) {
      if (txText.includes(word)) {
        scores[tx.category] = (scores[tx.category] ?? 0) + 1.5;
      }
    }
  }

  let bestCategory = 'Інше';
  let bestScore = 0;
  let totalScore = 0;
  for (const [cat, score] of Object.entries(scores)) {
    totalScore += score;
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat;
    }
  }

  if (bestScore === 0) {
    return { category: 'Інше', confidence: 0.45 };
  }
  const confidence = Math.min(0.98, Math.max(0.55, bestScore / (totalScore + 1)));
  return {
    category: bestCategory,
    confidence: Math.round(confidence * 100) / 100,
  };
}

/**
 * Linear regression forecast of next-month expenses based on historical daily/monthly totals.
 */
export function forecastMonthlySpending(
  transactions: TransactionRecord[],
  refDate = new Date()
): {
  projectedMonthCents: number;
  dailyPaceCents: number;
  trendPercent: number;
  anomalies: Array<{ id: string; title: string; category: string; amountCents: number }>;
} {
  const monthTx = getMonthTransactions(transactions, refDate).filter(
    (t) => t.type === 'expense'
  );
  const currentSpent = monthTx.reduce((s, t) => s + t.amountCents, 0);
  const daysElapsed = Math.max(1, refDate.getDate());
  const daysInMonth = new Date(
    refDate.getFullYear(),
    refDate.getMonth() + 1,
    0
  ).getDate();

  const dailyPaceCents = Math.round(currentSpent / daysElapsed);

  // Simple OLS trend on last 14 days of current month
  const dailyTotals = Array.from({ length: daysElapsed }, () => 0);
  for (const t of monthTx) {
    const dayIdx = new Date(t.date).getDate() - 1;
    if (dayIdx >= 0 && dayIdx < dailyTotals.length) {
      dailyTotals[dayIdx] += t.amountCents;
    }
  }

  let projectedMonthCents = dailyPaceCents * daysInMonth;
  let trendPercent = 0;

  if (dailyTotals.length >= 3) {
    const n = dailyTotals.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += dailyTotals[i];
      sumXY += i * dailyTotals[i];
      sumXX += i * i;
    }
    const denom = n * sumXX - sumX * sumX;
    const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;

    // Blend linear regression projection with run-rate so extreme slopes stay realistic
    let lrSum = currentSpent;
    for (let d = n; d < daysInMonth; d++) {
      lrSum += Math.max(0, intercept + slope * d);
    }
    projectedMonthCents = Math.round(
      0.7 * (dailyPaceCents * daysInMonth) + 0.3 * lrSum
    );
    if (dailyPaceCents > 0) {
      trendPercent = Math.round(((slope * 7) / dailyPaceCents) * 100);
    }
  }

  // Z-score anomaly detection across expense transactions
  const amounts = monthTx.map((t) => t.amountCents);
  const anomalies: Array<{
    id: string;
    title: string;
    category: string;
    amountCents: number;
  }> = [];
  if (amounts.length >= 4) {
    const mean = amounts.reduce((s, a) => s + a, 0) / amounts.length;
    const variance =
      amounts.reduce((s, a) => s + (a - mean) ** 2, 0) / amounts.length;
    const std = Math.sqrt(variance);
    if (std > 0) {
      for (const t of monthTx) {
        if ((t.amountCents - mean) / std > 1.65) {
          anomalies.push({
            id: t.id,
            title: t.title,
            category: t.category,
            amountCents: t.amountCents,
          });
        }
      }
    }
  }

  return {
    projectedMonthCents,
    dailyPaceCents,
    trendPercent: Math.max(-45, Math.min(45, trendPercent)),
    anomalies,
  };
}

export function buildBudgetSummaryText(
  budgets: CategoryBudget[],
  transactions: TransactionRecord[]
): string {
  const monthTx = getMonthTransactions(transactions);
  const spent = getExpenseTotalsByCategory(monthTx);
  if (budgets.length === 0) return 'Ліміти ще не встановлено.';
  return budgets
    .map((b) => {
      const s = spent[b.category] ?? 0;
      const pct = b.limitCents > 0 ? Math.round((s / b.limitCents) * 100) : 0;
      return `${b.category}: витрачено ${formatHryvnia(s)} із ${formatHryvnia(
        b.limitCents
      )} (${pct}%)`;
    })
    .join('; ');
}
