import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeGrayscalePixels,
  evaluateImageQualityFromStats,
  forecastMonthlySpending,
  formatMoneyCents,
  parseMoneyToCents,
  predictCategoryML,
} from './finance';
import { parseReceiptOcrText } from './receiptParser';
import { TransactionRecord } from '../types/fintrack';

test('formatMoneyCents formats Ukrainian hryvnia cents cleanly', () => {
  assert.equal(formatMoneyCents(125000, { showDecimals: false }), '1 250');
  assert.equal(formatMoneyCents(6450, { showDecimals: true }), '64,50');
  assert.equal(formatMoneyCents(-350, { showDecimals: true }), '−3,50');
});

test('parseMoneyToCents parses comma and dot decimals', () => {
  assert.equal(parseMoneyToCents('125,50'), 12550);
  assert.equal(parseMoneyToCents('400.00'), 40000);
  assert.equal(parseMoneyToCents('abc'), null);
});

test('image quality evaluator flags dark or blurry receipt images', () => {
  const dark = evaluateImageQualityFromStats(32, 95);
  assert.equal(dark.isOk, false);
  assert.equal(dark.reason, 'too_dark');

  const blurry = evaluateImageQualityFromStats(165, 6);
  assert.equal(blurry.isOk, false);
  assert.equal(blurry.reason, 'too_blurry');

  const sharp = evaluateImageQualityFromStats(180, 85);
  assert.equal(sharp.isOk, true);
  assert.equal(sharp.reason, 'ok');
});

test('analyzeGrayscalePixels detects flat dark image as low quality', () => {
  const flatDark = new Uint8Array(20 * 20).fill(20);
  const report = analyzeGrayscalePixels(flatDark, 20, 20);
  assert.equal(report.isOk, false);
  assert.equal(report.reason, 'both');
});

test('predictCategoryML predicts accurate FinTrack categories', () => {
  assert.equal(predictCategoryML('АТБ Молоко та хліб').category, 'Продукти');
  assert.equal(predictCategoryML('Поїздка Uklon').category, 'Транспорт');
  assert.equal(predictCategoryML('Аптека Доброго Дня ліки').category, 'Здоров’я');
  assert.equal(predictCategoryML('Кава лате і круасан').category, 'Ресторани та кафе');
});

test('parseReceiptOcrText extracts merchant, items, and category from single and two-line receipts', () => {
  const sample = `
ТОВ "АТБ-МАРКЕТ"
ФІСКАЛЬНИЙ ЧЕК 12345
Молоко Галичина 2.5%    48.90
Хліб Бородинський
1.000 x 32.50 = 32.50 А
Сир Комо Голландський   94,20
СУМА                    175.60
ДЯКУЄМО ЗА ПОКУПКУ!
`;
  const parsed = parseReceiptOcrText(sample);
  assert.equal(parsed.merchant, 'АТБ-Маркет');
  assert.equal(parsed.suggestedCategory, 'Продукти');
  assert.equal(parsed.items.length, 3);
  assert.deepEqual(parsed.items[0], { name: 'Молоко Галичина 2.5%', price: 48.9 });
  assert.deepEqual(parsed.items[1], { name: 'Хліб Бородинський', price: 32.5 });
  assert.deepEqual(parsed.items[2], { name: 'Сир Комо Голландський', price: 94.2 });
});

test('parseReceiptOcrText returns at least 1 editable item when only a partial receipt is read', () => {
  const partialOnlyText = 'Сільпо\nЙогурт персиковий';
  const res1 = parseReceiptOcrText(partialOnlyText);
  assert.equal(res1.merchant, 'Сільпо');
  assert.equal(res1.isPartial, true);
  assert.equal(res1.items.length, 1);
  assert.equal(res1.items[0].name, 'Йогурт персиковий');

  const partialWithTotal = 'АТБ\nДО СПЛАТИ 145.50';
  const res2 = parseReceiptOcrText(partialWithTotal);
  assert.equal(res2.items.length, 1);
  assert.equal(res2.items[0].price, 145.5);
});

test('forecastMonthlySpending computes pace and anomalies', () => {
  const now = new Date(2026, 10, 10, 12, 0, 0);
  const txs: TransactionRecord[] = [
    {
      id: '1',
      title: 'АТБ',
      category: 'Продукти',
      amountCents: 35000,
      type: 'expense',
      date: new Date(2026, 10, 1).toISOString(),
    },
    {
      id: '2',
      title: 'Сільпо',
      category: 'Продукти',
      amountCents: 42000,
      type: 'expense',
      date: new Date(2026, 10, 3).toISOString(),
    },
    {
      id: '3',
      title: 'Кава',
      category: 'Ресторани та кафе',
      amountCents: 12000,
      type: 'expense',
      date: new Date(2026, 10, 5).toISOString(),
    },
    {
      id: '4',
      title: 'Нові кросівки',
      category: 'Покупки',
      amountCents: 420000,
      type: 'expense',
      date: new Date(2026, 10, 9).toISOString(),
    },
  ];
  const res = forecastMonthlySpending(txs, now);
  assert.ok(res.dailyPaceCents > 0);
  assert.ok(res.projectedMonthCents >= res.dailyPaceCents * 30 * 0.5);
  assert.equal(res.anomalies.length, 1);
  assert.equal(res.anomalies[0].id, '4');
});
