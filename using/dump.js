const SheetsDataParser = require('./sheets-data-parser.js');
const ManagerUtils = require('./manager-utils.js');
const UserModel = require('./User.Model.js');
const FormModel = require('./Form.Model.js');
const mongoose = require('mongoose');

// Функция для извлечения числового client_id из телефона или client_id
function extractNumericClientId(phoneOrClientId) {
	if (!phoneOrClientId) return null;
	
	// Если это телефон в формате #c123, извлекаем число
	if (typeof phoneOrClientId === 'string' && phoneOrClientId.includes('#c')) {
		const match = phoneOrClientId.match(/#c(\d+)/);
		if (match) {
			return Number(match[1]);
		}
	}
	
	// Если это объект с $numberLong
	if (typeof phoneOrClientId === 'object' && phoneOrClientId.$numberLong) {
		return Number(phoneOrClientId.$numberLong);
	}
	
	// Пытаемся преобразовать в число
	const numeric = Number(phoneOrClientId);
	return !isNaN(numeric) && numeric > 0 ? numeric : null;
}

// Функция для поиска телефона по client_id в коллекции clients
async function getPhoneByClientId(clientId) {
	try {
		if (!clientId) return null;
		
		// Преобразуем client_id в число для поиска
		const numericId = typeof clientId === 'object' && clientId.$numberLong 
			? Number(clientId.$numberLong) 
			: Number(clientId);
		
		if (isNaN(numericId) || numericId <= 0) return null;
		
		// Ищем в коллекции clients по полю id (чисто по цифрам)
		// Поле id может быть Long или Number, MongoDB автоматически преобразует
		const client = await mongoose.connection.db.collection('clients').findOne({
			'id': numericId
		});
		
		if (client && client.number && Array.isArray(client.number) && client.number.length > 0) {
			// Возвращаем первый телефон из массива
			return client.number[0];
		}
		
		return null;
	} catch (error) {
		console.log(`Ошибка поиска телефона для client_id ${clientId}: ${error.message}`);
		return null;
	}
}

async function parseAndMatchClaims(searchDate) {
	const parser = new SheetsDataParser();
	const managerUtils = new ManagerUtils();
	
	// Валидация даты
	if (!searchDate || !(searchDate instanceof Date)) {
		throw new Error('Необходимо передать объект Date в формате UTC');
	}
	
	const utcHour = searchDate.getUTCHours();
	const utcDay = searchDate.getUTCDate();
	const utcMonth = searchDate.getUTCMonth() + 1;
	const utcYear = searchDate.getUTCFullYear();
	
	
	// Инициализация
	const initialized = await parser.initialize();
	if (!initialized) {
		throw new Error('Не удалось инициализировать парсер');
	}

	// ID таблиц для разных команд
	const spreadsheetIdA = '1g_aWQU5D-HyIhJFKeBHpGSZEPQyBvQcGLWjl2Wq20q0';
	const spreadsheetIdB = '1sI9iI7sKj9NajoLdKEl95xJzrNpDK9hWyHJJOh-1NE4';
	
	try {
		await managerUtils.connectToDatabase();
		
		// Определяем диапазон смен для поиска форм
		// Смена A: с 17:00 МСК до 07:00 МСК следующего дня = с 14:00 UTC до 04:00 UTC следующего дня
		// Смена B: с 16:00 МСК до 04:00 МСК следующего дня = с 13:00 UTC до 01:00 UTC следующего дня
		
		// День смены = дню запроса (если запрос за 28 число, показываем смену за 28 число)
		const shiftDay = utcDay;
		
		// Диапазон смены A: с 14:00 UTC shiftDay до 04:00 UTC следующего дня
		const shiftAStart = new Date(Date.UTC(utcYear, utcMonth - 1, shiftDay, 14, 0, 0));
		const shiftAEnd = new Date(Date.UTC(utcYear, utcMonth - 1, shiftDay + 1, 4, 0, 0));
		
		// Диапазон смены B: с 13:00 UTC shiftDay до 01:00 UTC следующего дня
		const shiftBStart = new Date(Date.UTC(utcYear, utcMonth - 1, shiftDay, 13, 0, 0));
		const shiftBEnd = new Date(Date.UTC(utcYear, utcMonth - 1, shiftDay + 1, 1, 0, 0));
		
		// Используем минимальный start и максимальный end для объединения диапазонов обеих смен
		const shiftStart = shiftBStart < shiftAStart ? shiftBStart : shiftAStart; // Минимум: 13:00
		const shiftEnd = shiftAEnd > shiftBEnd ? shiftAEnd : shiftBEnd; // Максимум: 04:00 следующего дня
		
		// Конвертируем в СТРОКИ БЕЗ миллисекунд (в БД даты хранятся как строки!)
		const shiftStartStr = shiftStart.toISOString().replace(/\.000Z$/, 'Z');
		const shiftEndStr = shiftEnd.toISOString().replace(/\.000Z$/, 'Z');
		
		console.log(`\n🔍 Ищу формы без user_list, manager_id и manager_at в рамках смены за ${utcDay}.${utcMonth}.${utcYear}`);
		console.log(`  Смена A: ${shiftAStart.toISOString().replace(/\.000Z$/, 'Z')} - ${shiftAEnd.toISOString().replace(/\.000Z$/, 'Z')}`);
		console.log(`  Смена B: ${shiftBStart.toISOString().replace(/\.000Z$/, 'Z')} - ${shiftBEnd.toISOString().replace(/\.000Z$/, 'Z')}`);
		console.log(`  Объединённый диапазон: ${shiftStartStr} - ${shiftEndStr}`);
		
		// Ищем формы без user_list, manager_id и manager_at за указанный диапазон дат
		// Форма считается "не заклейменной и не перезвоненной", если:
		// - user_list отсутствует или пустой
		// - manager_id отсутствует или null
		// - manager_at отсутствует или null
		// И только команды A и B (проверяем и team и chat_team)
		const formsWithoutUserList = await FormModel.find({
			$and: [
				{
					$or: [
						{ team: { $in: ['A', 'B'] } },
						{ chat_team: { $in: ['A', 'B'] } }
					]
				},
				{
					date: {
						$gte: shiftStartStr,
						$lt: shiftEndStr
					}
				},
				{
					$or: [
						{ user_list: { $exists: false } },
						{ user_list: null },
						{ user_list: [] },
						{ user_list: { $size: 0 } }
					]
				},
				{
					$or: [
						{ manager_id: { $exists: false } },
						{ manager_id: null }
					]
				},
				{
					$or: [
						{ manager_at: { $exists: false } },
						{ manager_at: null }
					]
				}
			]
		}).select('client_id telephone date chat_team team user_list manager_id manager_at').lean();
		
		console.log(`✅ Найдено ${formsWithoutUserList.length} форм без user_list, manager_id и manager_at за период`);
		
		console.log(`📊 Всего форм за день: ${formsWithoutUserList.length}`);
		console.log(`✅ Отфильтровано форм (нет user_list, manager_id и manager_at): ${formsWithoutUserList.length}`);
		
		// Проверяем, есть ли вообще какие-то формы в коллекции filled_forms
		const totalForms = await FormModel.countDocuments({});
		console.log(`📊 ВСЕГО форм в коллекции filled_forms: ${totalForms}`);
		
		// Проверяем, есть ли формы с user_list (используем строки для даты!)
		// Фильтруем только команды A и B в рамках смены
		const formsWithUserList = await FormModel.countDocuments({
			$or: [
				{ team: { $in: ['A', 'B'] } },
				{ chat_team: { $in: ['A', 'B'] } }
			],
			date: {
				$gte: shiftStartStr,
				$lt: shiftEndStr
			},
			user_list: { $exists: true, $ne: null, $not: { $size: 0 } }
		});
		
		console.log(`📊 Форм С user_list за день: ${formsWithUserList}`);
		console.log(`📊 Форм БЕЗ user_list за день: ${formsWithoutUserList.length}`);
		
		// Отладка: показываем первые 3 формы
		if (formsWithoutUserList.length > 0) {
			console.log(`📋 Примеры форм без user_list (первые 3):`);
			for (let idx = 0; idx < Math.min(3, formsWithoutUserList.length); idx++) {
				const form = formsWithoutUserList[idx];
				const clientId = form.client_id?.$numberLong || form.client_id;
				const phone = await getPhoneByClientId(clientId) || 'не указан';
				console.log(`  ${idx + 1}. Client ID: ${form.client_id}, Телефон: ${phone}, Date: ${form.date}, user_list: ${JSON.stringify(form.user_list)}`);
			}
		}
		
		// Функция для динамического определения названия листа
		function getSheetName(month, year) {
			const monthNames = [
				'January', 'February', 'March', 'April', 'May', 'June',
				'July', 'August', 'September', 'October', 'November', 'December'
			];
			const monthName = monthNames[month - 1];
			const yearShort = year.toString().slice(-2);
			return `${monthName} '${yearShort}`;
		}
		
		const sheetName = getSheetName(utcMonth, utcYear);
		
		console.log(`\n📋 ОТЛАДКА ДАТЫ:`);
		console.log(`  - Переданная дата UTC: ${utcDay}.${utcMonth}.${utcYear}`);
		console.log(`  - UTC Month (0-11): ${searchDate.getUTCMonth()}, конвертированный: ${utcMonth}`);
		console.log(`  - ИСПОЛЬЗУЕМ ЛИСТ: "${sheetName}"`);
		
		// Парсим данные БЕЗ фильтрации по дате (передаем null для day и month)
		// Это нужно, чтобы найти все заклейменные лиды в месяце, независимо от даты в lead_id
		// Парсим только команду A
		console.log(`\n📊 Парсинг команды A...`);
		const parsedDataA = await parser.parseSheetData(spreadsheetIdA, sheetName, null, null);
		
		let parsedData = parsedDataA;
		
		console.log(`📊 Получено лидов из таблиц (без фильтрации): ${parsedData.length}`);
		console.log(`📊 Из команды A: ${parsedDataA.length}`);
		
		// Сохраняем исходные данные ДО фильтрации для последующего добавления заклейменных лидов
		const allParsedData = [...parsedData];
		
		// Отладка: показываем примеры client_id для проверки формата
		console.log(`\n🔍 ОТЛАДКА: Примеры client_id из первых 5 лидов:`);
		parsedData.slice(0, 5).forEach((lead, idx) => {
			const dateInfo = parser.extractDateFromLeadId(lead.client_id);
			const phone = lead.телефон || 'не указан';
			console.log(`  ${idx + 1}. client_id: "${lead.client_id}", Телефон: ${phone} -> dateInfo:`, dateInfo ? `${dateInfo.day}.${dateInfo.month}` : 'НЕ РАСПОЗНАН');
		});
		
		// Фильтруем лиды по запрошенной дате (важно для правильного подсчета!)
		const filteredParsedData = parser.filterByDate(parsedData, utcDay, utcMonth);
		console.log(`\n📅 Отфильтровано лидов за ${utcDay}.${utcMonth}: ${filteredParsedData.length} из ${parsedData.length}`);
		
		// Используем ОТФИЛЬТРОВАННЫЕ данные для дальнейшей обработки
		parsedData = filteredParsedData;
		
		console.log(`📊 После фильтрации по дате в client_id: ${parsedData.length} лидов`);
		
		// Определяем дату для поиска заклейменных лидов
		// ВАЖНО: всегда используем день запроса, а не определяем по времени смены
		// Если запрос за 3 число - ищем заклейменные за 3 число
		const isShiftAEnded = utcHour >= 4 && utcHour < 14; // Смена A закончилась если: час >= 4 && час < 14 UTC
		const isShiftBEnded = utcHour >= 1 && utcHour < 13; // Смена B закончилась если: час >= 1 && час < 13 UTC
		
		// Всегда используем день запроса для поиска заклейменных лидов
		const searchDateStr = `${utcYear}-${utcMonth.toString().padStart(2, '0')}-${utcDay.toString().padStart(2, '0')}`;
		
		console.log(`\n📅 Дата для поиска заклейменных лидов: ${searchDateStr}`);
		console.log(`  - Запрошенный день: ${utcDay}.${utcMonth}.${utcYear}`);
		console.log(`  - Текущий час UTC: ${utcHour}`);
		console.log(`  - Смена A закончилась: ${isShiftAEnded}`);
		console.log(`  - Смена B закончилась: ${isShiftBEnded}`);
		
		// Получаем менеджеров для проверки
		let managersToCheck = [];
		if (isShiftAEnded && isShiftBEnded) {
			managersToCheck = await UserModel.find({
				team: { $in: ['A', 'B'] }
			}).select('manager_id team name email').lean();
		} else {
			managersToCheck = await managerUtils.getWorkingManagersAB();
		}
		
		// Получаем заклейменные лиды
		const claimedData = []; // За текущую смену (день запроса)
		const allClaimedData = []; // ВСЕ заклейменные лиды за все дни (для сопоставления)
		
		for (const manager of managersToCheck) {
			try {
				const claimedOrdersClientId = await UserModel.find({ 
					manager_id: manager.manager_id, 
					team: manager.team 
				}).select('claim_log');
				
				if (claimedOrdersClientId.length > 0) {
					const claimLog = claimedOrdersClientId[0].claim_log;
					
					// Собираем ВСЕ заклейменные лиды за все дни для сопоставления
					if (claimLog && claimLog instanceof Map) {
						claimLog.forEach((orders, date) => {
							if (orders && Array.isArray(orders)) {
								orders.forEach(order => {
									if (order && order.client_id) {
										allClaimedData.push({
											manager_id: manager.manager_id,
											team: manager.team,
											client_id: order.client_id,
											claim_date: date,
											is_night_claim: order.is_night_claim || false
										});
									}
								});
							}
						});
					}
					
					// За текущую смену (только день запроса - обычные и ночные за этот день)
					if (claimLog && claimLog.has(searchDateStr)) {
						const orders = claimLog.get(searchDateStr);
						if (orders && orders.length > 0) {
							orders.forEach(order => {
								if (order && order.client_id) {
									claimedData.push({
										manager_id: manager.manager_id,
										team: manager.team,
										client_id: order.client_id,
										claim_date: searchDateStr,
										is_night_claim: order.is_night_claim || false
									});
								}
							});
						}
					}
				}
			} catch (error) {
				console.log(`Ошибка получения заклейменных лидов для ${manager.manager_id}: ${error.message}`);
			}
		}
		
		console.log(`\n📊 Заклейменные лиды:`);
		console.log(`  - За текущую смену (${searchDateStr}): ${claimedData.length}`);
		console.log(`  - Всего заклейменных (все дни): ${allClaimedData.length}`);
		
		// ИСПРАВЛЕНИЕ: Добавляем лиды, которые заклеймены в запрошенный день,
		// но имеют другую дату в client_id (например, форма создана 6-го, а заклеймлена 7-го)
		// Создаем Set из всех идентификаторов заклейменных лидов за запрошенный день
		const claimedIdsForSearchDate = new Set();
		claimedData.forEach(claim => {
			// Добавляем client_id как есть
			if (claim.client_id) {
				claimedIdsForSearchDate.add(claim.client_id);
				claimedIdsForSearchDate.add(claim.client_id.toString());
			}
			// Добавляем числовой ID
			const numericId = extractNumericClientId(claim.client_id);
			if (numericId) {
				claimedIdsForSearchDate.add(numericId);
				claimedIdsForSearchDate.add(numericId.toString());
			}
		});
		
		// Также проверяем allClaimedData для лидов с claim_date = searchDateStr
		allClaimedData.forEach(claim => {
			if (claim.claim_date === searchDateStr) {
				if (claim.client_id) {
					claimedIdsForSearchDate.add(claim.client_id);
					claimedIdsForSearchDate.add(claim.client_id.toString());
				}
				const numericId = extractNumericClientId(claim.client_id);
				if (numericId) {
					claimedIdsForSearchDate.add(numericId);
					claimedIdsForSearchDate.add(numericId.toString());
				}
			}
		});
		
		// Создаем Set из идентификаторов уже отфильтрованных лидов для быстрой проверки
		// Используем комбинацию client_id и numericId для уникальной идентификации
		const filteredLeadKeys = new Set();
		parsedData.forEach(lead => {
			const leadClientId = lead.client_id;
			const leadNumericId = extractNumericClientId(lead.телефон);
			// Создаем уникальный ключ для каждого лида
			if (leadClientId) {
				filteredLeadKeys.add(`client_id:${leadClientId}`);
				filteredLeadKeys.add(`client_id:${leadClientId.toString()}`);
			}
			if (leadNumericId) {
				filteredLeadKeys.add(`numeric:${leadNumericId}`);
				filteredLeadKeys.add(`numeric:${leadNumericId.toString()}`);
			}
			// Также добавляем комбинацию для более надежной проверки
			if (leadClientId && leadNumericId) {
				filteredLeadKeys.add(`both:${leadClientId}:${leadNumericId}`);
			}
		});
		
		// Добавляем лиды из исходного набора, которые заклеймены в запрошенный день,
		// но были отфильтрованы из-за другой даты в client_id
		// ВАЖНО: включаем только лиды с датой в client_id = запрошенная дата ИЛИ предыдущий день (-1 день)
		// НЕ включаем лиды с датой в client_id больше запрошенной даты (+1 день)
		let addedCount = 0;
		let skippedFutureDateCount = 0;
		allParsedData.forEach(lead => {
			// Проверяем, есть ли этот лид в заклейменных за запрошенный день
			const leadClientId = lead.client_id;
			const leadNumericId = extractNumericClientId(lead.телефон);
			
			const isClaimed = (leadClientId && claimedIdsForSearchDate.has(leadClientId)) ||
			                  (leadClientId && claimedIdsForSearchDate.has(leadClientId.toString())) ||
			                  (leadNumericId && claimedIdsForSearchDate.has(leadNumericId)) ||
			                  (leadNumericId && claimedIdsForSearchDate.has(leadNumericId.toString()));
			
			// Извлекаем дату из client_id лида
			const leadDateInfo = parser.extractDateFromLeadId(leadClientId);
			let isDateValid = false;
			
			if (leadDateInfo) {
				// Проверяем, что дата в client_id <= запрошенной дате (только -1 день или текущий день)
				// Если запрашиваем за 7-е число, включаем только лиды с датой 6-го или 7-го (не 8-го)
				if (leadDateInfo.month === utcMonth) {
					// Тот же месяц
					if (leadDateInfo.day === utcDay) {
						// Тот же день - ОК
						isDateValid = true;
					} else if (leadDateInfo.day === utcDay - 1) {
						// Предыдущий день (-1 день) - ОК
						isDateValid = true;
					}
					// Если leadDateInfo.day > utcDay - НЕ включаем (будущая дата)
				} else if (leadDateInfo.month === utcMonth - 1 && utcDay === 1) {
					// Случай перехода через месяц: запрашиваем 1-е число, а лид с датой последнего дня предыдущего месяца
					// Это сложный случай, но для простоты не включаем такие лиды
					isDateValid = false;
				}
			} else {
				// Если не удалось извлечь дату из client_id, не добавляем такой лид
				isDateValid = false;
			}
			
			// Проверяем, что лид еще не добавлен в parsedData
			// Лид считается уже добавленным, если есть совпадение по client_id ИЛИ по numericId
			const alreadyInFiltered = (leadClientId && filteredLeadKeys.has(`client_id:${leadClientId}`)) ||
			                          (leadClientId && filteredLeadKeys.has(`client_id:${leadClientId.toString()}`)) ||
			                          (leadNumericId && filteredLeadKeys.has(`numeric:${leadNumericId}`)) ||
			                          (leadNumericId && filteredLeadKeys.has(`numeric:${leadNumericId.toString()}`));
			
			// Если лид заклеймен, дата валидна (текущий день или -1 день), и не в отфильтрованном списке - добавляем
			if (isClaimed && isDateValid && !alreadyInFiltered) {
				parsedData.push(lead);
				addedCount++;
				// Добавляем в filteredLeadKeys, чтобы не дублировать
				if (leadClientId) {
					filteredLeadKeys.add(`client_id:${leadClientId}`);
					filteredLeadKeys.add(`client_id:${leadClientId.toString()}`);
				}
				if (leadNumericId) {
					filteredLeadKeys.add(`numeric:${leadNumericId}`);
					filteredLeadKeys.add(`numeric:${leadNumericId.toString()}`);
				}
				if (leadClientId && leadNumericId) {
					filteredLeadKeys.add(`both:${leadClientId}:${leadNumericId}`);
				}
			} else if (isClaimed && !isDateValid) {
				// Лид заклеймен, но дата в client_id больше запрошенной - пропускаем
				skippedFutureDateCount++;
			}
		});
		
		if (addedCount > 0) {
			console.log(`\n✅ Добавлено ${addedCount} лидов, заклейменных ${searchDateStr}, но с другой датой в client_id (только -1 день)`);
		}
		if (skippedFutureDateCount > 0) {
			console.log(`\n⏭️ Пропущено ${skippedFutureDateCount} лидов, заклейменных ${searchDateStr}, но с датой в client_id больше запрошенной (+1 день и больше)`);
		}
		
		// Создаем кеш для телефонов из коллекции clients
		// Собираем все уникальные client_id для батч-загрузки
		const allClientIds = new Set();
		claimedData.forEach(claim => {
			const numericId = extractNumericClientId(claim.client_id);
			if (numericId) allClientIds.add(numericId);
		});
		allClaimedData.forEach(claim => {
			const numericId = extractNumericClientId(claim.client_id);
			if (numericId) allClientIds.add(numericId);
		});
		parsedData.forEach(lead => {
			const numericId = extractNumericClientId(lead.телефон);
			if (numericId) allClientIds.add(numericId);
		});
		formsWithoutUserList.forEach(form => {
			const clientId = form.client_id?.$numberLong || form.client_id;
			const numericId = extractNumericClientId(clientId);
			if (numericId) allClientIds.add(numericId);
		});
		
		console.log(`📞 Загружаю телефоны для ${allClientIds.size} уникальных client_id...`);
		
		// Загружаем все телефоны одним батч-запросом
		const phoneCache = new Map();
		if (allClientIds.size > 0) {
			const clientIdsArray = Array.from(allClientIds);
			const clients = await mongoose.connection.db.collection('clients').find({
				'id': { $in: clientIdsArray }
			}).toArray();
			
			clients.forEach(client => {
				if (client && client.id && client.number && Array.isArray(client.number) && client.number.length > 0) {
					phoneCache.set(Number(client.id), client.number[0]);
				}
			});
		}
		
		console.log(`✅ Загружено ${phoneCache.size} телефонов в кеш`);
		
		// Функция для получения телефона из кеша
		const getPhoneFromCache = (clientId) => {
			const numericId = extractNumericClientId(clientId);
			return numericId ? phoneCache.get(numericId) || null : null;
		};
		
		// Функция для нормализации телефона (убираем пробелы, дефисы, скобки и т.д.)
		const normalizePhone = (phone) => {
			if (!phone) return null;
			return phone.toString().replace(/[\s\-\(\)]/g, '').trim();
		};
		
		// Создаем обратный индекс: телефон -> claim для быстрого поиска
		// Индексируем и по телефону из БД, и по формату #c{число}
		// Используем нормализованные телефоны для более точного сопоставления
		const phoneToClaimMap = new Map();
		claimedData.forEach(claim => {
			const numericId = extractNumericClientId(claim.client_id);
			const phone = getPhoneFromCache(claim.client_id);
			
			// Индексируем по нормализованному телефону из БД
			if (phone) {
				const normalizedPhone = normalizePhone(phone);
				if (normalizedPhone) {
					if (!phoneToClaimMap.has(normalizedPhone)) {
						phoneToClaimMap.set(normalizedPhone, claim);
					}
				}
			}
			
			// Индексируем по формату #c{число}
			if (numericId) {
				const phoneKeyWithPrefix = `#c${numericId}`;
				if (!phoneToClaimMap.has(phoneKeyWithPrefix)) {
					phoneToClaimMap.set(phoneKeyWithPrefix, claim);
				}
			}
		});
		allClaimedData.forEach(claim => {
			const numericId = extractNumericClientId(claim.client_id);
			const phone = getPhoneFromCache(claim.client_id);
			
			// Индексируем по нормализованному телефону из БД
			if (phone) {
				const normalizedPhone = normalizePhone(phone);
				if (normalizedPhone) {
					if (!phoneToClaimMap.has(normalizedPhone)) {
						phoneToClaimMap.set(normalizedPhone, claim);
					}
				}
			}
			
			// Индексируем по формату #c{число}
			if (numericId) {
				const phoneKeyWithPrefix = `#c${numericId}`;
				if (!phoneToClaimMap.has(phoneKeyWithPrefix)) {
					phoneToClaimMap.set(phoneKeyWithPrefix, claim);
				}
			}
		});
		
		console.log(`📞 Создан индекс телефонов: ${phoneToClaimMap.size} уникальных телефонов`);
		
		// Сопоставляем данные
		const matchedData = [];
		const unmatchedClaims = [];
		const unmatchedLeads = [];
		let phoneMatchCount = 0;
		let exactMatchCount = 0;
		
		// Создаем Map для быстрого поиска заклейменных лидов (за текущую смену)
		const claimedMap = new Map();
		claimedData.forEach(claim => {
			const numericId = Number(claim.client_id);
			// Добавляем различные варианты ключей только если они валидны
			if (!isNaN(numericId) && numericId > 0) {
				claimedMap.set(numericId, claim);
				claimedMap.set(numericId.toString(), claim);
			}
			claimedMap.set(claim.client_id, claim);
			claimedMap.set(claim.client_id.toString(), claim);
		});
		
		// Создаем Map для поиска ВСЕХ заклейменных лидов (все дни)
		const allClaimedMap = new Map();
		allClaimedData.forEach(claim => {
			const numericId = Number(claim.client_id);
			if (!isNaN(numericId) && numericId > 0) {
				if (!allClaimedMap.has(numericId)) {
					allClaimedMap.set(numericId, claim);
				}
				if (!allClaimedMap.has(numericId.toString())) {
					allClaimedMap.set(numericId.toString(), claim);
				}
			}
			if (!allClaimedMap.has(claim.client_id)) {
				allClaimedMap.set(claim.client_id, claim);
			}
			if (!allClaimedMap.has(claim.client_id.toString())) {
				allClaimedMap.set(claim.client_id.toString(), claim);
			}
		});
		
		// Проверяем каждый лид из таблиц
		console.log(`🔄 Начинаю сопоставление ${parsedData.length} лидов из таблиц...`);
		let processedCount = 0;
		// Собираем обновления для батч-выполнения
		const updatesToApply = [];
		for (const lead of parsedData) {
			processedCount++;
			if (processedCount % 500 === 0) {
				console.log(`  Обработано ${processedCount} из ${parsedData.length} лидов...`);
			}
			const clientId = lead.client_id;
			const phone = lead.телефон;
			let matched = false;
			let foundClaim = null;
			
			// Извлекаем числовой ID из телефона
			let numericIdFromPhone = null;
			if (phone && phone.includes('#c')) {
				const phoneMatch = phone.match(/#c(\d+)/);
				if (phoneMatch) {
					numericIdFromPhone = Number(phoneMatch[1]);
				}
			}
			
			// Отладка для конкретного случая
			if (phone && phone.includes('#c72788')) {
				console.log(`\n🔍 ОТЛАДКА для #c72788:`);
				console.log(`  client_id (lead_id): ${clientId}`);
				console.log(`  phone: ${phone}`);
				console.log(`  numericIdFromPhone: ${numericIdFromPhone}`);
				console.log(`  claimedMap.has(${numericIdFromPhone}): ${claimedMap.has(numericIdFromPhone)}`);
				console.log(`  claimedMap.has(${clientId}): ${claimedMap.has(clientId)}`);
				console.log(`  allClaimedMap.has(${numericIdFromPhone}): ${allClaimedMap.has(numericIdFromPhone)}`);
				console.log(`  phoneToClaimMap.has('${phone.trim()}'): ${phoneToClaimMap.has(phone.trim())}`);
				console.log(`  phoneToClaimMap.has('#c72788'): ${phoneToClaimMap.has('#c72788')}`);
			}
			
			// Сначала ищем в claimedMap (за текущую смену)
			if (numericIdFromPhone && claimedMap.has(numericIdFromPhone)) {
				foundClaim = claimedMap.get(numericIdFromPhone);
			} else if (claimedMap.has(clientId)) {
				foundClaim = claimedMap.get(clientId);
			}
			// Если не нашли в текущей смене, ищем в allClaimedMap (все дни)
			else if (numericIdFromPhone && allClaimedMap.has(numericIdFromPhone)) {
				foundClaim = allClaimedMap.get(numericIdFromPhone);
			} else if (allClaimedMap.has(clientId)) {
				foundClaim = allClaimedMap.get(clientId);
			}
			// Если не нашли по client_id, пробуем найти по телефону из обратного индекса
			if (!foundClaim && phone && phone.trim()) {
				const phoneKey = phone.trim();
				foundClaim = phoneToClaimMap.get(phoneKey) || null;
				if (!foundClaim) {
					const normalizedPhone = normalizePhone(phone);
					if (normalizedPhone) {
						foundClaim = phoneToClaimMap.get(normalizedPhone) || null;
					}
				}
			}
			
			// Отладка результата
			if (phone && phone.includes('#c72788')) {
				console.log(`  foundClaim: ${foundClaim ? `ДА (manager: ${foundClaim.manager_id}, client_id: ${foundClaim.client_id})` : 'НЕТ'}`);
			}
			
			if (foundClaim) {
				// Лид найден (заклеймен) - добавляем в matchedData
				const isFromCurrentShift = foundClaim.claim_date === searchDateStr;
				
				if (numericIdFromPhone) {
					phoneMatchCount++;
				} else {
					exactMatchCount++;
				}
				
				// Извлекаем дату занесения из lead ID
				const dateInfo = parser.extractDateFromLeadId(lead.client_id);
				const enteredDate = dateInfo ? 
					`${dateInfo.day.toString().padStart(2, '0')}.${dateInfo.month.toString().padStart(2, '0')}.${utcYear}` : 
					null;
				
				matchedData.push({
					...lead,
					claimed_by: foundClaim.manager_id,
					claimed_team: foundClaim.team,
					claimed_date: foundClaim.claim_date,
					entered_date: enteredDate,
					is_claimed: true,
					match_type: numericIdFromPhone ? 'phone_numeric_id' : 'exact_client_id',
					matched_numeric_id: numericIdFromPhone,
					is_from_current_shift: isFromCurrentShift
				});
				
				// Собираем обновления для батч-выполнения (только если это за текущую смену)
				if (isFromCurrentShift) {
					updatesToApply.push({
						manager_id: foundClaim.manager_id,
						client_id: foundClaim.client_id,
						lead_id: lead.client_id,
						status: lead.статус_заказа || 'Не указан'
					});
				}
				
				// Удаляем из claimedMap ВСЕГДА, если claim был найден в таблицах
				// Это нужно, чтобы claim не попал в unmatchedClaims
				// Проверяем, что это claim за текущую смену (только такие есть в claimedMap)
				if (foundClaim.claim_date === searchDateStr) {
					if (numericIdFromPhone) {
						claimedMap.delete(numericIdFromPhone);
						claimedMap.delete(numericIdFromPhone.toString());
					}
					claimedMap.delete(foundClaim.client_id);
					claimedMap.delete(Number(foundClaim.client_id));
					claimedMap.delete(foundClaim.client_id.toString());
				}
				
				matched = true;
			}
			
			if (!matched) {
				// Перед добавлением в unmatchedLeads проверяем, не был ли лид заклеймен
				// Используем уже созданные Map'ы для быстрого поиска
				let wasClaimed = false;
				let foundClaimForMatch = null;
				
				// Проверяем по numericIdFromPhone
				if (numericIdFromPhone && allClaimedMap.has(numericIdFromPhone)) {
					wasClaimed = true;
					foundClaimForMatch = allClaimedMap.get(numericIdFromPhone);
				}
				// Проверяем по clientId
				else if (allClaimedMap.has(clientId)) {
					wasClaimed = true;
					foundClaimForMatch = allClaimedMap.get(clientId);
				}
				// Проверяем по телефону через обратный индекс
				else if (phone && phone.trim()) {
					const phoneKey = phone.trim();
					foundClaimForMatch = phoneToClaimMap.get(phoneKey);
					if (!foundClaimForMatch) {
						const normalizedPhone = normalizePhone(phone);
						if (normalizedPhone) {
							foundClaimForMatch = phoneToClaimMap.get(normalizedPhone);
						}
					}
					if (foundClaimForMatch) {
						wasClaimed = true;
					}
				}
				
				if (!wasClaimed) {
					unmatchedLeads.push({
						...lead,
						is_claimed: false
					});
				} else {
					// Лид был заклеймен, но не найден - добавляем в matchedData
					
					if (foundClaimForMatch) {
						const dateInfo = parser.extractDateFromLeadId(lead.client_id);
						const enteredDate = dateInfo ? 
							`${dateInfo.day.toString().padStart(2, '0')}.${dateInfo.month.toString().padStart(2, '0')}.${utcYear}` : 
							null;
						
						matchedData.push({
							...lead,
							claimed_by: foundClaimForMatch.manager_id,
							claimed_team: foundClaimForMatch.team,
							claimed_date: foundClaimForMatch.claim_date,
							entered_date: enteredDate,
							is_claimed: true,
							match_type: 'found_after_check',
							matched_numeric_id: numericIdFromPhone || extractNumericClientId(foundClaimForMatch.client_id),
							is_from_current_shift: foundClaimForMatch.claim_date === searchDateStr
						});
						
						// Удаляем из claimedMap, если это claim за текущую смену
						// Это нужно, чтобы claim не попал в unmatchedClaims
						if (foundClaimForMatch.claim_date === searchDateStr) {
							const claimNumericId = extractNumericClientId(foundClaimForMatch.client_id);
							if (claimNumericId) {
								claimedMap.delete(claimNumericId);
								claimedMap.delete(claimNumericId.toString());
							}
							if (numericIdFromPhone) {
								claimedMap.delete(numericIdFromPhone);
								claimedMap.delete(numericIdFromPhone.toString());
							}
							claimedMap.delete(foundClaimForMatch.client_id);
							claimedMap.delete(Number(foundClaimForMatch.client_id));
							claimedMap.delete(foundClaimForMatch.client_id.toString());
						}
					}
				}
			}
		}
		
		console.log(`✅ Сопоставление завершено. Найдено совпадений: ${matchedData.length}`);
		
		// Применяем батч-обновления claim_log
		if (updatesToApply.length > 0) {
			console.log(`📝 Применяю ${updatesToApply.length} обновлений claim_log...`);
			// Группируем обновления по manager_id для оптимизации
			const updatesByManager = new Map();
			updatesToApply.forEach(update => {
				if (!updatesByManager.has(update.manager_id)) {
					updatesByManager.set(update.manager_id, []);
				}
				updatesByManager.get(update.manager_id).push(update);
			});
			
			// Выполняем обновления параллельно для каждого менеджера
			await Promise.all(Array.from(updatesByManager.entries()).map(async ([managerId, updates]) => {
				for (const update of updates) {
					try {
						await UserModel.findOneAndUpdate(
							{ 
								manager_id: managerId,
								[`claim_log.${searchDateStr}`]: { $elemMatch: { client_id: update.client_id } }
							},
							{ 
								$set: { 
									[`claim_log.${searchDateStr}.$.lead_id`]: update.lead_id,
									[`claim_log.${searchDateStr}.$.status`]: update.status
								}
							}
						);
					} catch (error) {
						console.log(`⚠️ Ошибка обновления claim_log для ${managerId}, client_id ${update.client_id}: ${error.message}`);
					}
				}
			}));
			console.log(`✅ Обновления claim_log применены`);
		}
		
		// Оставшиеся заклейменные лиды (которых нет в таблицах)
		// Фильтруем только команды A и B
		const seenClaimIds = new Set();
		claimedMap.forEach((claim, key) => {
			// Добавляем только уникальные claims (по client_id) и только команды A и B
			// manager_id может быть из двух букв (GC, MB, VB и т.д.) - это уже учтено, так как это строка
			if (!seenClaimIds.has(claim.client_id) && (claim.team === 'A' || claim.team === 'B')) {
				unmatchedClaims.push(claim);
				seenClaimIds.add(claim.client_id);
			}
		});
		
		// Считаем уникальные client_id в claimedData
		const uniqueClaimedClientIds = new Set(claimedData.map(c => c.client_id));
		
		// Подсчитываем дубликаты
		const clientIdCounts = {};
		claimedData.forEach(claim => {
			clientIdCounts[claim.client_id] = (clientIdCounts[claim.client_id] || 0) + 1;
		});
		const duplicateCount = Object.values(clientIdCounts).filter(count => count > 1).length;
		const totalDuplicates = claimedData.length - uniqueClaimedClientIds.size;
		
		// Показываем топ-5 дубликатов
		const sortedDuplicates = Object.entries(clientIdCounts)
			.filter(([id, count]) => count > 1)
			.sort((a, b) => b[1] - a[1])
			.slice(0, 5);
		
		console.log(`\n🔍 ДИАГНОСТИКА:
- Всего заклеймлено: ${claimedData.length}
- Уникальных client_id: ${uniqueClaimedClientIds.size}
- Дубликатов client_id: ${duplicateCount} (${totalDuplicates} записей-дубликатов)
- Совпало с таблицами: ${matchedData.length}
  * По телефону: ${phoneMatchCount}
  * По exact client_id: ${exactMatchCount}
- Не найдено в таблицах (unique): ${unmatchedClaims.length}
- Всего лидов в таблицах: ${parsedData.length}
- Не заклеймлено лидов в таблицах: ${unmatchedLeads.length}
- Math: ${claimedData.length} - ${matchedData.length} - ${unmatchedClaims.length} = ${claimedData.length - matchedData.length - unmatchedClaims.length}
- Unique math: ${uniqueClaimedClientIds.size} = ${matchedData.length} + ${unmatchedClaims.length} = ${matchedData.length + unmatchedClaims.length}
`);

		if (sortedDuplicates.length > 0) {
			console.log('\n📋 Топ-5 дубликатов client_id:');
			sortedDuplicates.forEach(([clientId, count], i) => {
				// Находим телефон для этого client_id из matchedData или claimedData
				let phone = 'не указан';
				const matchedLead = matchedData.find(lead => lead.client_id === clientId || lead.client_id?.toString() === clientId?.toString());
				if (matchedLead && matchedLead.телефон) {
					phone = matchedLead.телефон;
				} else {
					const claim = claimedData.find(c => c.client_id === clientId || c.client_id?.toString() === clientId?.toString());
					if (claim && claim.phone) {
						phone = claim.phone;
					}
				}
				console.log(`  ${i+1}. client_id "${clientId}", Телефон: ${phone}: встречается ${count} раз`);
			});
		}
		
		// Показываем примеры заклейменных лидов для отладки
		console.log('\n📋 Примеры заклейменных лидов (первые 5):');
		claimedData.slice(0, 5).forEach((claim, i) => {
			// Пытаемся найти телефон в matchedData
			let phone = 'не указан';
			const matchedLead = matchedData.find(lead => 
				lead.client_id === claim.client_id || 
				lead.client_id?.toString() === claim.client_id?.toString() ||
				(lead.matched_numeric_id && Number(claim.client_id) === lead.matched_numeric_id)
			);
			if (matchedLead && matchedLead.телефон) {
				phone = matchedLead.телефон;
			} else if (claim.client_id && !isNaN(Number(claim.client_id))) {
				phone = `#c${claim.client_id}`;
			}
			console.log(`  ${i+1}. client_id: ${claim.client_id} (type: ${typeof claim.client_id}), Телефон: ${phone}, manager: ${claim.manager_id}, team: ${claim.team}`);
		});
		
		// Функция для извлечения leadID из client_id
		function extractLeadId(clientId) {
			if (!clientId) return null;
			
			if (clientId.startsWith('не указан клиент айди и префикс менеджера')) {
				const parts = clientId.split(' ');
				return parts[parts.length - 1];
			} else if (clientId.startsWith('не указан префикс менеджера')) {
				const parts = clientId.split(' ');
				return parts[parts.length - 1];
			} else if (clientId.startsWith('не указан клиент айди')) {
				const parts = clientId.split(' ');
				return parts[parts.length - 1];
			} else {
				return clientId;
			}
		}
		
		// Собираем дубликаты
		const duplicates = await Promise.all(Object.entries(clientIdCounts)
			.filter(([id, count]) => count > 1)
				.map(async ([clientId, count]) => {
				// Находим телефон для этого client_id
				const numericClientId = extractNumericClientId(clientId);
				let phone = null;
				
				// Сначала пытаемся найти в matchedData
				const matchedLead = matchedData.find(lead => 
					lead.client_id === clientId || 
					lead.client_id?.toString() === clientId?.toString() ||
					lead.matched_numeric_id === numericClientId
				);
				if (matchedLead && matchedLead.телефон) {
					// Если в matchedLead есть телефон, ищем его в кеше
					const phoneFromCache = numericClientId ? getPhoneFromCache(numericClientId) : null;
					phone = phoneFromCache || matchedLead.телефон;
				} else if (numericClientId) {
					// Ищем телефон в кеше
					phone = getPhoneFromCache(numericClientId);
				}
				
				return {
					client_id: numericClientId ? `#c${numericClientId}` : (clientId && !isNaN(Number(clientId)) ? `#c${clientId}` : clientId), // client_id в формате #c{число}
					telephone: phone || null, // Номер телефона из коллекции clients
					times_claimed: count,
					managers: claimedData
						.filter(c => c.client_id === clientId || c.client_id?.toString() === clientId?.toString())
						.map(c => ({
							manager_id: c.manager_id,
							team: c.team
						}))
				};
			}));
		
		// Сортируем дубликаты
		duplicates.sort((a, b) => b.times_claimed - a.times_claimed);
		
		// Статистика
		const stats = {
			claimed_but_not_in_table: unmatchedClaims.length,
			in_table_but_not_claimed: unmatchedLeads.length,
			matched: matchedData.length,
			total_leads_in_table: parsedData.length,
			total_claimed: claimedData.length,
			unique_claimed: uniqueClaimedClientIds.size,
			duplicates_count: duplicates.length,
			total_duplicate_claims: totalDuplicates
		};
		
		// Формируем красивый вывод данных
		// Фильтруем результаты: где есть manager_id - по нему и команде, где нет - только по команде
		const output = {
			// 1. Заклеймен и занесен (matched) - есть manager_id и team
			claimed_and_entered: await Promise.all(matchedData
				.filter(lead => lead.claimed_team === 'A' || lead.claimed_team === 'B')
				.map(async lead => {
					// Извлекаем дату занесения из lead ID
					const dateInfo = parser.extractDateFromLeadId(lead.client_id);
					const enteredDate = dateInfo ? 
						`${dateInfo.day.toString().padStart(2, '0')}.${dateInfo.month.toString().padStart(2, '0')}.${utcYear}` : 
						null;
					
					// Используем дату заклеймления из matchedData
					const claimedDate = lead.claimed_date || searchDateStr;
					const claimedDateFormatted = claimedDate ? claimedDate.split('-').reverse().join('.') : null;
					
					// Извлекаем числовой client_id для поиска телефона
					const numericClientId = lead.matched_numeric_id || extractNumericClientId(lead.телефон);
					const phone = numericClientId ? getPhoneFromCache(numericClientId) : null;
					
					return {
						client_id: numericClientId ? `#c${numericClientId}` : null, // client_id в формате #c{число}
						telephone: phone || lead.телефон || null, // Номер телефона из коллекции clients
						manager_id: lead.claimed_by,
						team: lead.claimed_team,
						leadID: lead.client_id,
						claimed_date: claimedDateFormatted,
						entered_date: enteredDate,
						dates_match: enteredDate && claimedDateFormatted ? 
							enteredDate === claimedDateFormatted : null
					};
				})),
			
			// 2. Занесен и не заклеймен (unmatched leads) - НЕТ manager_id, но есть данные из таблиц A/B
			entered_but_not_claimed: await Promise.all(unmatchedLeads.map(async lead => {
				// Извлекаем дату занесения из lead ID
				const dateInfo = parser.extractDateFromLeadId(lead.client_id);
				const enteredDate = dateInfo ? 
					`${dateInfo.day.toString().padStart(2, '0')}.${dateInfo.month.toString().padStart(2, '0')}.${utcYear}` : 
					null;
				
				// Проверяем, не был ли лид заклеймен в другой день
				// Ищем в allClaimedData по телефону (#cXXXX) или по client_id
				let claimInOtherDay = null;
				
				// Извлекаем числовой ID из телефона
				let numericIdFromPhone = null;
				if (lead.телефон && lead.телефон.includes('#c')) {
					const phoneMatch = lead.телефон.match(/#c(\d+)/);
					if (phoneMatch) {
						numericIdFromPhone = Number(phoneMatch[1]);
					}
				}
				
				// Ищем телефон в кеше
				const numericClientId = numericIdFromPhone || extractNumericClientId(lead.телефон);
				const phone = numericClientId ? getPhoneFromCache(numericClientId) : null;
				
				// Ищем в allClaimedData (все заклейменные лиды за все дни)
				const foundClaim = allClaimedData.find(claim => {
					// Проверка по числовому ID из телефона
					if (numericIdFromPhone && Number(claim.client_id) === numericIdFromPhone) {
						return true;
					}
					// Проверка по client_id
					if (claim.client_id === lead.client_id || 
					    claim.client_id?.toString() === lead.client_id?.toString()) {
						return true;
					}
					// Проверка по телефону в формате #cXXXX
					if (lead.телефон && claim.client_id) {
						const claimNumericId = Number(claim.client_id);
						if (!isNaN(claimNumericId) && lead.телефон.includes(`#c${claimNumericId}`)) {
							return true;
						}
					}
					return false;
				});
				
				if (foundClaim && foundClaim.claim_date !== searchDateStr) {
					// Лид был заклеймен в другой день
					const claimedDateFormatted = foundClaim.claim_date ? foundClaim.claim_date.split('-').reverse().join('.') : null;
					claimInOtherDay = {
						claimed_date: claimedDateFormatted,
						manager_id: foundClaim.manager_id,
						team: foundClaim.team
					};
				}
				
				return {
					client_id: numericClientId ? `#c${numericClientId}` : null, // client_id в формате #c{число}
					telephone: phone || lead.телефон || null, // Номер телефона из коллекции clients
					manager_id: claimInOtherDay?.manager_id || null,
					team: claimInOtherDay?.team || null,
					leadID: lead.client_id,
					claimed_date: claimInOtherDay ? claimInOtherDay.claimed_date : null,
					entered_date: enteredDate,
					claimed_in_other_day: claimInOtherDay !== null
				};
			})),
			
		// 3. Дубликаты (заклеймен несколькими менеджерами)
		duplicates: duplicates,
		
		// 4. Не заклеймен и не занесен (формы без user_list)
		not_claimed_and_not_entered: await Promise.all(formsWithoutUserList.map(async form => {
			const clientId = form.client_id?.$numberLong || form.client_id;
			const numericClientId = extractNumericClientId(clientId);
			// Ищем телефон в кеше
			const phone = numericClientId ? getPhoneFromCache(numericClientId) : null;
			return {
				client_id: numericClientId ? `#c${numericClientId}` : null, // client_id в формате #c{число}
				telephone: phone || null, // Номер телефона из коллекции clients
				team: form.chat_team || form.team || null
			};
		})),
		
		// 5. Заклеймен и не занесен (unmatched claims) - есть manager_id и team (последним)
		claimed_but_not_entered: await Promise.all(unmatchedClaims
			.filter(claim => claim.team === 'A' || claim.team === 'B')
			.map(async claim => {
				const clientId = claim.client_id?.toString() || '';
				const numericClientId = extractNumericClientId(claim.client_id);
				const phone = numericClientId ? getPhoneFromCache(numericClientId) : null;
				const claimedDate = claim.claim_date || searchDateStr;
				const claimedDateFormatted = claimedDate ? claimedDate.split('-').reverse().join('.') : null;
				
				return {
					client_id: numericClientId ? `#c${numericClientId}` : (clientId ? `#c${clientId}` : null), // client_id в формате #c{число}
					telephone: phone || null, // Номер телефона из коллекции clients
					manager_id: claim.manager_id,
					team: claim.team,
					leadID: null,
					claimed_date: claimedDateFormatted,
					entered_date: null
				};
			}))
	}; // Закрываем объект output
		
	// 6. Статистика (после фильтрации по командам A и B)
	// Вычисляем отфильтрованные данные
	const filteredMatched = matchedData.filter(lead => lead.claimed_team === 'A' || lead.claimed_team === 'B');
	const filteredUnmatchedClaims = unmatchedClaims.filter(claim => claim.team === 'A' || claim.team === 'B');
	
	const outputStats = {
		claimed_and_entered_count: filteredMatched.length,
		claimed_but_not_entered_count: filteredUnmatchedClaims.length,
		entered_but_not_claimed_count: unmatchedLeads.length, // Уже из A и B
		not_claimed_and_not_entered_count: formsWithoutUserList.length, // Уже отфильтровано по A и B
		total_in_sheets: parsedData.length,
		total_claimed: claimedData.length,
		unique_claimed: uniqueClaimedClientIds.size,
		duplicates_count: duplicates.length,
		total_duplicate_claims: totalDuplicates
	};
	
	console.log(unmatchedClaims);
	// Добавляем stats в output
	output.stats = outputStats;
		
		// Выводим красивый JSON
		console.log('\n📊 РЕЗУЛЬТАТЫ АНАЛИЗА:');
		console.log('='.repeat(50));
		console.log(JSON.stringify(output, null, 2));
		
		return {
			matched: matchedData,
			unmatched_leads: unmatchedLeads,

			stats,
			formatted_output: output,
			unmatched_claims: unmatchedClaims,

		};
		
	} catch (error) {
		console.log('❌ Ошибка парсинга и сопоставления:', error.message);
		throw error;
	}
	// НЕ закрываем соединение в веб-приложении - оно должно оставаться открытым для переиспользования
	// Соединение будет закрыто при завершении процесса
}

// Если файл запускается напрямую
if (require.main === module) {
	const testDate = new Date('2025-11-21T12:00:00.000Z');
	const managerUtils = new ManagerUtils();
	parseAndMatchClaims(testDate)
		.then(() => {
			console.log('✅ Готово');
			// Закрываем соединение только при запуске напрямую
			return managerUtils.closeConnection();
		})
		.then(() => {
			process.exit(0);
		})
		.catch(error => {
			console.error('❌ Ошибка:', error);
			managerUtils.closeConnection().finally(() => {
				process.exit(1);
			});
		});
}

module.exports = parseAndMatchClaims;