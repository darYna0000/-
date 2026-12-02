import express from 'express';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createWorker } from 'tesseract.js';
import { parseReceiptOcrText } from './src/utils/receiptParser.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXPENSE_CATEGORIES = [
  'Продукти',
  'Транспорт',
  'Ресторани та кафе',
  'Покупки',
  'Здоров’я',
  'Розваги',
  'Освіта',
  'Дім',
  'Інше',
];

let ocrWorkerPromise: ReturnType<typeof createWorker> | null = null;

async function getOcrWorker() {
  if (!ocrWorkerPromise) {
    ocrWorkerPromise = (async () => {
      const tessDir = path.join('/tmp', 'fintrack_tessdata');
      fs.mkdirSync(tessDir, { recursive: true });
      const ukrSrc = path.resolve(
        __dirname,
        'node_modules/@tesseract.js-data/ukr/4.0.0/ukr.traineddata.gz'
      );
      const engSrc = path.resolve(
        __dirname,
        'node_modules/@tesseract.js-data/eng/4.0.0/eng.traineddata.gz'
      );
      if (fs.existsSync(ukrSrc)) {
        fs.copyFileSync(ukrSrc, path.join(tessDir, 'ukr.traineddata.gz'));
      }
      if (fs.existsSync(engSrc)) {
        fs.copyFileSync(engSrc, path.join(tessDir, 'eng.traineddata.gz'));
      }
      return createWorker('ukr+eng', 1, {
        langPath: tessDir,
        cachePath: tessDir,
        gzip: true,
      });
    })();
  }
  return ocrWorkerPromise;
}

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '20mb' }));

  app.post('/api/receipt/ocr', async (req, res) => {
    try {
      const { imageBase64 } = req.body as { imageBase64?: string };
      if (!imageBase64) {
        return res.status(400).json({ error: 'Відсутнє зображення чеку.' });
      }
      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');

      const worker = await getOcrWorker();
      const {
        data: { text },
      } = await worker.recognize(buffer);

      const parsed = parseReceiptOcrText(text ?? '');
      return res.json({
        isReadable: (text ?? '').trim().length > 0,
        rawText: text ?? '',
        ...parsed,
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Local OCR error:', msg);
      return res.status(500).json({
        error: 'Помилка локального OCR при читанні зображення.',
      });
    }
  });

  app.post('/api/receipt/parse', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64) {
        return res.status(400).json({ error: 'Відсутнє зображення чеку.' });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'GEMINI_API_KEY не налаштовано на сервері. Додайте ключ або скористайтеся демо-чеками.',
        });
      }

      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'image/jpeg',
                data: cleanBase64,
              },
            },
            {
              text: `Проаналізуй фото чеку.
1) Спочатку перевір якість зображення: чи можна чітко прочитати товари та ціни, чи не є фото занадто темним/розмитим/нечитним.
2) Якщо фото поганої якості (темне, розмите або це взагалі не чек), вистав isReadable = false і напиши коротке повідомлення українською з проханням зробити чітке фото при хорошому освітленні.
3) Якщо чек читається, витягни назву магазину (merchant), список позицій (items: name та price числом у гривнях) та обери одну категорію зі списку: ${EXPENSE_CATEGORIES.join(', ')}.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isReadable: { type: Type.BOOLEAN },
              qualityMessage: { type: Type.STRING },
              merchant: { type: Type.STRING },
              suggestedCategory: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    price: { type: Type.NUMBER },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      if (
        parsed.suggestedCategory &&
        !EXPENSE_CATEGORIES.includes(parsed.suggestedCategory)
      ) {
        parsed.suggestedCategory = 'Продукти';
      }
      return res.json(parsed);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      const status =
        typeof (error as { status?: number })?.status === 'number'
          ? (error as { status: number }).status
          : 500;
      console.error('Receipt parse error:', msg);
      if (status === 403 || msg.includes('PERMISSION_DENIED')) {
        return res.status(403).json({
          error:
            'Gemini API повернув 403 (безкоштовний рівень недоступний для цього проєкту). Перевірте ключ у Settings > Secrets або запустіть локальний Python + Ollama API.',
        });
      }
      return res.status(status).json({
        error: 'Не вдалося розпізнати чек. Спробуйте зробити чіткіше фото.',
      });
    }
  });

  app.post('/api/assistant', async (req, res) => {
    try {
      const { message, context } = req.body as {
        message?: string;
        context?: {
          totalBalanceUah: number;
          monthlyIncomeUah: number;
          monthlyExpenseUah: number;
          categoryTotalsUah: Record<string, number>;
          budgetsUah: Array<{ category: string; limit: number }>;
        };
      };

      if (!message || !message.trim()) {
        return res.status(400).json({ error: 'Введіть запитання.' });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY не налаштовано на сервері.',
        });
      }

      const systemPrompt = `Ти FinAI — розумний фінансовий помічник у застосунку FinTrack (мова: українська, валюта: грн / ₴).
Твоє головне правило — ЖОДНИХ галюцинацій: використовуй виключно цифри з контексту користувача або з його запиту.
Доступні категорії витрат: ${EXPENSE_CATEGORIES.join(', ')}.

Якщо користувач просить:
1) "розпиши бюджет" / "розподіли бюджет на N грн по категоріях":
   - Встанови action.type = "distribute_budget"
   - Поверни action.budgets — масив { category, amount }, де сума всіх amount точно дорівнює сумі, яку вказав користувач (або його доходу, якщо суму не названо). Використовуй лише дозволені категорії.
2) "видалити/списати/відняти суму з бюджету або категорії" (наприклад, "спиши 500 грн з категорії Продукти" або "зменш бюджет Транспорт на 300"):
   - Встанови action.type = "deduct_budget"
   - Вкажи action.category (зі списку дозволених) та action.amount (число).
3) "додай витрату N грн на ...":
   - Встанови action.type = "add_expense"
   - Вкажи action.title, action.category, action.amount.
4) Якщо це просте питання (підсумок, поради, аналіз витрат):
   - Встанови action.type = "none".

Відповідай коротко, чітко та по суті (2–4 речення).`;

      const userPayload = `Контекст користувача (точні дані):
${JSON.stringify(context ?? {}, null, 2)}

Запит користувача: ${message}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPayload,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              action: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  category: { type: Type.STRING },
                  amount: { type: Type.NUMBER },
                  title: { type: Type.STRING },
                  budgets: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        category: { type: Type.STRING },
                        amount: { type: Type.NUMBER },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      const data = JSON.parse((response.text ?? '{}').trim());
      return res.json(data);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      const status =
        typeof (error as { status?: number })?.status === 'number'
          ? (error as { status: number }).status
          : 500;
      console.error('Assistant error:', msg);
      if (status === 403 || msg.includes('PERMISSION_DENIED')) {
        return res.status(403).json({
          error:
            'Gemini API повернув 403 (безкоштовний рівень недоступний для цього проєкту). Перевірте ключ у Settings > Secrets або перемкніться на локальний Python + Ollama API.',
        });
      }
      return res.status(status).json({
        error: 'Помилка обробки запиту ШІ-помічника.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinTrack server running on http://localhost:${PORT}`);
  });
}

startServer();
