# 🚀 Быстрый деплой

## Что сделано:

✅ Dockerfile обновлён - автоматически собирает Next.js фронтенд  
✅ app.js обновлён - отдаёт и API и фронтенд на одном порту  
✅ next.config.js настроен для standalone режима  
✅ deploy.sh готов для деплоя  

## Что делать дальше:

### 1. Локальное тестирование (опционально):

```bash
# Соберите Docker образ
docker build -t manager-stats .

# Запустите контейнер
docker run -p 8080:8080 manager-stats

# Откройте http://localhost:8080
```

### 2. Деплой на Google Cloud Run:

```bash
# Убедитесь что credentials.json есть в корне проекта
# Запустите деплой
./deploy.sh
```

### 3. После деплоя:

- Откройте URL который покажет скрипт
- Фронтенд должен загрузиться автоматически
- API доступно на `/api/leads/stats`

## ⚠️ Важно:

1. **credentials.json** должен быть в корне проекта (уже в .gitignore)
2. При деплое Dockerfile автоматически:
   - Установит зависимости бэкенда
   - Установит зависимости фронтенда
   - Соберёт Next.js приложение
   - Запустит сервер

3. Если что-то не работает, проверьте логи:
```bash
gcloud run services logs read manager-stats-backend
```

## 📝 Файлы изменены:

- `Dockerfile` - добавлена сборка фронтенда
- `app.js` - добавлена отдача статики Next.js
- `frontend/next.config.js` - включён standalone режим
- `DEPLOY.md` - обновлена документация
- `.dockerignore` - создан для оптимизации










