#!/usr/bin/env node

// Импортируем необходимые модули
const SheetsDataParser = require('./sheets-data-parser.js');
const ManagerUtils = require('./manager-utils.js');

async function summarizingDate() {
	console.log('🚀 Тестирую парсинг данных из Google Sheets...\n');
	const res = [];
	const parser = new SheetsDataParser();
	const managerUtils = new ManagerUtils();
	const workingManagers = await managerUtils.getWorkingManagersAB();
	console.log('Работающие менеджеры из команд A и B:', workingManagers);
	// Получаем текущее UTC время
	const now = new Date();
	const utcHour = now.getUTCHours();
	const utcDay = now.getUTCDate();
	const utcMonth = now.getUTCMonth() + 1; // getUTCMonth() возвращает 0-11
	const utcYear = now.getUTCFullYear();
	
	// Функция для определения дня смены
	function getShiftDay(team, currentDay, currentHour) {
		if (team === 'A') {
			// Команда A: смена с 17:00 МСК до 07:00 МСК следующего дня = с 14:00 UTC до 04:00 UTC следующего дня
			if (currentHour >= 14) {
				// После 14 UTC - это день смены
				return currentDay;
			} else if (currentHour < 4) {
				// До 04 UTC - это предыдущий день смены
				return currentDay - 1;
			} else {
				// С 04 до 14 UTC - это предыдущий день смены
				return currentDay - 1;
			}
		} else if (team === 'B') {
			// Команда B: смена с 16:00 МСК до 04:00 МСК следующего дня = с 13:00 UTC до 01:00 UTC следующего дня
			if (currentHour >= 13) {
				// После 13 UTC - это день смены
				return currentDay;
			} else if (currentHour < 1) {
				// До 01 UTC - это предыдущий день смены
				return currentDay - 1;
			} else {
				// С 01 до 13 UTC - это предыдущий день смены
				return currentDay - 1;
			}
		}
		return currentDay;
	}
	
	// Определяем день смены для каждой команды
	const shiftDayA = getShiftDay('A', utcDay, utcHour);
	const shiftDayB = getShiftDay('B', utcDay, utcHour);
	
	console.log(`UTC время: ${utcHour}:${now.getUTCMinutes().toString().padStart(2, '0')}`);
	console.log(`Команда A - день смены: ${shiftDayA}.${utcMonth}.${utcYear}`);
	console.log(`Команда B - день смены: ${shiftDayB}.${utcMonth}.${utcYear}`);
	
	// Инициализация
	const initialized = await parser.initialize();
	if (!initialized) {
		console.log('❌ Не удалось инициализировать парсер');
		return;
	}

	// ID таблиц для разных команд
	const spreadsheetIdA = '1g_aWQU5D-HyIhJFKeBHpGSZEPQyBvQcGLWjl2Wq20q0'; // Команда A
	const spreadsheetIdB = '1sI9iI7sKj9NajoLdKEl95xJzrNpDK9hWyHJJOh-1NE4'; // Команда B
	
	try {
		let parsedData = [];
		
		// Парсим данные для команды A
		console.log(`\n📊 Парсинг данных команды A за ${shiftDayA}.${utcMonth}.${utcYear}...`);
		const parsedDataA = await parser.parseSheetData(spreadsheetIdA, 'November \'25', shiftDayA.toString(), utcMonth.toString());
		parsedData = [...parsedData, ...parsedDataA];
		
		// Парсим данные для команды B
		console.log(`\n📊 Парсинг данных команды B за ${shiftDayB}.${utcMonth}.${utcYear}...`);
		const parsedDataB = await parser.parseSheetData(spreadsheetIdB, 'November \'25', shiftDayB.toString(), utcMonth.toString());
		parsedData = [...parsedData, ...parsedDataB];
		
		if (parsedData.length > 0) {
			// Получаем статистику
			const stats = parser.getDataStats(parsedData);
			
			console.log('\n📊 СТАТИСТИКА ДАННЫХ:');
			console.log('====================');
			console.log(`Всего записей: ${stats.total}`);
			console.log(`С client_id: ${stats.withClientId}`);
			console.log(`С телефоном: ${stats.withPhone}`);
			console.log(`С именем клиента: ${stats.withClient}`);
			
			console.log('\n🆔 Примеры client_id:');
			stats.clientIdExamples.forEach((clientId, index) => {
				console.log(`  ${index + 1}. ${clientId}`);
			});
			
			console.log('\n📋 Примеры отфильтрованных данных:');
			console.log(parsedData.length);
			parsedData.forEach((item, index) => {
				let displayLeadId = item.lead_id; // По умолчанию leadId равен client_id

				// Обрабатываем различные случаи отсутствующих данных
				if (item.client_id.startsWith('не указан клиент айди и префикс менеджера')) {
					const parts = item.client_id.split(' ');
					displayLeadId = parts[parts.length - 1];
					displayClientId = 'не указан клиент айди и префикс менеджера';
				} else if (item.client_id.startsWith('не указан префикс менеджера')) {
					const parts = item.client_id.split(' ');
					displayLeadId = parts[parts.length - 1];
					displayClientId = 'не указан префикс менеджера';
				} else if (item.client_id.startsWith('не указан клиент айди')) {
					const parts = item.client_id.split(' ');
					displayLeadId = parts[parts.length - 1];
					displayClientId = 'не указан клиент айди';
				} else {
					// Если client_id не начинается с "не указан", то это и есть leadId
					displayLeadId = item.client_id;
				}
				
				if(item.телефон && item.телефон.includes('#c')) {
					res.push({
						lead_id: displayLeadId,
						статус: item.статус_заказа,
						клиент: item.имя_клиента,
						телефон: item.телефон,
						мастер: item.мастер
					});
				} else {
					res.push({
						lead_id: displayLeadId,
						статус: item.статус_заказа,
						клиент: item.имя_клиента,
						мастер: item.мастер,
						телефон: null,
					});
				}
			});
			
			console.log('\n📋 Статистика по статусам:');
			Object.entries(stats.byStatus)
				.sort((a, b) => b[1] - a[1])
				.slice(0, 10)
				.forEach(([status, count]) => {
					console.log(`  ${status}: ${count}`);
				});
			
			console.log('\n👨‍🔧 Статистика по мастерам:');
			Object.entries(stats.byMaster)
				.sort((a, b) => b[1] - a[1])
				.slice(0, 10)
				.forEach(([master, count]) => {
					console.log(`  ${master}: ${count}`);
				});
			console.log(res);
			console.log('\n✅ Парсинг успешно завершен!');

			return res;
		} else {
			console.log('⚠️ Нет данных для обработки');
		}
		
	} catch (error) {
		console.log('\n❌ Тест парсинга не удался:', error.message);
	} finally {
		await managerUtils.closeConnection();
	}
}

// Если файл запускается напрямую
if (require.main === module) {
	summarizingDate().catch(console.error);
}

module.exports = summarizingDate;