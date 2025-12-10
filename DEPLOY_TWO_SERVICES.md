# 🚀 Деплой двух сервисов (Backend + Frontend)

Теперь у нас два отдельных сервиса в Cloud Run - это проще и надёжнее!

## 📦 Структура

- **Backend** (`manager-stats-backend`) - API сервер на Express
- **Frontend** (`manager-stats-frontend`) - Next.js статический сайт

## 🚀 Инструкция по деплою

### 1. Сначала задеплойте Backend:

```bash
./deploy-backend.sh
```

Это создаст сервис `manager-stats-backend` и покажет его URL.

### 2. Потом задеплойте Frontend:

```bash
./deploy-frontend.sh
```

Скрипт автоматически:
- Найдёт URL бэкенда
- Установит его в переменную `NEXT_PUBLIC_API_URL`
- Задеплоит фронтенд

### 3. Готово! 

Откройте URL фронтенда - должно всё работать!

## 📝 Что делает каждый скрипт

### `deploy-backend.sh`:
- Собирает Docker образ из `Dockerfile.backend`
- Деплоит как `manager-stats-backend`
- Настраивает credentials через переменные окружения
- Порт: 8080

### `deploy-frontend.sh`:
- Находит URL бэкенда автоматически
- Собирает Docker образ из `Dockerfile.frontend`
- Устанавливает `NEXT_PUBLIC_API_URL` с URL бэкенда
- Деплоит как `manager-stats-frontend`
- Порт: 8080

## 🔧 Локальное тестирование

### Backend:
```bash
docker build -f Dockerfile.backend -t manager-backend .
docker run -p 8080:8080 manager-backend
```

### Frontend:
```bash
docker build -f Dockerfile.frontend -t manager-frontend .
docker run -p 3000:8080 -e NEXT_PUBLIC_API_URL=http://localhost:8080 manager-frontend
```

## ✅ Преимущества этого подхода

1. **Проще** - каждый сервис независим
2. **Надёжнее** - если один падает, другой работает
3. **Масштабируемость** - можно масштабировать отдельно
4. **Логи** - отдельные логи для каждого сервиса
5. **Обновления** - можно обновлять независимо

## 🔄 Обновление

### Обновить только Backend:
```bash
./deploy-backend.sh
```

### Обновить только Frontend:
```bash
./deploy-frontend.sh
```

## 💰 Стоимость

- Оба сервиса бесплатны в free tier (до 2M запросов/месяц)
- Каждый сервис считается отдельно
- Можно настроить min-instances=0 для экономии

## 🐛 Troubleshooting

### Backend не найден при деплое фронтенда

Убедитесь что сначала задеплоили бэкенд:
```bash
./deploy-backend.sh
```

### API запросы не работают

Проверьте что переменная `NEXT_PUBLIC_API_URL` установлена:
```bash
gcloud run services describe manager-stats-frontend --region us-central1 --format="value(spec.template.spec.containers[0].env)"
```










