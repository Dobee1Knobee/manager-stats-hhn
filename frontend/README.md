# Manager Stats Frontend

Фронтенд для просмотра статистики лидов.

## Установка

```bash
cd frontend
npm install
```

## Запуск

### Локальная разработка
```bash
npm run dev
```

Откроется на http://localhost:3000

### Production build
```bash
npm run build
npm start
```

## Настройка API URL

Создайте файл `.env.local`:
```
NEXT_PUBLIC_API_URL=https://manager-stats-backend-756832582185.us-central1.run.app
```

## Деплой

### Deploy на Vercel

1. Установите Vercel CLI: `npm i -g vercel`
2. Запустите: `vercel`
3. Настройте environment variable `NEXT_PUBLIC_API_URL`

### Deploy как Docker контейнер

Создайте `Dockerfile`:
```dockerfile
FROM node:18
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```


