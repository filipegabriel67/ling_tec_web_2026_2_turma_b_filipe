/**
 * Realiza operações SQL parametrizadas para o recurso Reservas com JOIN em quadras e usuários.
 * Camada: Dados (Repositório).
 */

const { getConnection } = require('../database/connection');

/**
 * Lista reservas com dados relacionados do jogador e da quadra via INNER JOIN.
 * @param {{ usuarioId?: number, data?: string, status?: string }} [filtros={}] - Filtros opcionais parametrizados.
 * @returns {Array<object>} Lista de reservas ordenadas por data e horário.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function listarReservas(filtros = {}) {
  const db = getConnection();
  const condicoes = [];
  const parametros = [];

  if (filtros.usuarioId !== undefined) {
    condicoes.push('r.usuario_id = ?');
    parametros.push(filtros.usuarioId);
  }

  if (filtros.data !== undefined) {
    condicoes.push('r.data = ?');
    parametros.push(filtros.data);
  }

  if (filtros.status !== undefined) {
    condicoes.push('r.status = ?');
    parametros.push(filtros.status);
  }

  const whereClause = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';

  // Segurança: apenas a estrutura fixa da cláusula WHERE é montada com nomes de coluna internos;
  // todos os valores vindos do usuário passam exclusivamente via placeholders (?).
  const sql = `
    SELECT
      r.id,
      r.usuario_id,
      u.nome AS usuario_nome,
      u.email AS usuario_email,
      r.quadra_id,
      q.nome AS quadra_nome,
      q.tipo_piso AS quadra_tipo_piso,
      r.data,
      r.horario,
      r.status,
      r.observacao,
      r.criado_em
    FROM reservas r
    INNER JOIN usuarios u ON u.id = r.usuario_id
    INNER JOIN quadras q ON q.id = r.quadra_id
    ${whereClause}
    ORDER BY r.data ASC, r.horario ASC, r.quadra_id ASC
  `;

  return db.prepare(sql).all(...parametros);
}

/**
 * Busca uma reserva pelo ID trazendo informações da quadra e do titular via JOIN.
 * @param {number} id - Identificador único da reserva.
 * @returns {object | undefined} Reserva detalhada ou undefined se não existir.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function buscarPorId(id) {
  const db = getConnection();
  return db
    .prepare(`
      SELECT
        r.id,
        r.usuario_id,
        u.nome AS usuario_nome,
        u.email AS usuario_email,
        r.quadra_id,
        q.nome AS quadra_nome,
        q.tipo_piso AS quadra_tipo_piso,
        r.data,
        r.horario,
        r.status,
        r.observacao,
        r.criado_em
      FROM reservas r
      INNER JOIN usuarios u ON u.id = r.usuario_id
      INNER JOIN quadras q ON q.id = r.quadra_id
      WHERE r.id = ?
    `)
    .get(id);
}

/**
 * Verifica se já existe uma reserva ativa ocupando a mesma quadra, data e horário.
 * @param {number} quadraId - ID da quadra.
 * @param {string} data - Data no formato YYYY-MM-DD.
 * @param {string} horario - Horário no formato HH:00.
 * @param {number | null} [ignorarReservaId=null] - ID da própria reserva ao remarcar via PATCH.
 * @returns {{ id: number, usuario_id: number } | undefined} Reserva conflitante, se existir.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function buscarConflitoAtivo(quadraId, data, horario, ignorarReservaId = null) {
  const db = getConnection();

  if (ignorarReservaId !== null) {
    return db
      .prepare(`
        SELECT id, usuario_id
        FROM reservas
        WHERE quadra_id = ? AND data = ? AND horario = ? AND status = 'ativa' AND id != ?
      `)
      .get(quadraId, data, horario, ignorarReservaId);
  }

  return db
    .prepare(`
      SELECT id, usuario_id
      FROM reservas
      WHERE quadra_id = ? AND data = ? AND horario = ? AND status = 'ativa'
    `)
    .get(quadraId, data, horario);
}

/**
 * Insere uma nova reserva ativa no banco e retorna o registro completo com JOIN.
 * @param {{ usuarioId: number, quadraId: number, data: string, horario: string, observacao: string }} dados - Dados validados.
 * @returns {object} Reserva criada.
 * @throws {Error} Caso viole o índice UNIQUE idx_reservas_slot_unico ou FK.
 */
function criarReserva({ usuarioId, quadraId, data, horario, observacao }) {
  const db = getConnection();
  const resultado = db
    .prepare(`
      INSERT INTO reservas (usuario_id, quadra_id, data, horario, status, observacao)
      VALUES (?, ?, ?, ?, 'ativa', ?)
    `)
    .run(usuarioId, quadraId, data, horario, observacao);

  return buscarPorId(Number(resultado.lastInsertRowid));
}

/**
 * Atualiza quadra, data, horário e observação de uma reserva existente.
 * @param {number} id - ID da reserva.
 * @param {{ quadraId: number, data: string, horario: string, observacao: string }} dados - Novos dados validados.
 * @returns {object | undefined} Reserva atualizada.
 * @throws {Error} Caso viole o índice UNIQUE idx_reservas_slot_unico ou FK.
 */
function atualizarReserva(id, { quadraId, data, horario, observacao }) {
  const db = getConnection();
  db.prepare(`
    UPDATE reservas
    SET quadra_id = ?, data = ?, horario = ?, observacao = ?
    WHERE id = ?
  `).run(quadraId, data, horario, observacao, id);

  return buscarPorId(id);
}

/**
 * Marca uma reserva como cancelada para liberar o horário sem apagar o histórico.
 * @param {number} id - ID da reserva a cancelar.
 * @returns {void}
 * @throws {Error} Caso ocorra falha na atualização SQL.
 */
function cancelarReserva(id) {
  const db = getConnection();
  // O índice UNIQUE parcial (WHERE status = 'ativa') libera o horário automaticamente
  // quando o status muda para 'cancelada', preservando o registro para o relatório admin.
  db.prepare("UPDATE reservas SET status = 'cancelada' WHERE id = ?").run(id);
}

module.exports = {
  listarReservas,
  buscarPorId,
  buscarConflitoAtivo,
  criarReserva,
  atualizarReserva,
  cancelarReserva
};