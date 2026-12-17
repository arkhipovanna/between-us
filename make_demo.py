#!/usr/bin/env python3
"""Генерирует выдуманный result.json в формате экспорта Telegram — чтобы посмотреть дашборд."""
import json
import random
import sys
from datetime import datetime, timedelta

random.seed(7)
A = ("user111", "Алёна")
B = ("user222", "Женя")

LINES = {
    A: ["привет котик", "ты где?", "я дома", "люблю тебя", "ахахахах", "ну короче", "спокойной ночи, зайка ❤️",
        "доброе утро, солнышко", "что будем есть?", "скучаю(", "ты мой самый любимый", "хаха да",
        "вообще не понимаю почему так", "купи молоко пожалуйста", "я тебя люблю люблю люблю", "как дела?",
        "сегодня было очень много работы, но я справилась", "смотри какой котик", "ахаха ору", "целую",
        "типа завтра увидимся?", "блин я опоздаю", "ну ладно)", "обнимаю тебя крепко", "ты мой малыш",
        "Если честно, я устала, но рада, что ты рядом", "приеду через 20 минут", "😂😂😂", "мой родной 🥰"],
    B: ["привет", "на работе", "скоро буду", "люблю", "хахах", "чо делаешь?", "спокойной ночи",
        "доброе утро", "щас приеду", "норм", "ахахах", "ок", "ты где?", "давай пиццу", "я тоже тебя люблю",
        "солнышко моё", "котик ❤️", "короче я задержусь", "что то не так?", "как дела?", "скучаю",
        "незнаю, посмотрим", "ну типа да", "люблю тебя, малыш", "лол", "щас наберу", "хочеш в кино?",
        "ахахахахахаха", "зайка)"],
}


def main(out):
    msgs, mid = [], 1
    day = datetime(2026, 1, 1)
    silent = {datetime(2026, m, d).date() for m, d in [(3, 14), (5, 2), (7, 18), (7, 29), (10, 4)]}
    while day.date() <= datetime(2026, 12, 15).date():
        if day.date() not in silent:
            n = max(3, int(random.gauss(70 if day.weekday() >= 5 else 55, 25)))
            first = A if random.random() < 0.64 else B
            times = sorted(random.choices(range(6 * 60, 25 * 60 + 30), k=n))
            times[0] = min(times)
            who = first
            for i, t in enumerate(times):
                if i and random.random() < 0.45:
                    who = B if who == A else A
                dt = day + timedelta(minutes=t, seconds=random.randint(0, 59))
                m = {"id": mid, "type": "message", "date": dt.isoformat(), "date_unixtime": str(int(dt.timestamp())),
                     "from": who[1], "from_id": who[0], "text": random.choice(LINES[who])}
                r = random.random()
                if r < 0.04:
                    m["photo"] = "photos/x.jpg"; m["text"] = ""
                elif r < 0.06:
                    m["media_type"] = "sticker"; m["sticker_emoji"] = random.choice("❤😘😂🥰🐱"); m["text"] = ""
                elif r < 0.07:
                    m["media_type"] = "voice_message"; m["duration_seconds"] = random.randint(3, 90); m["text"] = ""
                elif r < 0.075:
                    m["media_type"] = "video_message"; m["duration_seconds"] = random.randint(5, 60); m["text"] = ""
                elif r < 0.085:
                    m["forwarded_from"] = "Канал про котиков"; m["text"] = "смешной мем"
                elif r < 0.09:
                    m["text"] = ["смотри ", {"type": "link", "text": "https://example.com"}]
                msgs.append(m)
                mid += 1
            if random.random() < 0.08:
                dt = day + timedelta(hours=21)
                msgs.append({"id": mid, "type": "service", "date": dt.isoformat(), "actor": B[1], "actor_id": B[0],
                             "action": "phone_call", "duration_seconds": random.randint(60, 3000), "text": ""})
                mid += 1
        day += timedelta(days=1)
    msgs.sort(key=lambda m: m["date"])
    json.dump({"name": "Женя", "type": "personal_chat", "id": 1, "messages": msgs},
              open(out, "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{len(msgs)} сообщений → {out}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "demo_result.json")
