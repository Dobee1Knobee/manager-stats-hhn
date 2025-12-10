# 📊 Manager Stats HHN

Система для отслеживания статистики лидов менеджеров.

## 🏗️ Архитектура

- **Backend** - Node.js + Express API (порт 8080)
- **Frontend** - Next.js + Bootstrap (порт 3000)
- **База данных** - MongoDB
- **Google Sheets** - Источник данных

## 🚀 Быстрый старт

### Backend

```bash
# Установка зависимостей
npm install

# Запуск сервера
node app.js
```

Backend будет доступен на http://localhost:8080

### Frontend

```bash
# Переход в директорию фронтенда
cd frontend

# Установка зависимостей
npm install

# Запуск dev сервера
npm run dev
```

Frontend будет доступен на http://localhost:3000

## 📡 API Endpoints

### GET /api/leads/stats

Получить статистику по лидам за определенную дату.

**Параметры:**
- `date` - Дата в формате ISO (например: `2025-10-27T13:00:00.000Z`)

**Ответ:**
```json
{
  "formatted_output": {
    "claimed_and_entered": [...],
    "claimed_but_not_entered": [...],
    "entered_but_not_claimed": [...],
    "duplicates": [...],
    "phone_duplicates": [...],
    "stats": {
      "claimed_and_entered_count": 106,
      "claimed_but_not_entered_count": 23,
      "entered_but_not_claimed_count": 10,
      "total_in_sheets": 116,
      "total_claimed": 173,
      ...
    }
  }
}
```

## 🌐 Деплой

### Backend (Cloud Run)

```bash
./deploy.sh
```

Сервис будет доступен на: https://manager-stats-backend-756832582185.us-central1.run.app

### Frontend (опционально)

#### Vercel (рекомендуется):
```bash
cd frontend
npm i -g vercel
vercel
```

#### Docker:
```bash
docker build -t manager-stats-frontend -f Dockerfile.frontend .
docker run -p 3000:3000 manager-stats-frontend
```

## 📁 Структура проекта

```
manager_stats_hhn/
├── app.js                    # Express сервер
├── google-sheets-reader.js  # Чтение Google Sheets
├── using/
│   ├── dump.js              # Основная логика обработки
│   ├── config.js            # Конфигурация
│   ├── manager-utils.js     # Утилиты для менеджеров
│   ├── sheets-data-parser.js # Парсер данных
│   └── User.Model.js        # Mongoose модель
├── frontend/                 # Next.js приложение
│   ├── pages/               # Страницы
│   ├── package.json
│   └── next.config.js
├── deploy.sh                # Скрипт деплоя
├── Dockerfile               # Docker для backend
└── DEPLOY.md                 # Инструкция по деплою
```

## 🔑 Переменные окружения

Создайте `.env.local` в корне для локальной разработки:

```bash
MONGODB_URI=mongodb+srv://...
NODE_ENV=development
```

Или используйте `using/config.js` для дефолтных значений.

## 📚 Документация

- [DEPLOY.md](DEPLOY.md) - Инструкция по деплою Backend
- [FRONTEND_SETUP.md](FRONTEND_SETUP.md) - Настройка Frontend
- [using/README.md](using/README.md) - Детальная документация по логике

## 🤝 Разработка

### Локальная разработка полного стека:

```bash
# Terminal 1 - Backend
npm start

# Terminal 2 - Frontend
cd frontend && npm run dev
```

Откройте http://localhost:3000

## 🧪 Тестирование

### Test API локально:
```bash
curl "http://localhost:8080/api/leads/stats?date=2025-10-27T13:00:00.000Z"
```

### Test API на Cloud Run:
```bash
curl "https://manager-stats-backend-756832582185.us-central1.run.app/api/leads/stats?date=2025-10-27T13:00:00.000Z"
```

## 📝 Лицензия

ISC


