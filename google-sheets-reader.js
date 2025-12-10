// Этап 2: Функция для чтения данных из Google Sheets
const { google } = require('googleapis');

class GoogleSheetsReader {
  constructor() {
    this.sheets = null;
    this.auth = null;
  }

  // Инициализация подключения
  async initialize() {
    try {
      console.log('🔧 Инициализация Google Sheets Reader...');
      
      // Проверяем, есть ли credentials в переменных окружения
      let authOptions;
      if (process.env.GOOGLE_CREDENTIALS) {
        // Используем credentials из переменной окружения (JSON в Base64 или plain text)
        const credentialsJson = process.env.GOOGLE_CREDENTIALS;
        let credentials;
        
        try {
          // Пробуем декодировать из Base64
          credentials = JSON.parse(Buffer.from(credentialsJson, 'base64').toString());
        } catch {
          // Если не Base64, пробуем как обычный JSON
          credentials = JSON.parse(credentialsJson);
        }
        
        authOptions = {
          credentials,
          scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly']
        };
      } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        // Используем путь к файлу
        authOptions = {
          keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS,
          scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly']
        };
      } else {
        // Пробуем использовать credentials.json
        authOptions = {
          keyFile: './credentials.json',
          scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly']
        };
      }
      
      this.auth = new google.auth.GoogleAuth(authOptions);
      const authClient = await this.auth.getClient();
      this.sheets = google.sheets({ 
        version: 'v4', 
        auth: authClient 
      });

      console.log('✅ Google Sheets Reader готов к работе');
      return true;
      
    } catch (error) {
      console.error('❌ Ошибка инициализации:', error.message);
      return false;
    }
  }

  // Экранирование названия листа для Google Sheets API
  // Если название содержит пробелы или специальные символы, оборачиваем в одинарные кавычки
  escapeSheetName(sheetName) {
    // Если название содержит пробелы, апострофы или другие специальные символы
    if (/[\s'!]/.test(sheetName)) {
      // Экранируем апострофы (удваиваем их) и оборачиваем в одинарные кавычки
      const escaped = sheetName.replace(/'/g, "''");
      return `'${escaped}'`;
    }
    return sheetName;
  }

  // Чтение данных из таблицы
  async readSheet(spreadsheetId, range = 'Sheet1!A:Z') {
    try {
      // Если range уже содержит экранированное название, используем как есть
      // Иначе пытаемся экранировать название листа
      let escapedRange = range;
      
      // Проверяем, есть ли в range название листа с диапазоном (формат: SheetName!A:Z)
      const rangeMatch = range.match(/^(.+)!(.+)$/);
      if (rangeMatch) {
        const sheetName = rangeMatch[1];
        const cellRange = rangeMatch[2];
        
        // Если название не экранировано (не начинается с '), экранируем его
        if (!sheetName.startsWith("'")) {
          const escapedSheetName = this.escapeSheetName(sheetName);
          escapedRange = `${escapedSheetName}!${cellRange}`;
        }
      }
      
      console.log(`📊 Читаю данные из таблицы: ${spreadsheetId}`);
      console.log(`📋 Диапазон: ${escapedRange}`);
      
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId: spreadsheetId,
        range: escapedRange,
      });

      const rows = response.data.values;
      
      if (!rows || rows.length === 0) {
        console.log('⚠️ Таблица пуста или не найдена');
        return [];
      }

      console.log(`✅ Получено ${rows.length} строк из таблицы`);
      
      // Выводим первые несколько строк для проверки
      console.log('\n📋 Первые строки таблицы:');
      rows.slice(0, 3).forEach((row, index) => {
        console.log(`Строка ${index + 1}:`, row);
      });

      return rows;
      
    } catch (error) {
      console.error('❌ Ошибка чтения таблицы:', error.message);
      
      if (error.message.includes('Requested entity was not found')) {
        console.log('💡 Возможные причины:');
        console.log('  - Неверный ID таблицы');
        console.log('  - Таблица не существует');
        console.log('  - Нет доступа к таблице');
      }
      
      throw error;
    }
  }

  // Получение информации о таблице
  async getSheetInfo(spreadsheetId) {
    try {
      console.log(`ℹ️ Получаю информацию о таблице: ${spreadsheetId}`);
      
      const response = await this.sheets.spreadsheets.get({
        spreadsheetId: spreadsheetId,
      });

      const sheet = response.data;
      
      console.log('📋 Информация о таблице:');
      console.log(`  - Название: ${sheet.properties.title}`);
      console.log(`  - Количество листов: ${sheet.sheets.length}`);
      
      sheet.sheets.forEach((sheetInfo, index) => {
        console.log(`  - Лист ${index + 1}: ${sheetInfo.properties.title}`);
      });

      return sheet;
      
    } catch (error) {
      console.error('❌ Ошибка получения информации:', error.message);
      throw error;
    }
  }
}

module.exports = GoogleSheetsReader;
