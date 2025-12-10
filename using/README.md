# parseAndMatchClaims - Функция для анализа заклейменных лидов

## Описание
Функция `parseAndMatchClaims` анализирует данные из Google Sheets и сопоставляет их с заклейменными лидами из базы данных MongoDB.

## Использование

### Синтаксис
```javascript
const parseAndMatchClaims = require('./parse_and_match_claims.js');

await parseAndMatchClaims(searchDate);
```

### Параметры
- `searchDate` (Date) - **Обязательный**. Объект Date в формате UTC, определяющий дату и время для анализа.

### Примеры использования

#### 1. Текущая дата
```javascript
const now = new Date();
await parseAndMatchClaims(now);
```

#### 2. Конкретная дата
```javascript
const specificDate = new Date('2025-10-22T05:00:00.000Z');
await parseAndMatchClaims(specificDate);
```

#### 3. Дата в середине смены
```javascript
const midShift = new Date('2025-10-22T18:00:00.000Z');
await parseAndMatchClaims(midShift);
```

## Логика работы

### Определение смен
- **Команда A**: смена с 13:00 UTC до 03:00 UTC следующего дня
- **Команда B**: смена с 12:00 UTC до 00:00 UTC следующего дня

### Поиск заклейменных лидов
- Если обе смены закончились → ищем за день смены
- Если смены еще идут → ищем за переданную дату

### Сопоставление данных
1. Парсинг данных из Google Sheets для команд A и B
2. Получение заклейменных лидов из MongoDB
3. Сопоставление по `client_id` и числовому ID из телефона (`#cXXXXX`)
4. Поиск не заклейменных лидов в таблицах за прошедшую неделю

## Возвращаемые данные
```javascript
{
  matched: [...],           // Сопоставленные лиды
  unmatched_leads: [...],   // Не заклейменные лиды
  unmatched_claims: [...],  // Заклейменные лиды без данных в таблицах
  found_in_tables: [...],   // Найденные в таблицах за неделю
  summary: {
    total_leads: number,
    total_claims: number,
    matched: number,
    unmatched_leads: number,
    unmatched_claims: number,
    found_in_tables: number
  }
}
```

## Запуск
```bash
# Прямой запуск с примером даты
node parse_and_match_claims.js

# Запуск примеров использования
node example_usage.js
```
