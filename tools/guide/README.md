# Генератор инструкции в картинках

Карточки 1080×1350 для `docs/instrukciya.md`. На скриншотах — только демо-данные приложения и схемы.

```bash
python3 web/build.py          # свежая сборка
node tools/guide/shots.js     # скриншоты интерфейса на демо → tools/guide/shots/
node tools/guide/make.js      # карточки → docs/guide/NN.png
```

`img/` — снимки страницы GitHub и меню Telegram (без переписки). Нужен Playwright.
