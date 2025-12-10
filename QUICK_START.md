# 🚀 Быстрый старт - Два сервиса

## ✅ Что настроено:

1. **Backend** - отдельный Dockerfile и deploy скрипт
2. **Frontend** - отдельный Dockerfile и deploy скрипт  
3. Автоматическая настройка связи между ними

## 📝 Шаги деплоя:

### 1. Деплой Backend:
```bash
./deploy-backend.sh
```

Дождётесь когда покажет:
```
🌐 Backend URL: https://manager-stats-backend-xxx.run.app
```

### 2. Деплой Frontend:
```bash
./deploy-frontend.sh
```

Скрипт автоматически:
- Найдёт URL бэкенда
- Установит его в `NEXT_PUBLIC_API_URL`
- Задеплоит фронтенд

Вы увидите:
```
🌐 Frontend URL: https://manager-stats-frontend-xxx.run.app
🎉 Откройте URL в браузере!
```

## ✅ Готово!

Откройте Frontend URL - всё должно работать!

## 🔄 Обновление:

### Обновить только Backend:
```bash
./deploy-backend.sh
```

### Обновить только Frontend:
```bash
./deploy-frontend.sh
```

## 🐛 Если что-то не работает:

### Проверить логи Backend:
```bash
gcloud run services logs read manager-stats-backend --limit 50
```

### Проверить логи Frontend:
```bash
gcloud run services logs read manager-stats-frontend --limit 50
```

### Проверить переменные Frontend:
```bash
gcloud run services describe manager-stats-frontend --region us-central1 --format="value(spec.template.spec.containers[0].env)"
```

Должна быть переменная `NEXT_PUBLIC_API_URL` с URL бэкенда.










