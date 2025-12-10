# Деплой Manager Stats (Backend + Frontend) на Google Cloud Run

## 📋 Требования

- Установлен [Google Cloud SDK](https://cloud.google.com/sdk/docs/install)
- Настроен проект в Google Cloud
- Есть доступ к MongoDB
- Есть файл `credentials.json` для Google Sheets API
- Установлен Docker (для локального тестирования)

## 🚀 Инструкция по деплою

### 1. Настройте переменные в `deploy.sh`

Откройте файл `deploy.sh` и измените если нужно:
- `PROJECT_ID="carwash-master"` - ваш Project ID
- `SERVICE_NAME="manager-stats-backend"` - имя сервиса
- `REGION="us-central1"` - регион

### 2. Настройте переменные окружения (опционально)

Если нужно изменить MongoDB URI или другие настройки, добавьте в `deploy.sh` после `--set-env-vars`:

```bash
--set-env-vars "NODE_ENV=production,MONGODB_URI=your-mongodb-uri,GOOGLE_SHEETS_ID=your-sheets-id"
```

### 3. Добавьте credentials.json

Убедитесь, что файл `credentials.json` (для Google Sheets API) добавлен в корень проекта.

### 4. Запустите деплой

```bash
./deploy.sh
```

Или если нужны права:

```bash
bash deploy.sh
```

⚠️ **ВАЖНО**: Dockerfile автоматически соберёт Next.js фронтенд при деплое!

### 5. Проверьте деплой

После успешного деплоя скрипт покажет URL вашего сервиса.

Пример:
```
🌐 URL сервиса:
https://manager-stats-backend-xxxxx-xx.a.run.app
```

Откройте URL в браузере - должна загрузиться фронтенд страница!

## 📊 Endpoints

После деплоя доступны:

- `GET /` - Фронтенд (Next.js приложение)
- `GET /api/leads/stats?date=2025-10-27T13:00:00.000Z` - API для получения статистики

### Пример использования API:

```bash
curl "https://your-service-url.run.app/api/leads/stats?date=2025-10-27T13:00:00.000Z"
```

## 🐳 Локальная разработка с Docker

### Сборка Docker образа:

```bash
docker build -t manager-stats .
```

### Запуск контейнера:

```bash
docker run -p 8080:8080 \
  -e MONGODB_URI="your-mongodb-uri" \
  -v $(pwd)/credentials.json:/app/credentials.json \
  manager-stats
```

Откройте `http://localhost:8080` в браузере.

## 🔧 Локальная разработка без Docker

### Backend:

```bash
npm install
node app.js
```

### Frontend (в отдельном терминале):

```bash
cd frontend
npm install
npm run dev
```

Frontend будет на `http://localhost:3000`, backend на `http://localhost:8080`.

### Production сборка фронтенда:

```bash
cd frontend
npm install
npm run build
cd ..
node app.js
```

Теперь фронтенд будет отдаваться через Express на `http://localhost:8080`.

## 📝 Примечания

- **Dockerfile** автоматически:
  1. Устанавливает зависимости бэкенда
  2. Устанавливает и собирает Next.js фронтенд
  3. Настраивает сервер для отдачи и API и фронтенда

- **Минимальная конфигурация**: 1 CPU, 1 GB памяти
- **Таймаут запросов**: 300 секунд
- **Максимум инстансов**: 1 (можно увеличить в deploy.sh)
- **Деплой автоматически включает API**: Cloud Build, Cloud Run, Container Registry

## 🐛 Troubleshooting

### Ошибка при деплое

Если возникает ошибка, проверьте:
1. Настроен ли проект в gcloud: `gcloud config list`
2. Включены ли необходимые API: `gcloud services list`
3. Правильный ли PROJECT_ID
4. Есть ли файл `credentials.json`

### Фронтенд не работает после деплоя

1. Проверьте логи: `gcloud run services logs read manager-stats-backend`
2. Убедитесь что Next.js собрался в Docker
3. Проверьте что порт 8080 открыт

### Локальный Docker билд не работает

```bash
# Очистите кеш Docker
docker system prune -a

# Пересоберите
docker build --no-cache -t manager-stats .
```

## 🔐 Безопасность

⚠️ **ВАЖНО**: Не коммитьте `credentials.json` в git! Файл уже в `.gitignore`.

Для production рекомендуется использовать [Secret Manager](https://cloud.google.com/secret-manager) вместо переменных окружения.

