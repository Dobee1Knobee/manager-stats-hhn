// Этап 3: Парсер данных из Google Sheets
const GoogleSheetsReader = require('../google-sheets-reader.js');

class SheetsDataParser {
  constructor() {
    this.reader = new GoogleSheetsReader();
  }

  // Инициализация
  async initialize() {
    return await this.reader.initialize();
  }

  // Извлечение даты и месяца из ID лида (формат: MB2210044)
  extractDateFromLeadId(leadId) {
    if (!leadId || typeof leadId !== 'string') {
      return null;
    }
    
    // Если это "не указан клиент айди" + leadId, извлекаем leadId
    if (leadId.startsWith('не указан клиент айди')) {
      const parts = leadId.split(' ');
      const actualLeadId = parts[parts.length - 1]; // Последняя часть - это leadId
      
      // Убираем символы # если есть
      const cleanId = actualLeadId.replace('#', '');
      
      // Проверяем формат: LA2111001, GC2111001 или B2111001
      let match = cleanId.match(/^[A-Z][A-Z](\d{2})(\d{2})\d{3}$/); // LA2111001 или GC2111001
      if (!match) {
        match = cleanId.match(/^[A-Z](\d{2})(\d{2})\d{3}$/); // B2111001
      }
      
      if (match) {
        const day = parseInt(match[1], 10);
        const month = parseInt(match[2], 10);
        const hasTwoLetters = cleanId.match(/^[A-Z]{2}(\d{2})(\d{2})\d{3}$/) !== null;
        return { day, month, leadId: cleanId, hasClientId: false, hasManagerPrefix: hasTwoLetters };
      }
      
      return null;
    }
    
    // Если это "не указан префикс менеджера" + leadId
    if (leadId.startsWith('не указан префикс менеджера')) {
      const parts = leadId.split(' ');
      const actualLeadId = parts[parts.length - 1];
      
      const cleanId = actualLeadId.replace('#', '');
      const match = cleanId.match(/^[A-Z](\d{2})(\d{2})\d{3}$/);
      
      if (match) {
        const day = parseInt(match[1], 10);
        const month = parseInt(match[2], 10);
        return { day, month, leadId: cleanId, hasClientId: true, hasManagerPrefix: false };
      }
      
      return null;
    }
    
    // Если это "не указан клиент айди и префикс менеджера" + leadId
    if (leadId.startsWith('не указан клиент айди и префикс менеджера')) {
      const parts = leadId.split(' ');
      const actualLeadId = parts[parts.length - 1];
      
      const cleanId = actualLeadId.replace('#', '');
      const match = cleanId.match(/^[A-Z](\d{2})(\d{2})\d{3}$/);
      
      if (match) {
        const day = parseInt(match[1], 10);
        const month = parseInt(match[2], 10);
        return { day, month, leadId: cleanId, hasClientId: false, hasManagerPrefix: false };
      }
      
      return null;
    }
    
    // Убираем символы # если есть
    const cleanId = leadId.replace('#', '');
    
    // Проверяем различные форматы:
    // 1. LA2111001 - 1 буква manager (L) + 1 буква team (A) + 2 цифры дня (21) + 2 цифры месяца (11) + 3 цифры номера (001)
    // 2. GC2111001 - 2 буквы manager_id (GC) + 2 цифры дня (21) + 2 цифры месяца (11) + 3 цифры номера (001)
    // 3. B2111001 - 1 буква manager_id (B) + 2 цифры дня (21) + 2 цифры месяца (11) + 3 цифры номера (001)
    
    let match = cleanId.match(/^[A-Z][A-Z](\d{2})(\d{2})\d{3}$/); // LA2111001 или GC2111001
    if (!match) {
      match = cleanId.match(/^[A-Z](\d{2})(\d{2})\d{3}$/); // B2111001
    }
    
    if (match) {
      const day = parseInt(match[1], 10);
      const month = parseInt(match[2], 10);
      // Проверяем, это формат с 2 буквами (может быть manager+team или manager_id из 2 букв)
      const hasTwoLetters = cleanId.match(/^[A-Z]{2}(\d{2})(\d{2})\d{3}$/) !== null;
      return { day, month, leadId: cleanId, hasClientId: true, hasManagerPrefix: hasTwoLetters };
    }
    
    return null;
  }

