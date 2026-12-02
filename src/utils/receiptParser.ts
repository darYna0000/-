import { predictCategoryML } from './finance';

export interface ParsedReceiptResult {
  merchant: string;
  suggestedCategory: string;
  items: Array<{ name: string; price: number }>;
  isPartial?: boolean;
}

const IGNORED_KEYWORDS = [
  'сума',
  'до сплати',
  'разом',
  'всього',
  'пдв',
  'акциз',
  'знижка',
  'бонус',
  'решта',
  'здача',
  'готівка',
  'картка',
  'безготівков',
  'оплата',
  'чек',
  'фіскальн',
  'касир',
  'зміна',
  'дата',
  'час',
  'дякуємо',
  'покупк',
  'інн',
  'єдрпоу',
  'пн ',
  'ід ',
  'фн ',
  'зн ',
  'арт.',
  'термінал',
  'авториз',
  'visa',
  'mastercard',
];

const TOTAL_KEYWORDS = ['до сплати', 'разом', 'всього', 'сума'];

const KNOWN_MERCHANTS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /атб|atb/i, name: 'АТБ-Маркет' },
  { pattern: /сільпо|silpo/i, name: 'Сільпо' },
  { pattern: /фора|fora/i, name: 'Фора' },
  { pattern: /novus|новус/i, name: 'NOVUS' },
  { pattern: /varus|варус/i, name: 'VARUS' },
  { pattern: /ашан|auchan/i, name: 'Auchan' },
  { pattern: /метро|metro/i, name: 'METRO' },
  { pattern: /рукавичка/i, name: 'Рукавичка' },
  { pattern: /близенько/i, name: 'Близенько' },
  { pattern: /епіцентр|epicentr/i, name: 'Епіцентр' },
  { pattern: /eva|єва/i, name: 'EVA' },
  { pattern: /prostor|простор/i, name: 'PROSTOR' },
  { pattern: /rozetka|розетка/i, name: 'ROZETKA' },
  { pattern: /аптека/i, name: 'Аптека' },
  { pattern: /okko|окко/i, name: 'OKKO' },
  { pattern: /wog|вог/i, name: 'WOG' },
  { pattern: /mcdonald|макдональд/i, name: 'McDonald’s' },
];

function isIgnoredLine(line: string): boolean {
  const lower = line.toLowerCase();
  if (lower.length < 2) return true;
  return IGNORED_KEYWORDS.some((kw) => lower.includes(kw));
}

function parsePriceToken(raw: string): number | null {
  const normalized = raw.replace(/\s+/g, '').replace(',', '.');
  const val = Number.parseFloat(normalized);
  if (!Number.isFinite(val) || val <= 0 || val > 200000) return null;
  return Math.round(val * 100) / 100;
}

function cleanItemName(raw: string): string {
  return raw
    .replace(/^[\d#*.\-]+\s+/, '')
    .replace(/\s+\d+(?:[.,]\d+)?\s*(?:шт|кг|г|л|мл)?\s*[xх*×].*$/i, '')
    .replace(/\s+[АБВГA-Z]$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function detectMerchant(lines: string[]): string {
  const joinedHeader = lines.slice(0, 6).join(' ');
  for (const m of KNOWN_MERCHANTS) {
    if (m.pattern.test(joinedHeader)) {
      return m.name;
    }
  }
  for (const line of lines.slice(0, 4)) {
    const cleaned = line.replace(/[«»"']/g, '').trim();
    if (
      cleaned.length >= 3 &&
      cleaned.length <= 40 &&
      !/^\d+([.,/-]\d+)*$/.test(cleaned) &&
      !isIgnoredLine(cleaned)
    ) {
      return cleaned;
    }
  }
  return 'Чек з магазину';
}

export function parseReceiptOcrText(rawText: string): ParsedReceiptResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const merchant = detectMerchant(lines);
  const items: Array<{ name: string; price: number }> = [];
  let detectedTotal: number | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lower = line.toLowerCase();

    if (TOTAL_KEYWORDS.some((kw) => lower.includes(kw))) {
      const totalMatch = line.match(/(\d{1,6}(?:[.,]\d{1,2})?)\s*(?:грн|uah|₴)?$/i);
      if (totalMatch) {
        const parsedTotal = parsePriceToken(totalMatch[1]);
        if (parsedTotal !== null) {
          detectedTotal = parsedTotal;
        }
      }
      continue;
    }

    if (isIgnoredLine(line)) continue;

    // Pattern 1: "Item Name   48.90" or "Item Name   48,9" or "Item Name 65 грн"
    const inlineMatch = line.match(
      /^(.{2,}?)\s+(\d{1,6}[.,]\d{1,2})(?:\s*(?:грн|uah|₴|[а-яa-z])?)?$/i
    ) || line.match(/^(.{2,}?)\s+(\d{1,6})\s*(?:грн|uah|₴)$/i);

    if (inlineMatch) {
      const candidateName = cleanItemName(inlineMatch[1]);
      const price = parsePriceToken(inlineMatch[2]);
      if (
        price !== null &&
        candidateName.length >= 2 &&
        !/^\d+[xх*×]/i.test(candidateName) &&
        !isIgnoredLine(candidateName)
      ) {
        items.push({ name: candidateName, price });
        continue;
      }
    }

    // Pattern 2 (Ukrainian two-line fiscal receipt):
    // Line i:   "МОЛОКО ГАЛИЧИНА 2.5% 900Г"
    // Line i+1: "1.000 x 48.90 = 48.90 А" or "2 x 25,00   50,00"
    if (i + 1 < lines.length) {
      const nextLine = lines[i + 1];
      const qtyLineMatch = nextLine.match(
        /^\d+(?:[.,]\d+)?\s*[xх*×]\s*\d+(?:[.,]\d+)?(?:\s*=?\s*|\s+)(\d{1,6}[.,]\d{1,2})(?:\s*[а-яa-z])?$/i
      );
      if (qtyLineMatch) {
        const candidateName = cleanItemName(line);
        const price = parsePriceToken(qtyLineMatch[1]);
        if (
          price !== null &&
          candidateName.length >= 2 &&
          !isIgnoredLine(candidateName)
        ) {
          items.push({ name: candidateName, price });
          i++; // skip price line
          continue;
        }
      }
    }
  }

  let isPartial = false;

  // Fallback: if at least one part of the receipt was read, guarantee at least 1 editable item
  if (items.length === 0 && lines.length > 0) {
    isPartial = true;
    const readableLine = lines.find((line) => {
      const cleaned = cleanItemName(line);
      return (
        cleaned.length >= 2 &&
        !/^[-=_.*#\s\d.,:/]+$/.test(cleaned) &&
        !isIgnoredLine(cleaned) &&
        cleaned !== merchant
      );
    });

    const fallbackName =
      readableLine
        ? cleanItemName(readableLine).slice(0, 60)
        : merchant !== 'Чек з магазину'
          ? `Покупка (${merchant})`
          : cleanItemName(lines[0]).slice(0, 60) || 'Позиція з чека';

    items.push({
      name: fallbackName,
      price: detectedTotal ?? 0,
    });
  }

  const combinedText = `${merchant} ${items.map((x) => x.name).join(' ')}`;
  const { category } = predictCategoryML(combinedText);

  return {
    merchant,
    suggestedCategory: category,
    items,
    isPartial,
  };
}
