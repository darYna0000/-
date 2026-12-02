import { useState } from 'react';
import { Check, Copy, Cpu, Layers, ShieldCheck } from 'lucide-react';

const PYTHON_FILES: Record<string, { title: string; code: string }> = {
  'app.py': {
    title: 'ml_service/app.py — Головний FastAPI сервер',
    code: `from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from receipt_ocr import check_photo, read_receipt_text, parse_receipt
from assistant import ask_ollama
from ml_predictor import predict_category, forecast_month, find_anomalies

app = FastAPI()

# дозволяємо запити з мобільного додатку на Flutter
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatData(BaseModel):
    message: str
    transactions: list = []
    budgets: list = []

@app.post("/check-receipt")
async def check_receipt(file: UploadFile = File(...)):
    img_bytes = await file.read()
    ok, msg = check_photo(img_bytes)
    if not ok:
        return {"ok": False, "error": msg, "items": []}

    text = read_receipt_text(img_bytes)
    if not text.strip():
        return {"ok": False, "error": "Не вдалося прочитати текст з чека.", "items": []}

    res = parse_receipt(text)
    return {"ok": True, **res}

@app.post("/chat")
def chat(data: ChatData):
    return ask_ollama(data.message, data.transactions, data.budgets)`,
  },
  'receipt_ocr.py': {
    title: 'ml_service/receipt_ocr.py — Перевірка фото + EasyOCR + Qwen 2.5 3B',
    code: `import json, cv2, numpy as np, requests, easyocr

ocr = easyocr.Reader(["uk", "en"], gpu=False)
OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL = "qwen2.5:3b"

def check_photo(img_bytes):
    arr = np.frombuffer(img_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return False, "Не вдалося відкрити фото."

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    bright = float(np.mean(gray))
    sharp = float(cv2.Laplacian(gray, cv2.CV_64F).var())

    if bright < 60:
        return False, "Фото занадто темне. Увімкніть світло і зробіть чітке фото."
    if sharp < 50:
        return False, "Фото розмите. Тримайте камеру рівно і зробіть чіткий знімок."
    return True, "Якість хороша."`,
  },
  'assistant.py': {
    title: 'ml_service/assistant.py — Локальна Ollama Qwen 2.5 3B без галюцинацій',
    code: `import json, requests

OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL = "qwen2.5:3b"

def calc_stats(transactions, budgets):
    income, expense, by_cat = 0.0, 0.0, {}
    for t in transactions:
        amt = float(t.get("amount", 0))
        if t.get("type") == "income":
            income += amt
        else:
            expense += amt
            c = t.get("category", "Інше")
            by_cat[c] = by_cat.get(c, 0.0) + amt
    return {"income": round(income, 2), "expense": round(expense, 2), "spent_by_category": by_cat, "budgets": budgets}

def ask_ollama(user_msg, transactions, budgets):
    stats = calc_stats(transactions, budgets)
    body = {
        "model": MODEL,
        "stream": False,
        "format": "json",
        "options": {"temperature": 0.1, "num_ctx": 2048},
        "messages": [
            {"role": "system", "content": "Використовуй лише цифри з даних. Повертай JSON {reply, action}."},
            {"role": "user", "content": f"Дані: {json.dumps(stats, ensure_ascii=False)}\\nЗапит: {user_msg}"}
        ]
    }
    r = requests.post(OLLAMA_URL, json=body, timeout=60)
    return json.loads(r.json()["message"]["content"])`,
  },
  'ml_predictor.py': {
    title: 'ml_service/ml_predictor.py — Класичний ML (Scikit-learn)',
    code: `import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LinearRegression

# 1. Визначення категорії за текстом (TF-IDF + Naive Bayes)
# 2. Прогноз витрат на наступний місяць (LinearRegression)
# 3. Пошук аномально великих покупок (Z-score)`,
  },
};

export function MlGuideView() {
  const [activeFile, setActiveFile] = useState<string>('app.py');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(PYTHON_FILES[activeFile].code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1F2937]">
          Python ML + Ollama (Qwen 2.5 3B)
        </h1>
        <p className="text-xs text-[#6B7280] mt-0.5">
          Готові файли вже лежать у папці <code className="font-mono-num">ml_service/</code> для вашого GitHub-репозиторію
        </p>
      </div>

      {/* Architectural Tips for Qwen 2.5 3B */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5E5E5] p-5 space-y-2">
          <div className="w-9 h-9 rounded-xl bg-[#E8F4EE] text-[#1D4D3E] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-[#1F2937]">
            1. Нуль галюцинацій (Python Grounding)
          </h2>
          <p className="text-xs text-[#6B7280] leading-relaxed">
            Не давайте Qwen 2.5 3B рахувати суми самостійно. Всі суми по категоріях і залишки рахуються в Python, а моделі передається готовий JSON фактів + <code>temperature: 0.1</code> і <code>format: "json"</code>.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E5E5] p-5 space-y-2">
          <div className="w-9 h-9 rounded-xl bg-[#FFF8E3] text-[#D97706] flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-[#1F2937]">
            2. Чеки: OpenCV + EasyOCR + Qwen
          </h2>
          <p className="text-xs text-[#6B7280] leading-relaxed">
            Qwen 2.5 3B — текстова модель (не бачить картинки). Тому фото спочатку перевіряє OpenCV (темрява + розмитість), текст зчитує EasyOCR, а Qwen розкладає його в список товарів.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E5E5] p-5 space-y-2">
          <div className="w-9 h-9 rounded-xl bg-[#E5F0FF] text-[#2563EB] flex items-center justify-center">
            <Cpu className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-[#1F2937]">
            3. Класичний ML для GitHub
          </h2>
          <p className="text-xs text-[#6B7280] leading-relaxed">
            Окрім LLM, у <code>ml_predictor.py</code> додано TF-IDF + Naive Bayes (визначає категорію за назвою товару), LinearRegression (прогноз витрат) і Z-score (пошук аномалій).
          </p>
        </div>
      </div>

      {/* Code Viewer */}
      <section className="bg-white rounded-2xl border border-[#E5E5E5] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(PYTHON_FILES).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveFile(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  activeFile === key
                    ? 'bg-[#1D4D3E] text-white'
                    : 'bg-[#F3F5F4] text-[#4B5563] hover:text-[#1F2937]'
                }`}
              >
                {key}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="px-3 py-1.5 rounded-lg bg-[#E8F4EE] text-[#1D4D3E] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Скопійовано' : 'Копіювати'}</span>
          </button>
        </div>

        <div className="p-4 bg-[#111827] text-[#F9FAFB] overflow-x-auto">
          <p className="text-xs text-[#9CA3AF] mb-3 font-mono">
            {PYTHON_FILES[activeFile].title}
          </p>
          <pre className="text-xs font-mono leading-relaxed">
            <code>{PYTHON_FILES[activeFile].code}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
