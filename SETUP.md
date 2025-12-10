# 📊 Manager Stats API - Инструкция по настройке

## ✅ Что уже готово

1. **API endpoint**: `GET /api/leads/stats?date=YYYY-MM-DD`
2. **Фронтенд**: Красивая веб-страница для отображения статистики
3. **Интеграция**: Использует существующую логику `parseAndMatchClaims`

## 🚀 Как запустить

```bash
# Запуск сервера
npm start

# Открыть в браузере
open http://localhost:8080
```

## 📋 Что показывает API

### Общая статистика:
- **Общее количество лидов** - занесено в таблицы
- **Сопоставлено** - заклейменные и в таблице
- **Не заклейменные** - в таблице, но не заклейменные
- **Заклейменные без таблицы** - заклейменные, но не в таблице
- **Найдено за неделю** - не заклейменные в таблицах за неделю

### По менеджерам:
- Статистика каждого менеджера
- Список заклейменных лидов
- Команда (A или B)

### Детали:
- Не заклейменные лиды
- Лиды, найденные в таблицах за прошедшую неделю

## ⚙️ Настройка для реальных данных

### 1. Google Sheets API

Для работы с реальными данными нужен файл `credentials.json`:

1. Перейди в [Google Cloud Console](https://console.cloud.google.com/)
2. Создай новый проект или выбери существующий
3. Включи Google Sheets API
4. Создай Service Account
5. Скачай JSON ключ и сохрани как `credentials.json` в корне проекта

### 2. MongoDB

Убедись, что MongoDB запущена и доступна по настройкам в `using/manager-utils.js`

### 3. Переключение на реальные данные

В файле `app.js` замени:

```javascript
// Временно используем мок для тестирования
const parseAndMatchClaims = require('./mock_parse_and_match_claims.js');
// const parseAndMatchClaims = require('./using/parse_and_match_claims.js');
```

На:

```javascript
const parseAndMatchClaims = require('./using/parse_and_match_claims.js');
```

## 🔧 Структура API ответа

```json
{
  "date": "2025-10-25",
  "summary": {
    "total_leads": 4,
    "total_claims": 3,
    "matched": 2,
    "unmatched_leads": 2,
    "unmatched_claims": 1,
    "found_in_tables": 1
  },
  "by_manager": {
    "manager_001": {
      "manager_id": "manager_001",
      "team": "A",
      "claimed_and_in_table": 1,
      "claimed_and_in_table_leads": [...]
    }
  },
  "unmatched_leads": [...],
  "unmatched_claims": [...],
  "found_in_tables": [...],
  "unclaimed_leads": [...]
}
```

## 🎯 Использование

1. Открой http://localhost:8080
2. Выбери дату
3. Нажми "Загрузить статистику"
4. Изучай результаты!

## 🐛 Отладка

Если что-то не работает:

1. Проверь логи сервера в консоли
2. Убедись, что MongoDB запущена
3. Проверь наличие `credentials.json` для Google Sheets
4. Проверь доступность Google Sheets таблиц

## 📝 Примечания

- API работает с UTC временем
- Логика смен команд A и B уже интегрирована
- Фронтенд адаптивный и работает на мобильных устройствах
- Все данные обновляются в реальном времени
