const SheetsDataParser = require('./sheets-data-parser.js');

async function testParse() {
  const parser = new SheetsDataParser();
  
  // Инициализация
  const initialized = await parser.initialize();
  if (!initialized) {
    console.error('❌ Не удалось инициализировать парсер');
    process.exit(1);
  }
  
  // ID таблиц
  const spreadsheetIdA = '1g_aWQU5D-HyIhJFKeBHpGSZEPQyBvQcGLWjl2Wq20q0';
  const spreadsheetIdB = '1sI9iI7sKj9NajoLdKEl95xJzrNpDK9hWyHJJOh-1NE4';
  
  // Определяем месяц и год
  const testDate = new Date('2025-11-21T12:00:00.000Z');
  const utcMonth = testDate.getUTCMonth() + 1;
  const utcYear = testDate.getUTCFullYear();
  const utcDay = testDate.getUTCDate();
  
  // Название листа
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const monthName = monthNames[utcMonth - 1];
  const yearShort = utcYear.toString().slice(-2);
  const sheetName = `${monthName} '${yearShort}`;
  
  console.log(`📅 Парсинг за ${utcDay}.${utcMonth}.${utcYear}`);
  console.log(`📋 Лист: "${sheetName}"\n`);
  
  // Парсим только команду A
  console.log('📊 Парсинг команды A...');
  const parsedDataA = await parser.parseSheetData(spreadsheetIdA, sheetName, utcDay, utcMonth);
  console.log(`✅ Команда A: ${parsedDataA.length} лидов\n`);
  
  // Используем только данные команды A
  const allParsed = parsedDataA;
  console.log(`📊 Всего лидов: ${allParsed.length}\n`);
  
  // Показываем примеры
  console.log('📋 Примеры спарсенных лидов (первые 10):');
  allParsed.slice(0, 10).forEach((lead, i) => {
    console.log(`\n${i + 1}. Строка ${lead.rowNumber}:`);
    console.log(`   client_id (lead_id): ${lead.client_id}`);
    console.log(`   телефон: ${lead.телефон || 'не указан'}`);
    console.log(`   статус: ${lead.статус_заказа || 'не указан'}`);
    console.log(`   имя: ${lead.имя_клиента || 'не указано'}`);
    
    // Проверяем извлечение даты
    const dateInfo = parser.extractDateFromLeadId(lead.client_id);
    if (dateInfo) {
      console.log(`   дата из lead_id: ${dateInfo.day}.${dateInfo.month}`);
    } else {
      console.log(`   ⚠️ дата из lead_id: НЕ РАСПОЗНАНА`);
    }
  });
  
  // Ищем конкретный лид
  console.log('\n\n🔍 Поиск лида с #c72788:');
  const foundLead = allParsed.find(lead => 
    lead.телефон && lead.телефон.includes('#c72788')
  );
  
  if (foundLead) {
    console.log('✅ НАЙДЕН:');
    console.log(JSON.stringify(foundLead, null, 2));
  } else {
    console.log('❌ НЕ НАЙДЕН');
    console.log('Проверяем все телефоны:');
    allParsed.forEach((lead, i) => {
      if (lead.телефон) {
        console.log(`  ${i + 1}. ${lead.телефон}`);
      }
    });
  }
  
  // Статистика
  console.log('\n\n📊 Статистика:');
  console.log(`  Всего лидов: ${allParsed.length}`);
  console.log(`  С телефоном: ${allParsed.filter(l => l.телефон).length}`);
  console.log(`  С client_id: ${allParsed.filter(l => l.client_id).length}`);
  console.log(`  С распознанной датой: ${allParsed.filter(l => parser.extractDateFromLeadId(l.client_id)).length}`);

  // Проверяем все GC лиды
  console.log('\n\n🔍 Проверка всех GC лидов:');
  const gcLeads = allParsed.filter(lead => 
    lead.client_id && (lead.client_id.includes('GC') || lead.client_id.includes('GС'))
  );
  
  console.log(`Найдено GC лидов: ${gcLeads.length}`);
  
  gcLeads.forEach((lead, i) => {
    const dateInfo = parser.extractDateFromLeadId(lead.client_id);
    console.log(`\n${i + 1}. ${lead.client_id}:`);
    console.log(`   Распознана дата: ${dateInfo ? `ДА (${dateInfo.day}.${dateInfo.month})` : 'НЕТ'}`);
    console.log(`   Телефон: ${lead.телефон || 'не указан'}`);
    
    // Проверяем, есть ли кириллическая С
    if (lead.client_id.includes('GС')) {
      console.log(`   ⚠️ ВНИМАНИЕ: Используется кириллическая С вместо латинской C!`);
      console.log(`   Коды символов: G=${lead.client_id.charCodeAt(0)}, С=${lead.client_id.charCodeAt(1)}`);
    }
  });
  
  // Детальная проверка символов в GC лидах
  console.log('\n\n🔍 Детальная проверка символов в GC лидах:');
  allParsed.forEach((lead, i) => {
    if (lead.client_id && lead.client_id.length >= 2) {
      const firstTwo = lead.client_id.substring(0, 2);
      // Проверяем, если первая буква G, а вторая похожа на C
      if (firstTwo[0] === 'G' && (firstTwo[1] === 'C' || firstTwo[1] === 'С')) {
        const charCode1 = firstTwo[0].charCodeAt(0); // G
        const charCode2 = firstTwo[1].charCodeAt(0); // C или С
        
        console.log(`\n${i + 1}. "${lead.client_id}" (строка ${lead.rowNumber}):`);
        console.log(`   Первые 2 символа: "${firstTwo}"`);
        console.log(`   G код: ${charCode1} (ожидается 71)`);
        console.log(`   Вторая буква код: ${charCode2} (C=67, С=1057)`);
        console.log(`   Это латинская C? ${charCode2 === 67}`);
        console.log(`   Это кириллическая С? ${charCode2 === 1057}`);
        
        const dateInfo = parser.extractDateFromLeadId(lead.client_id);
        console.log(`   Распознана дата: ${dateInfo ? `ДА (${dateInfo.day}.${dateInfo.month})` : 'НЕТ'}`);
      }
    }
  });
  
  // Проверяем сырые данные из Google Sheets (только команда A)
  console.log('\n\n🔍 Проверка сырых данных из Google Sheets (команда A):');
  const reader = parser.reader;
  
  // Читаем сырые данные только из команды A
  const rawDataA = await reader.readSheet(spreadsheetIdA, `${sheetName}!A:Z`);
  
  // Ищем строки с GC в колонке 3 (индекс 3)
  console.log('\nКоманда A:');
  let foundInA = 0;
  rawDataA.forEach((row, i) => {
    if (row[3] && typeof row[3] === 'string' && row[3].trim().startsWith('G')) {
      const value = row[3].trim();
      if (value.length >= 2 && (value[1] === 'C' || value[1] === 'С')) {
        foundInA++;
        console.log(`  Строка ${i + 1}: "${value}"`);
        console.log(`    Код символа 0: ${value.charCodeAt(0)} (G)`);
        console.log(`    Код символа 1: ${value.charCodeAt(1)} (C или С)`);
        console.log(`    Это кириллическая С? ${value.charCodeAt(1) === 1057}`);
        if (foundInA >= 5) return; // Ограничиваем вывод
      }
    }
  });
  
  console.log(`\nВсего найдено GC лидов в команде A: ${foundInA}`);
  
  // Проверяем лиды, которые не прошли фильтрацию по дате
  console.log('\n\n🔍 Лиды, которые НЕ прошли фильтрацию по дате:');
  console.log('(Это те, у которых extractDateFromLeadId вернул null или другую дату)');
  
  process.exit(0);
}

testParse().catch(error => {
  console.error('❌ Ошибка:', error);
  process.exit(1);
});