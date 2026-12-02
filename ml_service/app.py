from fastapi import FastAPI, UploadFile, File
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


class ItemName(BaseModel):
    title: str


class ForecastData(BaseModel):
    monthly_totals: list
    recent_amounts: list = []


@app.post("/check-receipt")
async def check_receipt(file: UploadFile = File(...)):
    img_bytes = await file.read()

    # спершу дивимось чи фото не темне і не розмите
    ok, msg = check_photo(img_bytes)
    if not ok:
        return {"ok": False, "error": msg, "items": []}

    text = read_receipt_text(img_bytes)
    if not text.strip():
        return {
            "ok": False,
            "error": "Не вдалося прочитати текст з чека. Спробуйте зробити чіткіше фото.",
            "items": [],
        }

    try:
        res = parse_receipt(text)
        return {"ok": True, **res}
    except Exception as e:
        return {"ok": False, "error": f"Помилка при розборі чека: {e}", "items": []}


@app.post("/chat")
def chat(data: ChatData):
    try:
        return ask_ollama(data.message, data.transactions, data.budgets)
    except Exception as e:
        return {
            "reply": f"Не вдалося звернутися до Ollama: {e}",
            "action": {"type": "none"},
        }


@app.post("/predict-category")
def get_category(item: ItemName):
    return predict_category(item.title)


@app.post("/forecast")
def get_forecast(data: ForecastData):
    res = forecast_month(data.monthly_totals)
    bad = find_anomalies(data.recent_amounts)
    res["anomaly_indices"] = bad
    return res
