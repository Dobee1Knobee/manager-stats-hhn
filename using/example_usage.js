#!/usr/bin/env node

const parseAndMatchClaims = require('./parse_and_match_claims.js');

async function runExamples() {
	console.log('🚀 Примеры использования parseAndMatchClaims с разными датами\n');
	
	// Пример 1: Текущая дата
	console.log('📅 Пример 1: Текущая дата');
	const now = new Date();
	console.log(`Передаем: ${now.toISOString()}`);
	await parseAndMatchClaims(now);
	
	console.log('\n' + '='.repeat(80) + '\n');
	
	// Пример 2: Конкретная дата - 22 октября 2025, 5:00 UTC
	console.log('📅 Пример 2: 22 октября 2025, 5:00 UTC');
	const specificDate = new Date('2025-10-22T05:00:00.000Z');
	console.log(`Передаем: ${specificDate.toISOString()}`);
	await parseAndMatchClaims(specificDate);
	
	console.log('\n' + '='.repeat(80) + '\n');
	
	// Пример 3: Дата в середине смены команды A - 22 октября 2025, 18:00 UTC
	console.log('📅 Пример 3: 22 октября 2025, 18:00 UTC (середина смены команды A)');
	const midShiftA = new Date('2025-10-22T18:00:00.000Z');
	console.log(`Передаем: ${midShiftA.toISOString()}`);
	await parseAndMatchClaims(midShiftA);
}

// Запускаем примеры
runExamples().catch(console.error);
