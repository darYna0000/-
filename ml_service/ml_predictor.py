import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LinearRegression

# базові приклади для навчання моделі категорій
samples = [
    ("молоко хліб яйця сир масло йогурт атб сільпо фора", "Продукти"),
    ("таксі uklon bolt uber метро автобус бензин окко wog", "Транспорт"),
    ("кава лате піца суші кафе ресторан макдональдс обід", "Ресторани та кафе"),
    ("кросівки куртка одяг телефон навушники розетка магазин", "Покупки"),
    ("аптека ліки вітаміни таблетки аналізи лікар", "Здоров’я"),
    ("кіно квиток нетфлікс підписка гра концерт", "Розваги"),
    ("курс книга навчання університет репетитор", "Освіта"),
    ("оренда світло вода інтернет комуналка епіцентр ремонт", "Дім"),
]

vec = TfidfVectorizer()
texts = [s[0] for s in samples]
labels = [s[1] for s in samples]
X = vec.fit_transform(texts)

clf = MultinomialNB()
clf.fit(X, labels)


def predict_category(title):
    x_new = vec.transform([title.lower()])
    probs = clf.predict_proba(x_new)[0]
    best = int(np.argmax(probs))
    return {
        "category": clf.classes_[best],
        "confidence": round(float(probs[best]), 2),
    }


def forecast_month(monthly_totals):
    if len(monthly_totals) < 2:
        val = monthly_totals[0] if monthly_totals else 0
        return {"next_month_forecast": val, "trend": "мало даних"}

    x = np.arange(len(monthly_totals)).reshape(-1, 1)
    y = np.array(monthly_totals, dtype=float)

    reg = LinearRegression()
    reg.fit(x, y)

    pred = float(reg.predict([[len(monthly_totals)]])[0])
    pred = max(0.0, round(pred, 2))
    trend = "зростання" if reg.coef_[0] > 0 else "спад"

    return {"next_month_forecast": pred, "trend": trend}


def find_anomalies(amounts):
    if len(amounts) < 4:
        return []

    nums = np.array(amounts, dtype=float)
    avg = np.mean(nums)
    std = np.std(nums)
    if std == 0:
        return []

    bad = []
    for i, val in enumerate(nums):
        z = (val - avg) / std
        if z > 1.7:
            bad.append(i)

    return bad
