const express = require('express');
const dump = require('./using/dump.js');
const app = express();
const PORT = 8080;
// Смены команд (для справки, не используются в коде)
// Команда A (team1): с 17:00 МСК до 07:00 МСК следующего дня = с 14:00 UTC до 04:00 UTC следующего дня
const team1ShiftStart = 14; // UTC
const team1ShiftEnd = 4; // UTC следующего дня
// Команда B (team2): с 16:00 МСК до 04:00 МСК следующего дня = с 13:00 UTC до 01:00 UTC следующего дня
const team2ShiftStart = 13; // UTC
const team2ShiftEnd = 1; // UTC следующего дня

// Разрешенные origins для CORS
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
  'https://manager-stats-frontend-nzovb5rjaq-uc.a.run.app'
];

// CORS middleware - должен быть ДО маршрутов
app.use((req, res, next) => {
  const origin = req.headers.origin;
  
  // Проверяем, разрешен ли origin
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (!origin) {
    // Если нет origin (например, прямой запрос), разрешаем
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else {
    // Для отладки - в продакшене лучше не разрешать неизвестные origins
    console.log(`⚠️ Запрос с неразрешенного origin: ${origin}`);
    res.setHeader('Access-Control-Allow-Origin', origin); // Временно разрешаем для отладки
  }
  
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400'); // 24 часа
  
  // Обработка preflight запросов
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  
  next();
});

// Базовый маршрут
app.get('/', (req, res) => {
  res.send('Сервер работает на порту 8080!');
});

app.get('/api/leads/stats', async (req, res) => {
  try {
    const date = new Date(req.query.date);
    
    if (!date || isNaN(date.getTime())) {
      return res.status(400).json({error: 'Invalid date parameter'});
    }
    
    const stats = await dump(date);
    return res.json(stats);
  } catch(error) {
    console.error('❌ Ошибка при обработке запроса:', error);
    return res.status(500).json({error: 'Internal server error', message: error.message});
  }
});

// Запуск сервера
app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});
