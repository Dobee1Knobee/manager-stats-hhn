// Утилита для работы с менеджерами
const mongoose = require('mongoose');
const UserModel = require('./User.Model.js');
const config = require('./config.js');

class ManagerUtils {
  constructor() {
    this.isConnected = false;
  }

  // Подключение к MongoDB
  async connectToDatabase() {
    try {
      if (!this.isConnected) {
        console.log('🔌 Подключаюсь к MongoDB...');
        console.log('📍 URI:', config.MONGODB_URI.replace(/\/\/.*@/, '//***:***@')); // Скрываем пароль в логах
        
        await mongoose.connect(config.MONGODB_URI);
        this.isConnected = true;
        console.log('✅ Подключение к MongoDB установлено');
      }
    } catch (error) {
      console.error('❌ Ошибка подключения к MongoDB:', error.message);
      console.log('💡 Проверьте:');
      console.log('  1. Правильность строки подключения MONGODB_URI');
      console.log('  2. Доступность интернета');
      console.log('  3. Настройки безопасности MongoDB Atlas (если используется)');
      throw error;
    }
  }

  // Получение комбинаций менеджеров
  async   getManagersCombination() {
    try {
      await this.connectToDatabase();
      
      console.log('🔍 Получаю данные менеджеров...');
      
      const managers = await UserModel.find({})
        .select('manager_id team working at')
        .lean();
      console.log(managers);
      
      const managersCombination = [];
      
      for (const manager of managers) {
        if(manager.team == "A" || manager.team == "B" && manager.working == true) {
          const combination = `${manager.manager_id}-${manager.team}-${manager.working}-${manager.at}`;
          managersCombination.push(combination);
        }
      }
      
      console.log(`✅ Получено ${managersCombination.length} комбинаций менеджеров`);
      
      return managersCombination;
      
    } catch (error) {
      console.error('❌ Ошибка получения комбинаций менеджеров:', error.message);
      throw error;
    }
  }

  // Получение уникальных комбинаций менеджеров
  async getUniqueManagersCombination() {
    try {
      const allCombinations = await this.getManagersCombination();
      const uniqueCombinations = [...new Set(allCombinations)];
      
      console.log(`📊 Уникальных комбинаций: ${uniqueCombinations.length}`);
      
      return uniqueCombinations;
      
    } catch (error) {
      console.error('❌ Ошибка получения уникальных комбинаций:', error.message);
      throw error;
    }
  }

  // Получение статистики по менеджерам
  async getManagersStats() {
    try {
      await this.connectToDatabase();
      
      console.log('📊 Получаю статистику по менеджерам...');
      
      const managers = await UserModel.find({})
        .select('manager_id team working at')
        .lean();
      
      const stats = {
        total: managers.length,
        byManagerId: {},
        byTeam: {},
        byWorking: {},
        byAt: {},
        combinations: {}
      };
      
      managers.forEach(manager => {
        // Статистика по manager_id
        stats.byManagerId[manager.manager_id] = (stats.byManagerId[manager.manager_id] || 0) + 1;
        
        // Статистика по team
        stats.byTeam[manager.team] = (stats.byTeam[manager.team] || 0) + 1;
        
        // Статистика по working
        stats.byWorking[manager.working] = (stats.byWorking[manager.working] || 0) + 1;
        
        // Статистика по at
        stats.byAt[manager.at] = (stats.byAt[manager.at] || 0) + 1;
        
        // Статистика по комбинациям
        const combination = `${manager.manager_id}-${manager.team}-${manager.working}-${manager.at}`;
        stats.combinations[combination] = (stats.combinations[combination] || 0) + 1;
      });
      
      console.log('✅ Статистика получена');
      
      return stats;
      
    } catch (error) {
      console.error('❌ Ошибка получения статистики:', error.message);
      throw error;
    }
  }

  // Поиск менеджеров по критериям
  async findManagersByCriteria(criteria) {
    try {
      await this.connectToDatabase();
      
      console.log('🔍 Ищу менеджеров по критериям:', criteria);
      
      const managers = await UserModel.find(criteria)
        .select('manager_id team working at name email')
        .lean();
      
      console.log(`✅ Найдено ${managers.length} менеджеров`);
      
      return managers;
      
    } catch (error) {
      console.error('❌ Ошибка поиска менеджеров:', error.message);
      throw error;
    }
  }

  // Получение работающих менеджеров команд A и B
  async getWorkingManagersAB() {
    try {
      await this.connectToDatabase();
      
      console.log('🔍 Получаю работающих менеджеров команд A и B...');
      
      const managers = await UserModel.find({
        team: { $in: ['A', 'B'] },
        working: true
      })
        .select('manager_id team working at name email')
        .lean();
      
      console.log(`✅ Найдено ${managers.length} работающих менеджеров команд A и B`);
      
      return managers;
      
    } catch (error) {
      console.error('❌ Ошибка получения работающих менеджеров:', error.message);
      throw error;
    }
  }

  // Закрытие соединения с базой данных
  async closeConnection() {
    try {
      if (this.isConnected) {
        await mongoose.connection.close();
        this.isConnected = false;
        console.log('🔌 Соединение с MongoDB закрыто');
      }
    } catch (error) {
      console.error('❌ Ошибка закрытия соединения:', error.message);
    }
  }
}

module.exports = ManagerUtils;
