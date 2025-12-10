# 🎨 Фронтенд Manager Stats

Современный React фронтенд на Next.js + Bootstrap для просмотра статистики лидов.

## 📁 Структура

```
manager_stats_hhn/
├── frontend/           # Next.js приложение
│   ├── pages/          # Страницы Next.js
│   │   ├── _app.js     # Bootstrap CSS
│   │   └── index.js     # Главная страница
│   ├── package.json
│   └── next.config.js
├── app.js              # Backend API
└── deploy.sh          # Скрипт деплоя
```

## 🚀 Быстрый старт

### 1. Установка зависимостей

```bash
cd frontend
npm install
```

### 2. Создайте `.env.local` (опционально)

Если хотите использовать свой API URL:

```bash
cp .env.example .env.local
# Отредактируйте .env.local если нужно
```

### 3. Запустите dev сервер

```bash
npm run dev
```

Откроется на: http://localhost:3000

## 🎯 Функционал

- ✅ **Выбор даты** - Выберите любую прошедшую дату
- ✅ **Автоматический расчет** - Дата + 1 день, время 9:00 UTC
- ✅ **Статистика** - Красивые карточки с основными метриками
- ✅ **Дубликаты** - Показывает дубликаты по телефону
- ✅ **Детальные данные** - Таблицы с заклейменными и незаклейменными лидами
- ✅ **Responsive** - Работает на всех устройствах

## 📊 API

Фронтенд обращается к:
```
GET /api/leads/stats?date=2025-10-28T09:00:00.000Z
```

Где `date` формируется так:
- Выбранная дата: 27 октября
- Дата для запроса: 28 октября, 9:00 UTC

## 🏗️ Production Build

### Build для production:

```bash
npm run build
npm start
```

### Deploy на Vercel (рекомендуется):

```bash
npm i -g vercel
cd frontend
vercel
```

### Deploy как Docker контейнер:

Создайте `Dockerfile` в корне проекта:

```dockerfile
FROM node:18
WORKDIR /app
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

## 🎨 Технологии

- **Next.js 14** - React framework
- **Bootstrap 5** - CSS framework
- **React Bootstrap** - Компоненты Bootstrap для React
- **Responsive Design** - Адаптивная верстка

## 📝 Примечания

- Фронтенд запускается на порту 3000
- Backend запускается на порту 8080
- В production они могут быть на разных доменах










