import json
import re
import cv2
import numpy as np
import requests
import easyocr

# ініціалізуємо EasyOCR один раз при запуску сервера
ocr = easyocr.Reader(["uk", "en"], gpu=False)

OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL = "qwen2.5:3b"

CATEGORIES = [
    "Продукти",
    "Транспорт",
    "Ресторани та кафе",
    "Покупки",
    "Здоров’я",
    "Розваги",
    "Освіта",
    "Дім",
    "Інше",
]


def _decode_img(img_bytes):
    arr = np.frombuffer(img_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return None
    # зменшуємо занадто великі фото з телефону, щоб швидше працювало
    h, w = img.shape[:2]
    if w > 1200:
        new_h = int(h * (1200 / w))
        img = cv2.resize(img, (1200, new_h))
    return img


def check_photo(img_bytes):
    img = _decode_img(img_bytes)
    if img is None:
        return False, "Не вдалося відкрити фото. Спробуйте інше зображення."

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    bright = float(np.mean(gray))
    sharp = float(cv2.Laplacian(gray, cv2.CV_64F).var())

    if bright < 60 and sharp < 50:
        return False, "Фото занадто темне і розмите. Зробіть чітке фото при хорошому світлі."
    if bright < 60:
        return False, "Фото занадто темне. Увімкніть світло і сфотографуйте ще раз."
    if sharp < 50:
        return False, "Фото розмите. Тримайте камеру рівно і зробіть чіткий знімок."

    return True, "Якість хороша."


def read_receipt_text(img_bytes):
    img = _decode_img(img_bytes)
    if img is None:
        return ""
    lines = ocr.readtext(img, detail=0, paragraph=False)
    return "\n".join(lines)


def _fallback_parse(text):
    # запасний варіант, якщо модель не змогла повернути нормальний json
    items = []
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    for line in lines:
        m = re.match(r"^(.{2,}?)\s+(\d{1,5}[.,]\d{2})$", line)
        if m:
            name = m.group(1).strip()
            price = float(m.group(2).replace(",", "."))
            if "сума" not in name.lower() and "разом" not in name.lower():
                items.append({"name": name, "price": price})

    if not items and lines:
        items.append({"name": lines[0][:50], "price": 0.0})

    merchant = lines[0][:40] if lines else "Магазин"
    return {"merchant": merchant, "category": "Продукти", "items": items}


def parse_receipt(text):
    prompt = f"""
Витягни з тексту чека назву магазину, список товарів з цінами (в грн) і обери одну категорію зі списку: {", ".join(CATEGORIES)}.

Формат відповіді (тільки JSON):
{{
  "merchant": "назва магазину",
  "category": "категорія",
  "items": [
    {{"name": "назва товару", "price": 45.50}}
  ]
}}

Текст чека:
{text}
"""
    body = {
        "model": MODEL,
        "stream": False,
        "format": "json",
        "options": {"temperature": 0.1},
        "messages": [
            {"role": "system", "content": "Ти розбираєш чеки. Відповідай тільки JSON."},
            {"role": "user", "content": prompt},
        ],
    }

    try:
        r = requests.post(OLLAMA_URL, json=body, timeout=60)
        r.raise_for_status()
        ans = r.json()["message"]["content"]
        data = json.loads(ans)
    except Exception:
        return _fallback_parse(text)

    if data.get("category") not in CATEGORIES:
        data["category"] = "Продукти"

    # якщо прочиталась хоча б частина тексту, повертаємо мінімум одну позицію для редагування
    if not data.get("items"):
        first = text.strip().splitlines()[0][:50]
        data["items"] = [{"name": first or "Позиція з чека", "price": 0.0}]

    return data
