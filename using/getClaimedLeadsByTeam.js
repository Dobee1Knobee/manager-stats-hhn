const ManagerUtils = require('./manager-utils.js');
const UserModel = require('./User.Model.js');

async function getClaimedLeadsByTeam(team, date) {
	console.log(`🔍 Получаю заклейменные лиды для команды ${team} за ${date}`);
	
	const managerUtils = new ManagerUtils();
	
	try {
		// Подключаемся к базе данных
		await managerUtils.connectToDatabase();
	
		const claimedLeads = [];
		
		// Step 1: Находим всех пользователей с нужной командой
		const users = await UserModel.find({ team: team }).select('manager_id name team claim_log');
		
		console.log(`✅ Найдено ${users.length} пользователей в команде ${team}`);
		
		// Step 2: Для каждого пользователя проверяем claim_log за указанную дату
		for (const user of users) {
			if (user.claim_log && user.claim_log instanceof Map) {
				// Используем метод .get() для Map
				if (user.claim_log.has(date)) {
					const claims = user.claim_log.get(date);
					
					if (claims && Array.isArray(claims)) {
						claims.forEach(claim => {
							claimedLeads.push({
								manager_id: user.manager_id,
								manager_name: user.name,
								team: user.team,
								client_id: claim.client_id,
								form_id: claim.form_id,
								form_date: claim.form_date,
								claim_date: claim.claim_date,
								is_night_claim: claim.is_night_claim
							});
						});
					}
				}
			}
		}
		
		console.log(`✅ Всего заклейменных лидов: ${claimedLeads.length}`);
		return claimedLeads;
		
	} catch (error) {
		console.error(`❌ Ошибка при получении заклейменных лидов:`, error);
		throw error;
	} finally {
		// Закрываем соединение с базой данных
		await managerUtils.closeConnection();
	}
}

// Если файл запускается напрямую
if (require.main === module) {
	getClaimedLeadsByTeam('A', '2025-10-26').then(result => {
		console.log('\n📊 РЕЗУЛЬТАТ:');
		console.log('====================');
		console.log(JSON.stringify(result, null, 2));
		console.log(`✅ Всего заклейменных лидов: ${result.length}`);
	}).catch(console.error);
}

module.exports = getClaimedLeadsByTeam;