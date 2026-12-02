import json
import requests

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


def calc_stats(transactions, budgets):
    # рахуємо всі цифри в Python, щоб Qwen не помилявся і нічого не вигадував
    income = 0.0
    expense = 0.0
    by_cat = {}

    for t in transactions:
        amt = float(t.get("amount", 0))
        if t.get("type") == "income":
            income += amt
        else:
            expense += amt
            cat = t.get("category", "Інше")
            by_cat[cat] = by_cat.get(cat, 0.0) + amt

    return {
        "income": round(income, 2),
        "expense": round(expense, 2),
        "balance": round(income - expense, 2),
        "spent_by_category": by_cat,
        "budgets": budgets,
    }


def ask_ollama(user_msg, transactions, budgets):
    stats = calc_stats(transactions, budgets)

    sys_text = f"""
Ти фінансовий помічник у додатку FinTrack. Відповідай українською коротко і зрозуміло.
Використовуй тільки цифри з даних користувача, нічого не вигадуй.
Категорії: {", ".join(CATEGORIES)}.

Завжди повертай JSON:
{{
  "reply": "відповідь користувачу",
  "action": {{
    "type": "distribute_budget | deduct_budget | add_expense | none",
    "category": "назва категорії або порожньо",
    "amount": 0,
    "title": "назва витрати або порожньо",
    "budgets": [{{"category": "Продукти", "amount": 5000}}]
  }}
}}

Коли що ставити в action.type:
- Просять розписати або розподілити бюджет -> "distribute_budget" і заповни масив "budgets".
- Просять списати чи видалити суму з бюджету -> "deduct_budget", вкажи "category" і "amount".
- Просять додати витрату -> "add_expense", вкажи "category", "amount", "title".
- Просте запитання -> "none".
"""

    user_text = f"Дані користувача: {json.dumps(stats, ensure_ascii=False)}\nЗапит: {user_msg}"

    body = {
        "model": MODEL,
        "stream": False,
        "format": "json",
        "options": {
            "temperature": 0.1,
            "num_ctx": 2048,
        },
        "messages": [
            {"role": "system", "content": sys_text},
            {"role": "user", "content": user_text},
        ],
    }

    r = requests.post(OLLAMA_URL, json=body, timeout=60)
    r.raise_for_status()
    ans = r.json()["message"]["content"]
    return json.loads(ans)
