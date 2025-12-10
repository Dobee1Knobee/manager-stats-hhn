// Мок-версия parseAndMatchClaims для тестирования API
async function mockParseAndMatchClaims(searchDate) {
  console.log('🧪 Используем мок-данные для тестирования API');
  
  // Симулируем задержку
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Возвращаем тестовые данные
  return {
    matched: [
      {
        client_id: 'lead_001',
        телефон: '+1234567890#c12345',
        статус_заказа: 'Новый',
        claimed_by: 'manager_001',
        claimed_team: 'A',
        is_claimed: true,
        match_type: 'phone_numeric_id'
      },
      {
        client_id: 'lead_002',
        телефон: '+1234567891#c12346',
        статус_заказа: 'В работе',
        claimed_by: 'manager_002',
        claimed_team: 'B',
        is_claimed: true,
        match_type: 'exact_client_id'
      }
    ],
    unmatched_leads: [
      {
        client_id: 'lead_003',
        телефон: '+1234567892#c12347',
        статус_заказа: 'Новый',
        is_claimed: false
      },
      {
        client_id: 'lead_004',
        телефон: '+1234567893#c12348',
        статус_заказа: 'Ожидает',
        is_claimed: false
      }
    ],
    unmatched_claims: [
      {
        manager_id: 'manager_003',
        team: 'A',
        client_id: '12349',
        claim_date: '2025-10-25'
      }
    ],
    found_in_tables: [
      {
        client_id: '+1234567892#c12347',
        lead_: 'lead_003',
        found_lead_: 'lead_003',
        found_client_id: 'lead_003',
        found_date: '2025-10-24',
        found_team: 'A',
        phone: '+1234567892#c12347',
        found_phone: '+1234567892#c12347',
        match_type: 'exact'
      }
    ],
    summary: {
      total_leads: 4,
      total_claims: 3,
      matched: 2,
      unmatched_leads: 2,
      unmatched_claims: 1,
      found_in_tables: 1
    }
  };
}

module.exports = mockParseAndMatchClaims;
