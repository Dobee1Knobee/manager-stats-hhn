# 🚀 Запуск фронтенда

## Быстрый старт

```bash
cd frontend
npm install  # Уже выполнено
npm run dev
```

Откроется на: http://localhost:3000

## Использование

1. Откройте http://localhost:3000
2. Выберите дату
3. Нажмите "Загрузить статистику"
4. Просматривайте результаты!

## Изменение API URL

Создайте файл `.env.local`:

```bash
NEXT_PUBLIC_API_URL=https://manager-stats-backend-756832582185.us-central1.run.app
```

Или запустите локально backend:

```bash
# В корне проекта
node app.js
# API будет на http://localhost:8080
```

Установите в `.env.local`:
```bash
NEXT_PUBLIC_API_URL=http://localhost:8080
```

## Production

```bash
npm run build
npm start
```


