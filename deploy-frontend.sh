#!/bin/bash

# Настройки
PROJECT_ID="carwash-master"  # Ваш Project ID
SERVICE_NAME="manager-stats-frontend"
REGION="us-central1"

echo "🚀 Начинаем деплой Frontend в Google Cloud Run..."

# Проверяем, что gcloud настроен
if ! command -v gcloud &> /dev/null; then
    echo "❌ gcloud CLI не установлен. Установите Google Cloud SDK."
    exit 1
fi

# Получаем URL бэкенда
BACKEND_URL=$(gcloud run services describe manager-stats-backend --region $REGION --format 'value(status.url)' 2>/dev/null)
if [ -z "$BACKEND_URL" ]; then
    echo "🔍 Поиск бэкенда в других регионах..."
    for region in us-central1 europe-west1 europe-west12 us-west1; do
        BACKEND_URL=$(gcloud run services describe manager-stats-backend --region $region --format 'value(status.url)' 2>/dev/null)
        if [ ! -z "$BACKEND_URL" ]; then
            echo "✅ Бэкенд найден в регионе $region: $BACKEND_URL"
            break
        fi
    done
fi

if [ -z "$BACKEND_URL" ]; then
    echo "⚠️  Не удалось найти URL бэкенда. Используем дефолтный."
    BACKEND_URL="https://manager-stats-backend-756832582185.us-central1.run.app"
fi

echo "🔗 URL бэкенда: $BACKEND_URL"

# Подготавливаем переменные окружения
ENV_VARS="NODE_ENV=production,NEXT_PUBLIC_API_URL=$BACKEND_URL"

# Устанавливаем проект
echo "📋 Устанавливаем проект: $PROJECT_ID"
gcloud config set project $PROJECT_ID

# Включаем необходимые API (если еще не включены)
echo "🔧 Включаем API..."
gcloud services enable cloudbuild.googleapis.com
gcloud services enable run.googleapis.com
gcloud services enable containerregistry.googleapis.com

# Билдим и деплоим
echo "🔨 Билдим Docker образ из Dockerfile.frontend..."
gcloud builds submit --config cloudbuild-frontend.yaml .

echo "🚀 Деплоим в Cloud Run..."
gcloud run deploy $SERVICE_NAME \
  --image gcr.io/$PROJECT_ID/$SERVICE_NAME \
  --platform managed \
  --region $REGION \
  --allow-unauthenticated \
  --port 8080 \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 1 \
  --max-instances 2 \
  --timeout 60 \
  --execution-environment gen2 \
  --set-env-vars "$ENV_VARS"

echo "✅ Деплой завершен!"

# Ждем немного для завершения деплоя
echo "⏳ Ждем завершения деплоя..."
sleep 10

echo "🌐 URL фронтенда:"
gcloud run services describe $SERVICE_NAME --region $REGION --format 'value(status.url)' || {
  echo "🔍 Поиск сервиса в других регионах..."
  for region in europe-west1 europe-west12 us-west1; do
    echo "Проверяем регион: $region"
    URL=$(gcloud run services describe $SERVICE_NAME --region $region --format 'value(status.url)' 2>/dev/null)
    if [ ! -z "$URL" ]; then
      echo "✅ Найден в регионе $region: $URL"
      break
    fi
  done
}

echo ""
echo "✨ Фронтенд задеплоен!"
echo "📝 Проверьте URL выше для доступа к приложению"
