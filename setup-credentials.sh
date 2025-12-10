#!/bin/bash

echo "🔐 Настройка credentials для Google Sheets API"
echo ""
echo "Этот скрипт поможет настроить GOOGLE_CREDENTIALS для Cloud Run"
echo ""

# Проверяем наличие credentials.json
if [ ! -f "credentials.json" ]; then
    echo "❌ Файл credentials.json не найден!"
    echo ""
    echo "Создайте файл credentials.json в корне проекта"
    exit 1
fi

echo "✅ Найден файл credentials.json"
echo ""
echo "Выберите метод:"
echo "1. Закодировать credentials в Base64 (для переменной окружения)"
echo "2. Скопировать credentials.json в Docker образ"
echo ""
read -p "Выберите вариант (1 или 2): " choice

case $choice in
    1)
        echo ""
        echo "📦 Кодирую credentials в Base64..."
        CREDENTIALS_BASE64=$(cat credentials.json | base64)
        echo ""
        echo "✅ Готово! Добавьте эту строку в deploy.sh:"
        echo ""
        echo "--set-env-vars \"NODE_ENV=production,GOOGLE_CREDENTIALS=$CREDENTIALS_BASE64\""
        echo ""
        ;;
    2)
        echo ""
        echo "✅ Просто добавьте credentials.json в репозиторий"
        echo "Он будет включен в Docker образ"
        echo ""
        echo "⚠️  ВНИМАНИЕ: Не добавляйте credentials.json в .gitignore!"
        echo ""
        read -p "Продолжить и обновить .gitignore? (y/n) " confirm
        if [ "$confirm" = "y" ]; then
            # Удаляем credentials.json из .gitignore
            sed -i.bak '/credentials\.json/d' .gitignore
            echo "✅ Обновил .gitignore"
            echo ""
            echo "Теперь credentials.json будет включен в Docker образ"
        fi
        ;;
    *)
        echo "❌ Неверный выбор"
        exit 1
        ;;
esac

echo ""
echo "🎉 Настройка завершена!"
echo ""
echo "Следующие шаги:"
echo "1. Запустите: ./deploy.sh"
echo "2. Если выбрали вариант 1, обновите deploy.sh и добавьте переменную окружения"
echo "3. Если выбрали вариант 2, credentials.json будет в образе"










