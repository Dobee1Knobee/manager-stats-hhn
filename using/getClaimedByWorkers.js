const ManagerUtils = require('./manager-utils.js');
const UserModel = require('./User.Model.js');
async function getClaimedByWorkers() {
	console.log('🔍 Получаю менеджеров с заклейменными лидами...');
	
	const managerUtils = new ManagerUtils();
	const res = [];	
	
	// Получаем текущее UTC время
	const now = new Date();
	const utcHour = now.getUTCHours();
	const utcDay = now.getUTCDate();
	const utcMonth = now.getUTCMonth() + 1;
	const utcYear = now.getUTCFullYear();
	
	// Функция для определения дня смены
	function getShiftDay(team, currentDay, currentHour) {
		if (team === 'A') {
			// Команда A: смена с 17:00 МСК до 07:00 МСК следующего дня = с 14:00 UTC до 04:00 UTC следующего дня
			if (currentHour >= 14) {
				return currentDay;
			} else if (currentHour < 4) {
				return currentDay - 1;
			} else {
				return currentDay - 1;
			}
		} else if (team === 'B') {
			// Команда B: смена с 16:00 МСК до 04:00 МСК следующего дня = с 13:00 UTC до 01:00 UTC следующего дня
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
	
	console.log(`UTC время: ${utcHour}:${now.getUTCMinutes().toString().padStart(2, '0')}`);
	console.log(`Команда A - день смены: ${shiftDayA}.${utcMonth}.${utcYear}`);
	console.log(`Команда B - день смены: ${shiftDayB}.${utcMonth}.${utcYear}`);
	
	try {
		// Подключаемся к базе данных
		await managerUtils.connectToDatabase();
		
		// Определяем, закончились ли смены
		const isShiftAEnded = utcHour >= 4 && utcHour < 14; // Смена A закончилась если сейчас с 4 до 14 UTC
		const isShiftBEnded = utcHour >= 1 && utcHour < 13; // Смена B закончилась если сейчас с 1 до 13 UTC
		
		console.log(`Смена A закончилась: ${isShiftAEnded}`);
		console.log(`Смена B закончилась: ${isShiftBEnded}`);
		
		// Определяем дату для поиска заклейменных лидов
		let searchDate;
		if (isShiftAEnded && isShiftBEnded) {
			// Обе смены закончились - ищем за день смены
			searchDate = `${utcYear}-${utcMonth.toString().padStart(2, '0')}-${shiftDayA.toString().padStart(2, '0')}`;
			console.log(`🔍 Обе смены закончились - ищем заклейменные лиды за ${searchDate}`);
		} else {
			// Смены еще идут - ищем за сегодня
			searchDate = new Date().toISOString().split('T')[0];
			console.log(`🔍 Смены еще идут - ищем заклейменные лиды за ${searchDate}`);
		}
		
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
		console.log('📋 Список менеджеров:');
		
		// Обрабатываем каждого менеджера последовательно
		for (let index = 0; index < managersToCheck.length; index++) {
			const manager = managersToCheck[index];
			try {
				const tempResByManager = {
					manager_id: manager.manager_id,
					team: manager.team,
					claim_ids: []
				};
				
				const claimedOrdersClientId = await UserModel.find({ 
					manager_id: manager.manager_id, 
					team: manager.team 
				}).select('claim_log');
				
				console.log(`\n${index + 1}. ${manager.name} (${manager.manager_id}) - Команда ${manager.team}`);
				
				if (claimedOrdersClientId.length > 0) {
					const claimLog = claimedOrdersClientId[0].claim_log;
					
					if (claimLog && claimLog.size > 0) {
						console.log(`   📋 Заявленные заказы за ${searchDate}:`);
						
						// Ищем за нужную дату
						if (claimLog.has(searchDate)) {
							const orders = claimLog.get(searchDate);
							if (orders && orders.length > 0) {
								orders.forEach((order, orderIndex) => {
									// Проверяем структуру данных
									if (order && order.client_id) {
										console.log(`      ${orderIndex + 1}. Client ID: ${order.client_id}`);
										tempResByManager.claim_ids.push(order.client_id);
									} else {
										console.log(`      ${orderIndex + 1}. Неверная структура данных:`, order);
									}
								});
							} else {
								console.log(`      Нет заказов за ${searchDate}`);
							}
						} else {
							console.log(`      Нет заказов за ${searchDate}`);
						}
					} else {
						console.log(`   📋 Нет заявленных заказов`);
					}
				} else {
					console.log(`   📋 Данные не найдены`);
				}
				
				res.push(tempResByManager);
			} catch (error) {
				console.log(`\n${index + 1}. ${manager.name} (${manager.manager_id}) - Команда ${manager.team} - Ошибка: ${error.message}`);
				// Добавляем менеджера с ошибкой
				res.push({
					manager_id: manager.manager_id,
					team: manager.team,
					claim_ids: [],
					error: error.message
				});
			}
		}
		
		console.log('\n📊 ИТОГОВЫЙ РЕЗУЛЬТАТ:');
		console.log('====================');
		res.forEach(item => {
			console.log(`{${item.manager_id}, ${item.team}, [${item.claim_ids.join(', ')}]}`);
		});
		
		return res;
	} catch (error) {
		console.error('❌ Ошибка:', error.message);
		throw error;
	} finally {
		await managerUtils.closeConnection();
	}
}

// Если файл запускается напрямую
if (require.main === module) {
	getClaimedByWorkers().catch(console.error);
}

module.exports = getClaimedByWorkers;