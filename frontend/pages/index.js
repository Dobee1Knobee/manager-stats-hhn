import { useState } from 'react'
import { Alert, Badge, Button, Card, Col, Container, Row, Spinner, Table } from 'react-bootstrap'

export default function Home() {
  const [selectedDate, setSelectedDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  // Выбор комбинации manager_id+team для блока "Заклеймен, не занесен"
  const [cbneSelectedCombo, setCbneSelectedCombo] = useState(null); // { manager_id, team } | null
  
  // Функции для фильтрации и сортировки по командам A и B
  const filterAndSortByTeam = (items) => {
    if (!items) return [];
    return items
      .filter(item => item.team === 'A' || item.team === 'B')
      .sort((a, b) => {
        // Сначала команда A, потом B
        if (a.team === 'A' && b.team === 'B') return -1;
        if (a.team === 'B' && b.team === 'A') return 1;
        return 0;
      });
  };
  
  // Функция для сортировки по manager_id (сначала по команде, потом по менеджеру)
  const filterAndSortWithManager = (items) => {
    if (!items) return [];
    return items
      .filter(item => item.team === 'A' || item.team === 'B')
      .sort((a, b) => {
        // Сначала команда A, потом B
        if (a.team === 'A' && b.team === 'B') return -1;
        if (a.team === 'B' && b.team === 'A') return 1;
        
        // Если команды одинаковые, сортируем по manager_id
        if (a.manager_id && b.manager_id) {
          return a.manager_id.localeCompare(b.manager_id);
        }
        return 0;
      });
  };
  
  // API URL - используем переменную окружения или определяем автоматически
  // В Cloud Run NEXT_PUBLIC_API_URL будет установлен скриптом деплоя
  const API_URL = process.env.NEXT_PUBLIC_API_URL 
    || (typeof window !== 'undefined' 
    ? (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:8080'
          : window.location.origin.replace(/^https?:\/\/[^\/]+/, 'https://manager-stats-backend-756832582185.us-central1.run.app'))
      : 'http://localhost:8080');

  const handleDateChange = (e) => {
    setSelectedDate(e.target.value);
  };

  const loadStats = async () => {
    if (!selectedDate) {
      alert('Выберите дату');
      return;
    }

    setLoading(true);
    setError(null);
    setData(null);

    try {
      // Формируем дату без сдвига
      const [y, m, d] = selectedDate.split('-').map(Number);
      
      // Получаем текущее время UTC
      const now = new Date();
      const currentUTCHour = now.getUTCHours();
      
      // Сравниваем с сегодняшней датой
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const selected = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
      const selectedDay = selected.getUTCDate();
      const selectedMonth = selected.getUTCMonth();
      const selectedYear = selected.getUTCFullYear();
      
      const todayDay = today.getUTCDate();
      const todayMonth = today.getUTCMonth();
      const todayYear = today.getUTCFullYear();
      
      const isToday = selectedDay === todayDay && 
                      selectedMonth === todayMonth && 
                      selectedYear === todayYear;
      
      // Определяем статус смен
      // Смена A: с 17:00 МСК до 07:00 МСК следующего дня = с 14:00 UTC до 04:00 UTC следующего дня
      // Смена B: с 16:00 МСК до 04:00 МСК следующего дня = с 13:00 UTC до 01:00 UTC следующего дня
      // Смена A закончилась если: час >= 4 && час < 14 UTC
      // Смена B закончилась если: час >= 1 && час < 13 UTC
      // Обе смены закончились если: час >= 4 && час < 13 UTC
      const isShiftAEnded = currentUTCHour >= 4 && currentUTCHour < 14;
      const isShiftBEnded = currentUTCHour >= 1 && currentUTCHour < 13;
      const bothShiftsEnded = isShiftAEnded && isShiftBEnded;
      
      let date;
      if (isToday) {
        // Если сегодня - используем текущее время UTC (актуальное время в течение смены)
        date = new Date(Date.UTC(
          selectedYear,
          selectedMonth,
          selectedDay,
          currentUTCHour,
          now.getUTCMinutes(),
          now.getUTCSeconds(),
          0
        ));
        console.log(`📅 Сегодня - используем текущее время UTC: ${currentUTCHour}:${now.getUTCMinutes().toString().padStart(2, '0')}`);
      } else {
        // Если прошлая дата - используем время когда обе смены закончились (05:00 UTC)
        // Это гарантирует, что обе смены за запрошенный день закончились
        date = new Date(Date.UTC(y, m - 1, d, 5, 0, 0, 0));
        console.log(`📅 Прошлая дата - используем время когда обе смены закончились: 05:00 UTC для дня ${d}.${m}.${y}`);
      }
      
      const dateStr = date.toISOString();
      const url = `${API_URL}/api/leads/stats?date=${dateStr}`;
      
      console.log('Запрос к API:', url);
      
      const response = await fetch(url);
      const result = await response.json();
      
      console.log('📊 Получены данные:', result);
      console.log('📊 Stats:', result.formatted_output?.stats);
      
      setData(result);
    } catch (err) {
      console.error('Ошибка:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('ru-RU', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <Container className="py-5">
      <Row>
        <Col>
          <h1 className="mb-4">📊 Статистика лидов</h1>
          
          <Card className="mb-4">
            <Card.Body>
              <Row className="align-items-end">
                <Col md={4}>
                  <label className="form-label">Выберите дату:</label>
                  <input
                    type="date"
                    className="form-control"
                    value={selectedDate}
                    onChange={handleDateChange}
                    max={new Date().toISOString().split('T')[0]}
                  />
                </Col>
                <Col md={3}>
                  <Button 
                    variant="primary" 
                    onClick={loadStats}
                    disabled={loading || !selectedDate}
                    className="w-100"
                  >
                    {loading ? (
                      <>
                        <Spinner size="sm" className="me-2" />
                        Загрузка...
                      </>
                    ) : (
                      '📊 Загрузить статистику'
                    )}
                  </Button>
                </Col>
              </Row>
            </Card.Body>
          </Card>

          {error && (
            <Alert variant="danger">
              <strong>Ошибка:</strong> {error}
            </Alert>
          )}

          {data && (
            <>
              {/* Статистика */}
              <Row className="mb-4">
                <Col md={2}>
                  <Card className="text-center text-white bg-success">
                    <Card.Body>
                      <h3>{data.formatted_output?.stats?.claimed_and_entered_count || 0}</h3>
                      <p className="mb-0">Заклеймен и занесен</p>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={2}>
                  <Card className="text-center text-white bg-warning">
                    <Card.Body>
                      <h3>{data.formatted_output?.stats?.claimed_but_not_entered_count || 0}</h3>
                      <p className="mb-0">Заклеймен, не занесен</p>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={2}>
                  <Card className="text-center text-white bg-danger">
                    <Card.Body>
                      <h3>{data.formatted_output?.stats?.entered_but_not_claimed_count || 0}</h3>
                      <p className="mb-0">Занесен, не заклеймен</p>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={2}>
                  <Card className="text-center text-white bg-secondary">
                    <Card.Body>
                      <h3>{data.formatted_output?.stats?.not_claimed_and_not_entered_count || 0}</h3>
                      <p className="mb-0">Не заклеймен и не занесен</p>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={2}>
                  <Card className="text-center text-white bg-info">
                    <Card.Body>
                      <h3>{data.formatted_output?.stats?.total_in_sheets || 0}</h3>
                      <p className="mb-0">Всего в таблицах</p>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={2}>
                  <Card className="text-center text-white bg-dark">
                    <Card.Body>
                      <h3>{data.formatted_output?.stats?.total_claimed || 0}</h3>
                      <p className="mb-0">Всего заклеймлено</p>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>

              {/* Дополнительная статистика */}
              {data.formatted_output?.stats && (
                <Row className="mb-4">
                  <Col>
                    <Card>
                      <Card.Body>
                        <h5>📈 Дополнительная статистика</h5>
                        <Row>
                          <Col md={4}>
                            <p><strong>Всего заклеймлено:</strong> {data.formatted_output.stats.total_claimed}</p>
                            <p><strong>Уникальных заклеймлено:</strong> {data.formatted_output.stats.unique_claimed}</p>
                          </Col>
                          <Col md={4}>
                            <p><strong>Дубликатов заклеймлено:</strong> {data.formatted_output.stats.duplicates_count}</p>
                            <p><strong>Дубликатов по телефону:</strong> {data.formatted_output.stats.phone_duplicates_count || 0}</p>
                          </Col>
                        </Row>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>
              )}

              {/* Дубликаты по телефону */}
              {data.formatted_output?.phone_duplicates && data.formatted_output.phone_duplicates.length > 0 && (
                <Row className="mb-4">
                  <Col>
                    <Card>
                      <Card.Header>
                        <h5>📱 Дубликаты по телефону ({data.formatted_output.phone_duplicates.length})</h5>
                      </Card.Header>
                      <Card.Body>
                        <Table striped bordered hover size="sm">
                          <thead>
                            <tr>
                              <th>Телефон</th>
                              <th>Количество</th>
                              <th>Lead IDs</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.formatted_output.phone_duplicates.slice(0, 10).map((dup, idx) => (
                              <tr key={idx}>
                                <td>{dup.phone}</td>
                                <td><Badge bg="warning">{dup.count}</Badge></td>
                                <td>
                                  {dup.leads.map((lead, i) => (
                                    <Badge key={i} bg="secondary" className="me-1">
                                      {lead.leadID}
                                    </Badge>
                                  ))}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>
              )}

              {/* Детальные данные */}
              <Row>
                <Col md={6}>
                  <Card className="mb-3">
                    <Card.Header>✅ Заклеймен и занесен</Card.Header>
                    <Card.Body style={{ maxHeight: '400px', overflowY: 'auto' }}>
                      <Table striped bordered hover size="sm">
                        <thead>
                          <tr>
                            <th>Client ID</th>
                            <th>Телефон</th>
                            <th>Manager</th>
                            <th>Team</th>
                            <th>Lead ID</th>
                            <th>Дата клейма</th>
                            <th>Дата занесения</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filterAndSortWithManager(data.formatted_output?.claimed_and_entered || []).map((item, idx) => (
                            <tr key={idx}>
                              <td>{item.client_id || '-'}</td>
                              <td>{item.telephone || item.client_id || '-'}</td>
                              <td>{item.manager_id || '-'}</td>
                              <td><Badge bg={item.team === 'A' ? 'success' : 'info'}>{item.team || '-'}</Badge></td>
                              <td>{item.leadID || '-'}</td>
                              <td>{item.claimed_date || '-'}</td>
                              <td>
                                {item.entered_date || '-'}
                                {item.dates_match === false && (
                                  <Badge bg="warning" className="ms-1" title="Даты не совпадают">⚠️</Badge>
                                )}
                                {item.dates_match === true && (
                                  <Badge bg="success" className="ms-1" title="Даты совпадают">✓</Badge>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={6}>
                  <Card className="mb-3">
                    <Card.Header>❌ Занесен, не заклеймен</Card.Header>
                    <Card.Body style={{ maxHeight: '400px', overflowY: 'auto' }}>
                      <Table striped bordered hover size="sm">
                        <thead>
                          <tr>
                            <th>Client ID</th>
                            <th>Телефон</th>
                            <th>Lead ID</th>
                            <th>Дата занесения</th>
                            <th>Клейм в другой день</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.formatted_output?.entered_but_not_claimed?.slice(0, 50).map((item, idx) => (
                            <tr key={idx}>
                              <td>{item.client_id || '-'}</td>
                              <td>{item.telephone || item.client_id || '-'}</td>
                              <td>{item.leadID || '-'}</td>
                              <td>{item.entered_date || '-'}</td>
                              <td>
                                {item.claimed_in_other_day ? (
                                  <div>
                                    <Badge bg="warning" className="me-1">
                                      ✅ {item.claimed_date || '?'}
                                    </Badge>
                                    <br />
                                    <small className="text-muted">
                                      {item.manager_id || '-'} ({item.team || '-'})
                                    </small>
                                  </div>
                                ) : (
                                  <span className="text-muted">-</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>

              {/* Заклеймен, не занесен */}
              {data.formatted_output?.claimed_but_not_entered && data.formatted_output.claimed_but_not_entered.length > 0 && (
                <Row>
                  <Col md={12}>
                    <Card className="mb-3">
                      <Card.Header>
                        <div className="d-flex flex-column gap-2">
                          <div>🟡 Заклеймен, не занесен</div>
                          {/* Кнопки фильтрации по комбинациям manager_id + team */}
                          <div className="d-flex flex-wrap gap-2 align-items-center">
                            {(() => {
                              // Собираем все уникальные комбинации manager_id + team
                              const combosMap = new Map();
                              const items = data.formatted_output?.claimed_but_not_entered || [];
                              
                              items.forEach((item) => {
                                const managerId = item.manager_id || '-';
                                const team = item.team || '-';
                                const key = `${managerId}|${team}`;
                                combosMap.set(key, (combosMap.get(key) || 0) + 1);
                              });
                              
                              // Преобразуем в массив и сортируем
                              const combos = Array.from(combosMap.entries())
                                .map(([key, count]) => {
                                  const [manager_id, team] = key.split('|');
                                  return { key, manager_id, team, count };
                                })
                                .sort((a, b) => {
                                  // Сначала команда A, потом B
                                  if (a.team === 'A' && b.team === 'B') return -1;
                                  if (a.team === 'B' && b.team === 'A') return 1;
                                  // Затем по manager_id
                                  return (a.manager_id || '').localeCompare(b.manager_id || '');
                                });
                              
                              return (
                                <>
                                  {/* Кнопка "Все" */}
                                  <Button
                                    size="sm"
                                    variant={cbneSelectedCombo === null ? 'primary' : 'outline-secondary'}
                                    onClick={() => setCbneSelectedCombo(null)}
                                    className="mb-1"
                                  >
                                    Все <Badge bg="light" text="dark" className="ms-1">{items.length}</Badge>
                                  </Button>
                                  
                                  {/* Кнопки для каждой комбинации */}
                                  {combos.map((combo) => {
                                    const isSelected = cbneSelectedCombo && cbneSelectedCombo.key === combo.key;
                                    return (
                                      <Button
                                        key={combo.key}
                                        size="sm"
                                        variant={isSelected ? 'primary' : 'outline-primary'}
                                        onClick={() => setCbneSelectedCombo({ key: combo.key, manager_id: combo.manager_id, team: combo.team })}
                                        className="mb-1"
                                        style={{ whiteSpace: 'nowrap' }}
                                      >
                                        <strong>{combo.manager_id}</strong>
                                        {' '}
                                        <Badge bg={combo.team === 'A' ? 'success' : 'info'} className="ms-1">
                                          {combo.team}
                                        </Badge>
                                        {' '}
                                        <Badge bg={isSelected ? 'light' : 'secondary'} text={isSelected ? 'dark' : 'light'} className="ms-1">
                                          {combo.count}
                                        </Badge>
                                      </Button>
                                    );
                                  })}
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      </Card.Header>
                      <Card.Body style={{ maxHeight: '400px', overflowY: 'auto' }}>
                        <Table striped bordered hover size="sm">
                          <thead>
                            <tr>
                              <th>Client ID</th>
                              <th>Телефон</th>
                              <th>Manager</th>
                              <th>Team</th>
                              <th>Дата клейма</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filterAndSortWithManager(
                              data.formatted_output.claimed_but_not_entered
                            )
                              .filter((item) => {
                                if (!cbneSelectedCombo) return true;
                                const itemManagerId = item.manager_id || '-';
                                const itemTeam = item.team || '-';
                                return itemTeam === cbneSelectedCombo.team && itemManagerId === cbneSelectedCombo.manager_id;
                              })
                              .slice(0, 100)
                              .map((item, idx) => (
                              <tr key={idx}>
                                <td>{item.client_id || '-'}</td>
                                <td>{item.telephone || item.client_id || '-'}</td>
                                <td>{item.manager_id || '-'}</td>
                                <td><Badge bg={item.team === 'A' ? 'warning' : 'secondary'}>{item.team || '-'}</Badge></td>
                                <td>{item.claimed_date || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>
              )}

              {/* Не заклеймен и не занесен */}
              {data.formatted_output?.not_claimed_and_not_entered && data.formatted_output.not_claimed_and_not_entered.length > 0 && (
                <Row>
                  <Col md={12}>
                    <Card className="mb-3">
                      <Card.Header>⚪ Не заклеймен и не занесен</Card.Header>
                      <Card.Body style={{ maxHeight: '400px', overflowY: 'auto' }}>
                        <Table striped bordered hover size="sm">
                          <thead>
                            <tr>
                              <th>Client ID</th>
                              <th>Телефон</th>
                              <th>Team</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filterAndSortByTeam(data.formatted_output.not_claimed_and_not_entered).slice(0, 100).map((item, idx) => (
                              <tr key={idx}>
                                <td>{item.client_id || '-'}</td>
                                <td>{item.telephone || item.client_id || '-'}</td>
                                <td><Badge bg={item.team === 'A' ? 'dark' : 'secondary'}>{item.team || '-'}</Badge></td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>
              )}

            </>
          )}
        </Col>
      </Row>
    </Container>
  );
}

