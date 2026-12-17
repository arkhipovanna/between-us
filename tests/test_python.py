"""Тесты Python-версии: python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "python"))
import tg_recap  # noqa: E402

# те же примеры, что в tests/core.test.js — классификаторы должны совпадать
CASES = {
    "я тебя люблю": "love", "Люблю тебя!": "love", "люблю тебя очень": "love", "обожаю тебя": "love",
    "Я не люблю это": "negated", "я тебя не люблю": "negated", "Люблю пиццу": "other",
    "люблю гулять по вечерам": "other", "люблю ли я тебя": "ambiguous", "кажется, я тебя люблю": "ambiguous",
    "ты меня любишь?": None, "i love you": "love", "i don't love you": "negated", "I love pizza": None,
}


class LoveTest(unittest.TestCase):
    def test_cases(self):
        for text, kind in CASES.items():
            with self.subTest(text=text):
                self.assertEqual(tg_recap.classify_love(text)["kind"], kind)


class TimezoneTest(unittest.TestCase):
    def test_unixtime(self):
        chat = {"messages": [{"id": 1, "type": "message", "date": "2026-03-01T23:30:00",
                              "date_unixtime": "1772407800", "from": "А", "from_id": "u1", "text": "ночь"}]}
        a, _ = tg_recap.parse_messages(chat, 0, {})
        b, _ = tg_recap.parse_messages(chat, 0, {}, "Europe/Moscow")
        self.assertEqual((b[0].day - a[0].day).days, 1)


if __name__ == "__main__":
    unittest.main()
