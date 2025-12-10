# 🔍 Отладка деплоя

## Проблема: Контейнер не запускается

Если видите ошибку:
```
The user-provided container failed to start and listen on the port
```

## Шаги для диагностики:

### 1. Проверьте логи

```bash
gcloud run services logs read manager-stats-backend --limit 50
```

### 2. Протестируйте локально с Docker

```bash
# Соберите образ
docker build -t manager-stats .

# Запустите с просмотром логов
docker run -p 8080:8080 manager-stats
```

### 3. Упрощенная версия без фронтенда (для теста)

Если проблема в сборке Next.js, временно отключите фронтенд:

**Временный Dockerfile (только бэкенд):**

```dockerfile
FROM node:18
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY using/ ./using/
COPY app.js ./
COPY credentials.json* ./
EXPOSE 8080
ENV NODE_ENV=production
ENV PORT=8080
CMD ["node", "app.js"]
```

### 4. Проверьте что сервер слушает правильный порт

В app.js используется:
```javascript
const PORT = process.env.PORT || 8080;
app.listen(PORT, '0.0.0.0', ...)
```

Это правильно для Cloud Run.

### 5. Что проверить:

1. ✅ `credentials.json` есть в проекте
2. ✅ Все зависимости установлены
3. ✅ Сервер запускается на порту из переменной PORT
4. ✅ Health check endpoint работает: `/health`

### 6. Быстрый фикс - только API без фронтенда

Если нужно быстро задеплоить только API:

1. Используйте упрощенный Dockerfile выше
2. Деплойте:
```bash
./deploy.sh
```
3. Фронтенд можно добавить позже

### 7. Если всё равно не работает

Добавьте больше логов в app.js:

```javascript
console.log('Starting server...');
console.log('PORT:', process.env.PORT || 8080);
console.log('NODE_ENV:', process.env.NODE_ENV);

app.listen(PORT, '0.0.0.0', () => {
  console.log('✅ Server started successfully!');
});
```










