const SheetsDataParser = require('./sheets-data-parser.js');
const ManagerUtils = require('./manager-utils.js');
const UserModel = require('./User.Model.js');

async function parseAndMatchClaims(searchDate) {
	console.log('🚀 Парсинг и сопоставление заявок...');

	const res = [];
	const parser = new SheetsDataParser();
	const managerUtils = new ManagerUtils();
	
	// Используем переданную дату
	if (!searchDate || !(searchDate instanceof Date)) {
		throw new Error('Необходимо передать объект Date в формате UTC');
	}
	
	const utcHour = searchDate.getUTCHours();
	const utcDay = searchDate.getUTCDate();
	const utcMonth = searchDate.getUTCMonth() + 1; // getUTCMonth() возвращает 0-11
	const utcYear = searchDate.getUTCFullYear();
	
	console.log(`🕐 Переданное время UTC: ${searchDate.toISOString()}`);
	console.log(`📅 Переданная дата UTC: ${utcDay}.${utcMonth}.${utcYear}`);
	console.log(`⏰ Час UTC: ${utcHour}`);
	
	console.log(`🔍 ОТЛАДКА ДНЕЙ СМЕНЫ:`);
	console.log(`  - Текущий день: ${utcDay}`);
	console.log(`  - Текущий час: ${utcHour}`);
	console.log(`  - Команда A: смена с 17:00 МСК до 07:00 МСК следующего дня = с 14:00 UTC до 04:00 UTC следующего дня`);
	console.log(`  - Команда B: смена с 16:00 МСК до 04:00 МСК следующего дня = с 13:00 UTC до 01:00 UTC следующего дня`);
	
	// Функция для определения дня смены
	function getShiftDay(team, currentDay, currentHour) {
		if (team === 'A') {
			// Команда A: смена с 14:00 UTC до 04:00 UTC следующего дня
			if (currentHour >= 14) {
				return currentDay;
			} else if (currentHour < 4) {
				return currentDay - 1;
			} else {
				return currentDay - 1;
			}
		} else if (team === 'B') {
			// Команда B: смена с 13:00 UTC до 01:00 UTC следующего дня
			if (currentHour >= 13) {
				return currentDay;
			} else if (currentHour < 1) {
				return currentDay - 1;
			} else {
				return currentDay - 1;
			}
		}
		return currentDay;
	}
	
	// Определяем день смены для каждой команды
	const shiftDayA = getShiftDay('A', utcDay, utcHour);
	const shiftDayB = getShiftDay('B', utcDay, utcHour);
	
	console.log(`UTC время: ${utcHour}:${searchDate.getUTCMinutes().toString().padStart(2, '0')}`);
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
		// Подключаемся к базе данных
		await managerUtils.connectToDatabase();
		
		let parsedData = [];
		
		// Парсим данные для команды A
		console.log(`\n📊 ПАРСИНГ ОСНОВНЫХ ДАННЫХ - Команда A за ${shiftDayA}.${utcMonth}.${utcYear}...`);
		const parsedDataA = await parser.parseSheetData(spreadsheetIdA, 'November \'25', shiftDayA.toString(), utcMonth.toString());
		parsedData = [...parsedData, ...parsedDataA];
		console.log(`✅ Получено ${parsedDataA.length} лидов от команды A за ${shiftDayA}.${utcMonth}.${utcYear}`);
		
		// Парсим данные для команды B
		console.log(`\n📊 ПАРСИНГ ОСНОВНЫХ ДАННЫХ - Команда B за ${shiftDayB}.${utcMonth}.${utcYear}...`);
		const parsedDataB = await parser.parseSheetData(spreadsheetIdB, 'November \'25', shiftDayB.toString(), utcMonth.toString());
		parsedData = [...parsedData, ...parsedDataB];
		console.log(`✅ Получено ${parsedDataB.length} лидов от команды B за ${shiftDayB}.${utcMonth}.${utcYear}`);
		console.log(`📊 ВСЕГО ОСНОВНЫХ ЛИДОВ: ${parsedData.length}`);
		console.log(`🔍 ПРИМЕРЫ ОСНОВНЫХ ЛИДОВ:`);
		parsedData.slice(0, 3).forEach((lead, index) => {
			console.log(`  ${index + 1}. ${lead.client_id} - ${lead.телефон} - ${lead.статус}`);
		});
		
		// Определяем, закончились ли смены
		const isShiftAEnded = utcHour >= 4 && utcHour < 14; // Смена A закончилась если сейчас с 4 до 14 UTC
		const isShiftBEnded = utcHour >= 1 && utcHour < 13; // Смена B закончилась если сейчас с 1 до 13 UTC
		
		console.log(`Смена A закончилась: ${isShiftAEnded}`);
		console.log(`Смена B закончилась: ${isShiftBEnded}`);
		
		// Определяем дату для поиска заклейменных лидов
		let searchDateStr;
		if (isShiftAEnded && isShiftBEnded) {
			// Обе смены закончились - ищем за день смены
			searchDateStr = `${utcYear}-${utcMonth.toString().padStart(2, '0')}-${shiftDayA.toString().padStart(2, '0')}`;
			console.log(`🔍 Обе смены закончились - ищем заклейменные лиды за ${searchDateStr}`);
		} else {
			// Смены еще идут - ищем за переданную дату
			searchDateStr = searchDate.toISOString().split('T')[0];
			console.log(`🔍 Смены еще идут - ищем заклейменные лиды за ${searchDateStr}`);
		}
		
		console.log(`🔍 Ищем заклейменные лиды за дату: ${searchDateStr}`);
		console.log(`🔍 Парсим данные за день смены A: ${shiftDayA}.${utcMonth}.${utcYear}`);
		console.log(`🔍 Парсим данные за день смены B: ${shiftDayB}.${utcMonth}.${utcYear}`);
		
		let managersToCheck = [];
		
		if (isShiftAEnded && isShiftBEnded) {
			// Обе смены закончились - ищем всех менеджеров команд A и B
			console.log('🔍 Обе смены закончились - ищем всех менеджеров команд A и B');
			managersToCheck = await UserModel.find({
				team: { $in: ['A', 'B'] }
			}).select('manager_id team name email').lean();
		} else {
			// Смены еще идут - ищем только работающих менеджеров
			console.log('🔍 Смены еще идут - ищем только работающих менеджеров');
			managersToCheck = await managerUtils.getWorkingManagersAB();
		}
		
		console.log(`✅ Получено менеджеров для проверки: ${managersToCheck.length}`);
		
		// Получаем заклейменные лиды за указанную дату
		const claimedData = [];
		for (const manager of managersToCheck) {
			try {
				const claimedOrdersClientId = await UserModel.find({ 
					manager_id: manager.manager_id, 
					team: manager.team 
				}).select('claim_log');
				
				if (claimedOrdersClientId.length > 0) {
					const claimLog = claimedOrdersClientId[0].claim_log;
					
					if (claimLog && claimLog.has(searchDateStr)) {
						const orders = claimLog.get(searchDateStr);
						if (orders && orders.length > 0) {
							orders.forEach(order => {
								if (order && order.client_id) {
									claimedData.push({
										manager_id: manager.manager_id,
										team: manager.team,
										client_id: order.client_id,
										claim_date: searchDateStr
									});
								}
							});
						}
					}
				}
			} catch (error) {
				console.log(`❌ Ошибка получения заклейменных лидов для ${manager.manager_id}: ${error.message}`);
			}
		}
		
		console.log(`📊 Найдено ${claimedData.length} заклейменных лидов`);
		console.log(`📊 Найдено ${parsedData.length} лидов из таблиц`);
		
		// Отладочная информация о заклейменных лидах
		if (claimedData.length > 0) {
			console.log('\n🔍 ОТЛАДКА ЗАКЛЕЙМЕННЫХ ЛИДОВ:');
			console.log('==============================');
			claimedData.slice(0, 20).forEach((claim, index) => {
				console.log(`  ${index + 1}. Manager: ${claim.manager_id}, Team: ${claim.team}, Client ID: ${claim.client_id} (тип: ${typeof claim.client_id}), Date: ${claim.claim_date}`);
			});
		} else {
			console.log('\n❌ НЕ НАЙДЕНО ЗАКЛЕЙМЕННЫХ ЛИДОВ!');
			console.log(`🔍 Искали за дату: ${searchDateStr}`);
			console.log(`🔍 Проверяли менеджеров: ${managersToCheck.length}`);
		}
		
		// Отладочная информация для client_id
		console.log('\n🔍 ОТЛАДКА CLIENT_ID:');
		console.log('==================');
		console.log('Первые 5 заклейменных лидов:');
		claimedData.slice(0, 5).forEach((claim, index) => {
			console.log(`  ${index + 1}. ${claim.client_id} (${claim.manager_id}, ${claim.team})`);
		});
		
		console.log('\nПервые 5 лидов из таблиц:');
		parsedData.slice(0, 5).forEach((lead, index) => {
			console.log(`  ${index + 1}. ${lead.client_id} (${lead.статус}) - телефон: ${lead.телефон}`);
		});
		
		// Проверим, есть ли совпадения по числовым ID
		console.log('\n🔍 ПРОВЕРКА ЧИСЛОВЫХ ID:');
		console.log('========================');
		const phoneNumbers = parsedData
			.filter(lead => lead.телефон && lead.телефон.includes('#c'))
			.map(lead => {
				const match = lead.телефон.match(/#c(\d+)/);
				return match ? match[1] : null;
			})
			.filter(id => id !== null)
			.slice(0, 10);
		
		console.log('Числовые ID из телефонов:', phoneNumbers);
		
		const claimedNumbers = claimedData.map(claim => claim.client_id).slice(0, 10);
		console.log('Числовые ID из заклейменных:', claimedNumbers);
		
		// Проверим пересечения
		const intersections = phoneNumbers.filter(phoneId => 
			claimedNumbers.includes(Number(phoneId))
		);
		console.log('Пересечения:', intersections);
		
		// Сопоставляем данные
		const matchedData = [];
		const unmatchedClaims = [];
		const unmatchedLeads = [];
		
		// Создаем Map для быстрого поиска заклейменных лидов
		const claimedMap = new Map();
		claimedData.forEach(claim => {
			// Приводим client_id к числу для сравнения
			const numericId = Number(claim.client_id);
			claimedMap.set(numericId, claim);
			// Также сохраняем оригинальный строковый ID
			claimedMap.set(claim.client_id, claim);
			// И числовой ID как строку
			claimedMap.set(numericId.toString(), claim);
		});
		
		// Проверяем каждый лид из таблиц
		for (const lead of parsedData) {
			const clientId = lead.client_id;
			const phone = lead.телефон;
			let matched = false;
			
			// Извлекаем числовой ID из телефона для поиска в claim_log
			let numericIdFromPhone = null;
			if (phone && phone.includes('#c')) {
				const phoneMatch = phone.match(/#c(\d+)/);
				if (phoneMatch) {
					numericIdFromPhone = Number(phoneMatch[1]);
				}
			}
			
			console.log(`🔍 Обрабатываем лид: client_id=${clientId}, phone=${phone}, numericIdFromPhone=${numericIdFromPhone}`);
			console.log(`🔍 Статус заказа: ${lead.статус_заказа || 'НЕ УКАЗАН'}`);
			console.log(`🔍 Все поля лида:`, Object.keys(lead));
			
			// Сначала ищем по числовому ID из телефона (это основной способ)
			if (numericIdFromPhone && claimedMap.has(numericIdFromPhone)) {
				const claim = claimedMap.get(numericIdFromPhone);
				matchedData.push({
					...lead,
					claimed_by: claim.manager_id,
					claimed_team: claim.team,
					is_claimed: true,
					match_type: 'phone_numeric_id',
					matched_numeric_id: numericIdFromPhone
				});
				// Обновляем конкретный лог в claim_log, добавляя lead_id и status
				console.log(`📝 Обновляем claim_log для менеджера ${claim.manager_id}, добавляем lead_id: ${lead.client_id}, status: ${lead.статус_заказа || 'Не указан'} (phone numeric match, дата: ${searchDateStr})`);
				console.log(`🔍 Поиск по numeric client_id: ${claim.client_id} (из телефона: ${numericIdFromPhone})`);
				console.log(`🔍 Данные для обновления: lead_id=${lead.client_id}, status=${lead.статус_заказа || 'Не указан'}`);
				
				// Сначала проверим, что именно есть в базе
				const userDoc = await UserModel.findOne({ manager_id: claim.manager_id });
				if (userDoc && userDoc.claim_log && userDoc.claim_log.has(searchDateStr)) {
					const orders = userDoc.claim_log.get(searchDateStr);
					console.log(`🔍 Найдено ${orders.length} записей в claim_log за ${searchDateStr}`);
					orders.forEach((order, index) => {
						console.log(`  ${index + 1}. client_id: ${order.client_id} (тип: ${typeof order.client_id}), form_id: ${order.form_id}`);
					});
					
					// Проверим, есть ли запись с нужным client_id
					const targetOrder = orders.find(order => order.client_id === claim.client_id);
					if (targetOrder) {
						console.log(`✅ Найдена целевая запись: client_id=${targetOrder.client_id}, lead_id=${targetOrder.lead_id || 'НЕТ'}, status=${targetOrder.status || 'НЕТ'}`);
					} else {
						console.log(`❌ Не найдена запись с client_id=${claim.client_id} в claim_log`);
						console.log(`🔍 Доступные client_id:`, orders.map(o => o.client_id));
					}
				} else {
					console.log(`❌ Не найдено записей в claim_log для менеджера ${claim.manager_id} за ${searchDateStr}`);
					if (userDoc && userDoc.claim_log) {
						console.log(`🔍 Доступные даты в claim_log:`, Array.from(userDoc.claim_log.keys()));
					}
				}
				
				const updateResult = await UserModel.findOneAndUpdate(
					{ 
						manager_id: claim.manager_id,
						[`claim_log.${searchDateStr}`]: { $elemMatch: { client_id: claim.client_id } }
					},
					{ 
						$set: { 
							[`claim_log.${searchDateStr}.$.lead_id`]: lead.client_id,
							[`claim_log.${searchDateStr}.$.status`]: lead.статус_заказа || 'Не указан'
						}
					},
					{ new: true }
				);
				
				if (updateResult) {
					console.log(`✅ Успешно обновлен claim_log для менеджера ${claim.manager_id} (phone numeric match)`);
					// Проверим, что поля действительно добавились
					const updatedRecord = await UserModel.findOne({
						manager_id: claim.manager_id,
						[`claim_log.${searchDateStr}`]: { $elemMatch: { client_id: claim.client_id } }
					});
					if (updatedRecord) {
						const updatedItem = updatedRecord.claim_log.get(searchDateStr).find(item => item.client_id === claim.client_id);
						console.log(`🔍 Обновленная запись:`, updatedItem);
						console.log(`🔍 lead_id: ${updatedItem.lead_id}, status: ${updatedItem.status}`);
					}
				} else {
					console.log(`❌ Не удалось найти запись для обновления у менеджера ${claim.manager_id} (phone numeric match)`);
					console.log(`🔍 Попробуем найти по числовому client_id...`);
					
					// Попробуем найти по числовому client_id
					const updateResultNumeric = await UserModel.findOneAndUpdate(
						{ 
							manager_id: claim.manager_id,
							[`claim_log.${searchDateStr}`]: { $elemMatch: { client_id: Number(claim.client_id) } }
						},
						{ 
							$set: { 
								[`claim_log.${searchDateStr}.$.lead_id`]: lead.client_id,
								[`claim_log.${searchDateStr}.$.status`]: lead.статус_заказа || 'Не указан'
							}
						},
						{ new: true }
					);
					
					if (updateResultNumeric) {
						console.log(`✅ Успешно обновлен claim_log для менеджера ${claim.manager_id} (по числовому client_id)`);
					} else {
						console.log(`❌ Не удалось найти запись для обновления у менеджера ${claim.manager_id} даже по числовому client_id (phone numeric match)`);
					}
				}
				// Удаляем из карты все варианты
				claimedMap.delete(numericIdFromPhone);
				claimedMap.delete(numericIdFromPhone.toString());
				claimedMap.delete(claim.client_id);
				claimedMap.delete(Number(claim.client_id));
				claimedMap.delete(claim.client_id.toString());
				matched = true;
			}
			// Прямое совпадение по client_id (строковое) - только если не нашли по числовому ID
			else if (claimedMap.has(clientId)) {
				const claim = claimedMap.get(clientId);
				matchedData.push({
					...lead,
					claimed_by: claim.manager_id,
					claimed_team: claim.team,
					is_claimed: true,
					match_type: 'exact_client_id'
				});
				// Обновляем конкретный лог в claim_log, добавляя lead_id и status
				console.log(`📝 Обновляем claim_log для менеджера ${claim.manager_id}, добавляем lead_id: ${lead.client_id}, status: ${lead.статус_заказа || 'Не указан'} (дата: ${searchDateStr})`);
				console.log(`🔍 Поиск по client_id: ${claim.client_id} (тип: ${typeof claim.client_id})`);
				
				// Сначала проверим, что именно есть в базе
				const userDoc = await UserModel.findOne({ manager_id: claim.manager_id });
				if (userDoc && userDoc.claim_log && userDoc.claim_log.has(searchDateStr)) {
					const orders = userDoc.claim_log.get(searchDateStr);
					console.log(`🔍 Найдено ${orders.length} записей в claim_log за ${searchDateStr}`);
					orders.forEach((order, index) => {
						console.log(`  ${index + 1}. client_id: ${order.client_id} (тип: ${typeof order.client_id}), form_id: ${order.form_id}`);
					});
				} else {
					console.log(`❌ Не найдено записей в claim_log для менеджера ${claim.manager_id} за ${searchDateStr}`);
				}
				
				// Сначала проверим, существует ли запись
				const existingRecord = await UserModel.findOne({
					manager_id: claim.manager_id,
					[`claim_log.${searchDateStr}`]: { $elemMatch: { client_id: claim.client_id } }
				});
				
				if (existingRecord) {
					console.log(`🔍 НАЙДЕНА ЗАПИСЬ для обновления: менеджер ${claim.manager_id}, client_id ${claim.client_id}`);
					const existingItem = existingRecord.claim_log[searchDateStr].find(item => item.client_id === claim.client_id);
					console.log(`🔍 Существующая запись:`, existingItem);
				} else {
					console.log(`❌ ЗАПИСЬ НЕ НАЙДЕНА для обновления: менеджер ${claim.manager_id}, client_id ${claim.client_id}`);
				}
				
				const updateResult = await UserModel.findOneAndUpdate(
					{ 
						manager_id: claim.manager_id,
						[`claim_log.${searchDateStr}`]: { $elemMatch: { client_id: claim.client_id } }
					},
					{ 
						$set: { 
							[`claim_log.${searchDateStr}.$.lead_id`]: lead.client_id,
							[`claim_log.${searchDateStr}.$.status`]: lead.статус_заказа || 'Не указан'
						}
					},
					{ new: true }
				);
				
				if (updateResult) {
					console.log(`✅ Успешно обновлен claim_log для менеджера ${claim.manager_id}`);
					// Проверим, что поле действительно добавилось
					const updatedRecord = await UserModel.findOne({
						manager_id: claim.manager_id,
						[`claim_log.${searchDateStr}`]: { $elemMatch: { client_id: claim.client_id } }
					});
					if (updatedRecord) {
						const updatedItem = updatedRecord.claim_log[searchDateStr].find(item => item.client_id === claim.client_id);
						console.log(`🔍 Обновленная запись:`, updatedItem);
					}
				} else {
					console.log(`❌ Не удалось найти запись для обновления у менеджера ${claim.manager_id}`);
					console.log(`🔍 Попробуем найти по числовому client_id...`);
					
					// Попробуем найти по числовому client_id
					const updateResultNumeric = await UserModel.findOneAndUpdate(
						{ 
							manager_id: claim.manager_id,
							[`claim_log.${searchDateStr}`]: { $elemMatch: { client_id: Number(claim.client_id) } }
						},
						{ 
							$set: { 
								[`claim_log.${searchDateStr}.$.lead_id`]: lead.client_id,
								[`claim_log.${searchDateStr}.$.status`]: lead.статус_заказа || 'Не указан'
							}
						},
						{ new: true }
					);
					
					if (updateResultNumeric) {
						console.log(`✅ Успешно обновлен claim_log для менеджера ${claim.manager_id} (по числовому client_id)`);
					} else {
						console.log(`❌ Не удалось найти запись для обновления у менеджера ${claim.manager_id} даже по числовому client_id`);
					}
				}
				// Удаляем из карты оба варианта
				claimedMap.delete(clientId);
				claimedMap.delete(Number(clientId));
				matched = true;
			}
			
			if (!matched) {
				// Лид не заклеймен
				unmatchedLeads.push({
					...lead,
					is_claimed: false
				});
			}
		}
		
		// Оставшиеся заклейменные лиды (которых нет в таблицах)
		claimedMap.forEach(claim => {
			unmatchedClaims.push(claim);
		});
		
		// Проверяем не заклейменные лиды на наличие в таблицах за прошедшую неделю
		console.log('\n🔍 НЕДЕЛЬНЫЙ ПАРСИНГ - Проверка не заклейменных лидов в таблицах за прошедшую неделю...');
		const foundInTables = [];
		
		// Получаем даты за прошедшую неделю, исключая основную дату
		const today = new Date();
		const weekAgo = new Date(today);
		weekAgo.setDate(today.getDate() - 7);
		
		// Основная дата поиска (день смены)
		const mainSearchDate = `${utcYear}-${utcMonth.toString().padStart(2, '0')}-${shiftDayA.toString().padStart(2, '0')}`;
		
		const weekDates = [];
		for (let i = 0; i < 7; i++) {
			const date = new Date(weekAgo);
			date.setDate(weekAgo.getDate() + i);
			const dateString = date.toISOString().split('T')[0];
			
			// Исключаем основную дату поиска
			if (dateString !== mainSearchDate) {
				weekDates.push({
					day: date.getUTCDate(),
					month: date.getUTCMonth() + 1,
					year: date.getUTCFullYear(),
					dateString: dateString
				});
			}
		}
		
		console.log(`📅 Проверяем даты: ${weekDates.map(d => d.dateString).join(', ')}`);
		
		// Собираем все данные из таблиц за неделю
		const allWeekData = [];
		
		for (const dateInfo of weekDates) {
			try {
				// Парсим данные команды A за этот день
				console.log(`📊 Парсинг команды A за ${dateInfo.day}.${dateInfo.month}.${dateInfo.year}...`);
				const dataA = await parser.parseSheetData(spreadsheetIdA, 'November \'25', dateInfo.day.toString(), dateInfo.month.toString());
				dataA.forEach(item => {
					allWeekData.push({
						...item,
						date: dateInfo.dateString,
						team: 'A'
					});
				});
				
				// Парсим данные команды B за этот день
				console.log(`📊 Парсинг команды B за ${dateInfo.day}.${dateInfo.month}.${dateInfo.year}...`);
				const dataB = await parser.parseSheetData(spreadsheetIdB, 'November \'25', dateInfo.day.toString(), dateInfo.month.toString());
				dataB.forEach(item => {
					allWeekData.push({
						...item,
						date: dateInfo.dateString,
						team: 'B'
					});
				});
			} catch (error) {
				console.log(`❌ Ошибка парсинга за ${dateInfo.dateString}: ${error.message}`);
			}
		}
		
		console.log(`📊 Собрано ${allWeekData.length} лидов за неделю из таблиц`);
		
		// Теперь ищем совпадения для не заклейменных лидов
		for (const lead of unmatchedLeads) {
			const clientId = lead.client_id;
			const phone = lead.телефон;
			
			// Извлекаем числовую часть из телефона если есть
			let numericId = null;
			if (phone && phone.includes('#c')) {
				const phoneMatch = phone.match(/#c(\d+)/);
				if (phoneMatch) {
					numericId = Number(phoneMatch[1]);
				}
			}
			
			// Ищем совпадения в данных за неделю
			for (const weekLead of allWeekData) {
				const weekClientId = weekLead.client_id;
				const weekPhone = weekLead.телефон;
				
				// Извлекаем числовую часть из телефона недельного лида
				let weekNumericId = null;
				if (weekPhone && weekPhone.includes('#c')) {
					const weekPhoneMatch = weekPhone.match(/#c(\d+)/);
					if (weekPhoneMatch) {
						weekNumericId = Number(weekPhoneMatch[1]);
					}
				}
				
				// Проверяем совпадение - по точному client_id или по числовому ID из телефона
				if (clientId === weekClientId || 
					(numericId && weekNumericId && numericId === weekNumericId)) {
					foundInTables.push({
						client_id: phone, // Используем телефон в формате #c.... как client_id
						lead_: lead.client_id, // ID лида из дня проверки (основного дня)
						found_lead_: weekLead.client_id, // ID найденного лида в таблицах за неделю
						found_client_id: weekClientId,
						found_date: weekLead.date,
						found_team: weekLead.team,
						phone: phone,
						found_phone: weekPhone,
						match_type: clientId === weekClientId ? 'exact' : 'numeric'
					});
					break; // Нашли совпадение, переходим к следующему лиду
				}
			}
		}
		
		console.log(`📊 Найдено ${foundInTables.length} не заклейменных лидов в таблицах за неделю`);
		
		console.log('\n📊 РЕЗУЛЬТАТЫ СОПОСТАВЛЕНИЯ:');
		console.log('============================');
		console.log(`✅ Сопоставлено лидов: ${matchedData.length}`);
		console.log(`❌ Не заклейменных лидов: ${unmatchedLeads.length}`);
		if (unmatchedLeads.length > 0) {
			console.log(`📋 Список не заклейменных лидов (первые 20):`);
			unmatchedLeads.slice(0,).forEach((lead, index) => {
				console.log(`  ${index + 1}. ${lead.client_id} - ${lead.телефон || 'нет телефона'} - ${lead.статус_заказа || 'нет статуса'}`);
			});
			if (unmatchedLeads.length > 20) {
				console.log(`  ... и еще ${unmatchedLeads.length - 20} лидов`);
			}
		}
		
		console.log(`⚠️ Заклейменных лидов без данных в таблицах: ${unmatchedClaims.map(claim => `${claim.client_id}${claim.team}${claim.manager_id}`).join(' ')}`);
		console.log(`🔍 Найдено в таблицах за неделю: ${foundInTables.length}`);
		
		if (foundInTables.length > 0) {
			console.log('\n📋 НАЙДЕННЫЕ В ТАБЛИЦАХ ЗА НЕДЕЛЮ:');
			console.log('==================================');
			foundInTables.forEach((item, index) => {
				console.log(`${index + 1}. Client ID: ${item.client_id} | Lead ID (день проверки): ${item.lead_} | Найден Lead ID: ${item.found_lead_} | Дата: ${item.found_date} | Команда: ${item.found_team} | Тип: ${item.match_type}`);
			});
		}
		
		return {
			matched: matchedData,
			unmatched_leads: unmatchedLeads,
			unmatched_claims: unmatchedClaims,
			found_in_tables: foundInTables,
			summary: {
				total_leads: parsedData.length,
				total_claims: claimedData.length,
				matched: matchedData.length,
				unmatched_leads: unmatchedLeads.length,
				unmatched_claims: unmatchedClaims.length,
				found_in_tables: foundInTables.length
			}
		};
		
	} catch (error) {
		console.log('\n❌ Ошибка парсинга и сопоставления:', error.message);
		throw error;
	} finally {
		await managerUtils.closeConnection();
	}
}

// Если файл запускается напрямую
if (require.main === module) {
	// Пример использования: передаем дату в формате UTC
	const testDate = new Date('2025-10-27T09:00:00.000Z'); // 23 октября 2025, 5:00 UTC
	parseAndMatchClaims(testDate).catch(console.error);
}

module.exports = parseAndMatchClaims;