  // Фильтрация данных по дате и месяцу
  filterByDate(parsedData, targetDay, targetMonth) {
    if (!targetDay || !targetMonth) {
      console.log('⚠️ Не указаны день и месяц для фильтрации');
      return parsedData;
    }
    
    let skippedNoDate = 0;
    let skippedWrongDate = 0;
    const examplesSkipped = [];
    
    const filteredData = parsedData.filter(lead => {
      const dateInfo = this.extractDateFromLeadId(lead.client_id);
      
      if (!dateInfo) {
        skippedNoDate++;
        if (examplesSkipped.length < 5) {
          examplesSkipped.push({ client_id: lead.client_id, reason: 'не распознан формат даты' });
        }
        return false; // Пропускаем лиды с некорректным форматом ID
      }
      
      const matchesDate = dateInfo.day === parseInt(targetDay, 10) && 
             dateInfo.month === parseInt(targetMonth, 10);
      
      if (!matchesDate) {
        skippedWrongDate++;
        if (examplesSkipped.length < 5) {
          examplesSkipped.push({ 
            client_id: lead.client_id, 
            reason: `дата ${dateInfo.day}.${dateInfo.month} не совпадает с ${targetDay}.${targetMonth}` 
          });
        }
      }
      
      return matchesDate;
    });
    
    console.log(`📅 Фильтрация по дате ${targetDay}.${targetMonth}: ${filteredData.length} из ${parsedData.length} лидов`);
    console.log(`   Пропущено без даты: ${skippedNoDate}, с другой датой: ${skippedWrongDate}`);
    if (examplesSkipped.length > 0) {
      console.log(`   Примеры пропущенных:`, examplesSkipped);
    }
    
    return filteredData;
  }

  // Парсинг данных из таблицы
  async parseSheetData(spreadsheetId, sheetName = 'November \'25', day, month) {
    try {
      console.log(`📊 Парсинг данных из листа "${sheetName}"...`);
      
      // Читаем данные из таблицы
      const rawData = await this.reader.readSheet(spreadsheetId, `${sheetName}!A:Z`);
      
      if (rawData.length === 0) {
        console.log('⚠️ Нет данных для парсинга');
        return [];
      }

      // Предполагаем, что первая строка - заголовки
      const headers = rawData[0];
      console.log('📋 Заголовки таблицы:', headers);

      // Парсим данные
      const parsedData = [];
      let skippedEmpty = 0;
      let skippedNoData = 0;
      let skippedNoDate = 0;
      
      for (let i = 1; i < rawData.length; i++) {
        const row = rawData[i];
        
        // Пропускаем пустые строки
        if (this.isEmptyRow(row)) {
          skippedEmpty++;
          continue;
        }

        // Создаем объект из строки
        const rowData = this.createRowObject(headers, row, i + 1);
        
        if (rowData) {
          parsedData.push(rowData);
        } else {
          skippedNoData++;
        }
      }

      console.log(`✅ Парсинг завершен. Обработано ${parsedData.length} записей`);
      console.log(`   Пропущено пустых строк: ${skippedEmpty}`);
      console.log(`   Пропущено строк без минимальных данных: ${skippedNoData}`);
      
      // Фильтруем по дате и месяцу если указаны
      const filteredData = this.filterByDate(parsedData, day, month);
      
      // Показываем примеры отфильтрованных данных
      console.log('🔍 Отладка: filteredData.length =', filteredData.length);
      if (filteredData.length > 0) {
        console.log('\n📋 Примеры отфильтрованных данных: ');
        console.log(filteredData.length);
        
        filteredData.slice(0, 3).forEach((item, index) => {
        console.log(`Запись ${index + 1}:`, {
          client_id: item.client_id,
          статус: item.статус_заказа,
          клиент: item.имя_клиента,
          телефон: item.телефон,
          мастер: item.мастер
        });
        });
      }

      return filteredData;
      
    } catch (error) {
      console.error('❌ Ошибка парсинга:', error.message);
      throw error;
    }
  }

  // Проверка на пустую строку
  isEmptyRow(row) {
    return !row || row.every(cell => !cell || cell.toString().trim() === '');
  }

