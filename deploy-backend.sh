#!/bin/bash

# Настройки
PROJECT_ID="carwash-master"  # Ваш Project ID
SERVICE_NAME="manager-stats-backend"
REGION="us-central1"

echo "🚀 Начинаем деплой Backend в Google Cloud Run..."

# Проверяем, что gcloud настроен
if ! command -v gcloud &> /dev/null; then
    echo "❌ gcloud CLI не установлен. Установите Google Cloud SDK."
    exit 1
fi

# Подготавливаем переменные окружения
ENV_VARS="NODE_ENV=production"

# Подготавливаем credentials для Google Sheets API
if [ -f "credentials.json" ]; then
    echo "📦 Подготавливаю credentials..."
    GOOGLE_CREDENTIALS=$(cat credentials.json | base64 | tr -d '\n')
    ENV_VARS="$ENV_VARS,GOOGLE_CREDENTIALS=$GOOGLE_CREDENTIALS"
    echo "✅ Credentials подготовлены"
else
    echo "⚠️  Файл credentials.json не найден - Google Sheets API может не работать"
fi

# Устанавливаем проект
echo "📋 Устанавливаем проект: $PROJECT_ID"
gcloud config set project $PROJECT_ID

# Включаем необходимые API (если еще не включены)
echo "🔧 Включаем API..."
gcloud services enable cloudbuild.googleapis.com
gcloud services enable run.googleapis.com
gcloud services enable containerregistry.googleapis.com

# Билдим и деплоим
echo "🔨 Билдим Docker образ из Dockerfile.backend..."
gcloud builds submit --config cloudbuild-backend.yaml .

echo "🚀 Деплоим в Cloud Run..."
gcloud run deploy $SERVICE_NAME \
  --image gcr.io/$PROJECT_ID/$SERVICE_NAME \
  --platform managed \
  --region $REGION \
  --allow-unauthenticated \
  --port 8080 \
  --memory 1Gi \
  --cpu 1 \
  --max-instances 1 \
  --timeout 300 \
  --set-env-vars "$ENV_VARS"

echo "✅ Деплой завершен!"

# Ждем немного для завершения деплоя
echo "⏳ Ждем завершения деплоя..."
sleep 10

echo "🌐 URL сервиса:"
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
echo "📊 Тестирование API:"
echo "curl \"\$(gcloud run services describe $SERVICE_NAME --region $REGION --format 'value(status.url)')/api/leads/stats?date=2025-10-27T13:00:00.000Z\""
