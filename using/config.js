// Конфигурация для подключения к MongoDB
const config = {
  // Замените на вашу строку подключения к MongoDB
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb+srv://Devteam:779DzaWHURdNgjJD@cluster0.qsf14.mongodb.net/tvmount',
  
  // Google Sheets API
  GOOGLE_SHEETS_ID: process.env.GOOGLE_SHEETS_ID || '1sI9iI7sKj9NajoLdKEl95xJzrNpDK9hWyHJJOh-1NE4',
  SHEETS_RANGE: process.env.SHEETS_RANGE || 'November \'25!A:Z',
  GOOGLE_CREDENTIALS_FILE: process.env.GOOGLE_CREDENTIALS_FILE || './credentials.json',
  
  // Bot Configuration
  BOT_RUN_INTERVAL: process.env.BOT_RUN_INTERVAL || 3600000
};

module.exports = config;