  // Создание объекта из строки
  createRowObject(headers, row, rowNumber) {
    try {
      const rowData = {
        rowNumber: rowNumber,
        rawData: row
      };

      // Маппинг заголовков на поля
      headers.forEach((header, index) => {
        if (header && header.trim()) {
          const value = row[index] || '';
          
          // Нормализуем название поля
          const fieldName = this.normalizeFieldName(header);
          rowData[fieldName] = value.toString().trim();
        }
      });

      // Извлекаем client_id из данных
      // row[3] - это lead_id (LA2111001, MB2111002 и т.д.)
      rowData.client_id = this.extractClientId(row);
      
      // Извлекаем телефон из row[7] (client_id в формате #c72554)
      // Если телефон не найден в нормализованных полях, ищем в row[7]
      if (!rowData.телефон || rowData.телефон.trim() === '') {
        if (row[7] && typeof row[7] === 'string' && row[7].trim()) {
          const phoneValue = row[7].trim();
          // Проверяем, что это формат #c{число}
          if (phoneValue.match(/^#c\d+$/)) {
            rowData.телефон = phoneValue;
          }
        }
      }

      // Проверяем, есть ли минимально необходимые данные
      if (this.hasMinimumData(rowData)) {
        return rowData;
      }

      return null;
      
    } catch (error) {
      console.error(`❌ Ошибка обработки строки ${rowNumber}:`, error.message);
      return null;
    }
  }

  // Извлечение client_id из строки
  // client_id - это lead_id из row[3] (LA2111001, MB2111002 и т.д.)
  // Это используется для идентификации лида и извлечения даты
  extractClientId(row) {
    // lead_id находится в позиции 3 (столбец D)
    if (row[3] && typeof row[3] === 'string' && row[3].trim()) {
      const leadId = row[3].trim();
      
      // Проверяем формат lead_id
      // Формат может быть: LA2111001 (2 буквы manager + 1 буква team + дата + номер)
      // или GC2111001 (2 буквы manager_id + дата + номер)
      // или B2111001 (1 буква manager_id + дата + номер)
      
      // Проверяем, есть ли префикс менеджера (2 буквы в начале)
      const hasTwoLetterPrefix = leadId.match(/^[A-Z]{2}\d{2}\d{2}\d{3}$/) !== null;
      // Проверяем, есть ли формат с командой (LA2111001 - 1 буква manager + 1 буква team)
      const hasTeamLetter = leadId.match(/^[A-Z][A-Z]\d{2}\d{2}\d{3}$/) !== null && !hasTwoLetterPrefix;
      // Проверяем, есть ли одна буква в начале
      const hasOneLetterPrefix = leadId.match(/^[A-Z]\d{2}\d{2}\d{3}$/) !== null;
      
      if (hasTwoLetterPrefix || hasTeamLetter || hasOneLetterPrefix) {
        return leadId; // Есть leadId с префиксом менеджера
      } else {
        // Проверяем, есть ли хотя бы формат с датой
        if (leadId.match(/^\d{2}\d{2}\d{3}$/)) {
          return `не указан префикс менеджера ${leadId}`;
        }
        return `не указан клиент айди и префикс менеджера ${leadId}`;
      }
    }
    
    return 'не указан клиент айди';
  }

  // Нормализация названий полей
  normalizeFieldName(header) {
    const normalized = header
      .toLowerCase()
      .replace(/[^a-zа-я0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
    
    return normalized;
  }

  // Проверка наличия минимальных данных
  hasMinimumData(rowData) {
    // Проверяем наличие client_id (даже если это "не указан клиент айди")
    if (!rowData.client_id || rowData.client_id.length === 0) {
      return false;
    }
    
    // Если есть client_id (lead_id), это уже достаточно для обработки
    // Не требуем обязательное наличие других полей, так как они могут быть пустыми
    // Главное - чтобы был lead_id для идентификации лида
    return true;
  }

  // Получение статистики по данным
  getDataStats(parsedData) {
    const stats = {
      total: parsedData.length,
      withClientId: 0,
      byStatus: {},
      byMaster: {},
      withPhone: 0,
      withClient: 0,
      clientIdExamples: []
    };

    parsedData.forEach(item => {
      // Статистика по client_id
      if (item.client_id && item.client_id.length > 0) {
        stats.withClientId++;
        
        // Собираем примеры client_id
        if (stats.clientIdExamples.length < 10) {
          stats.clientIdExamples.push(item.client_id);
        }
      }

      // Статистика по статусам
      const status = item.статус_заказа || 'Не указан';
      stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;

      // Статистика по мастерам
      const master = item.мастер || 'Не указан';
      stats.byMaster[master] = (stats.byMaster[master] || 0) + 1;

      // Статистика по наличию данных
      if (item.телефон && item.телефон.length > 0) {
        stats.withPhone++;
      }
      if (item.имя_клиента && item.имя_клиента.length > 0) {
        stats.withClient++;
      }
    });

    return stats;
  }
}

module.exports = SheetsDataParser;
