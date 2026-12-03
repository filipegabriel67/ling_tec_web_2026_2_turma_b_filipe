/**
 * Realiza operações SQL parametrizadas para quadras, disponibilidade e relatório de ocupação.
 * Camada: Dados (Repositório).
 */

const { getConnection } = require('../database/connection');

/**
 * Lista todas as quadras cadastradas ordenadas por ID.
 * @param {boolean} [apenasAtivas=false] - Quando true, filtra somente quadras ativas (ativa = 1).
 * @returns {Array<{ id: number, nome: string, tipo_piso: string, ativa: number }>} Lista de quadras.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function listarQuadras(apenasAtivas = false) {
  const db = getConnection();
  const sql = apenasAtivas
    ? 'SELECT id, nome, tipo_piso, ativa FROM quadras WHERE ativa = 1 ORDER BY id ASC'
    : 'SELECT id, nome, tipo_piso, ativa FROM quadras ORDER BY id ASC';
  return db.prepare(sql).all();
}

/**
 * Busca uma quadra específica pelo ID.
 * @param {number} id - Identificador da quadra.
 * @returns {{ id: number, nome: string, tipo_piso: string, ativa: number } | undefined} Quadra encontrada ou undefined.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function buscarPorId(id) {
  const db = getConnection();
  return db
    .prepare('SELECT id, nome, tipo_piso, ativa FROM quadras WHERE id = ?')
    .get(id);
}

/**
 * Busca uma quadra pelo nome para verificar duplicidade antes de cadastrar ou renomear.
 * @param {string} nome - Nome da quadra.
 * @returns {{ id: number, nome: string, tipo_piso: string, ativa: number } | undefined} Quadra encontrada ou undefined.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function buscarPorNome(nome) {
  const db = getConnection();
  return db
    .prepare('SELECT id, nome, tipo_piso, ativa FROM quadras WHERE LOWER(nome) = LOWER(?)')
    .get(nome);
}

/**
 * Cadastra uma nova quadra no banco de dados.
 * @param {{ nome: string, tipoPiso: string, ativa: number }} dados - Dados validados da quadra.
 * @returns {{ id: number, nome: string, tipo_piso: string, ativa: number }} Quadra criada.
 * @throws {Error} Caso viole a restrição UNIQUE do nome ou ocorra erro no SQLite.
 */
function criarQuadra({ nome, tipoPiso, ativa }) {
  const db = getConnection();
  const resultado = db
    .prepare('INSERT INTO quadras (nome, tipo_piso, ativa) VALUES (?, ?, ?)')
    .run(nome, tipoPiso, ativa);
  return buscarPorId(Number(resultado.lastInsertRowid));
}

/**
 * Atualiza os dados de uma quadra existente.
 * @param {number} id - ID da quadra.
 * @param {{ nome: string, tipoPiso: string, ativa: number }} dados - Novos valores validados.
 * @returns {{ id: number, nome: string, tipo_piso: string, ativa: number } | undefined} Quadra atualizada.
 * @throws {Error} Caso viole a restrição UNIQUE ou ocorra falha no SQLite.
 */
function atualizarQuadra(id, { nome, tipoPiso, ativa }) {
  const db = getConnection();
  db.prepare(`
    UPDATE quadras
    SET nome = ?, tipo_piso = ?, ativa = ?
    WHERE id = ?
  `).run(nome, tipoPiso, ativa, id);
  return buscarPorId(id);
}

/**
 * Lista os pares (quadra_id, horario) já ocupados por reservas ativas em uma data específica.
 * @param {string} data - Data no formato YYYY-MM-DD.
 * @returns {Array<{ quadra_id: number, horario: string }>} Horários ocupados na data informada.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function listarHorariosOcupadosNaData(data) {
  const db = getConnection();
  return db
    .prepare(`
      SELECT quadra_id, horario
      FROM reservas
      WHERE data = ? AND status = 'ativa'
    `)
    .all(data);
}

/**
 * Gera estatísticas de ocupação por quadra usando LEFT JOIN e funções de agregação.
 * @returns {Array<{ quadra_id: number, quadra_nome: string, tipo_piso: string, ativa: number, total_registros: number, reservas_ativas: number, reservas_canceladas: number }>} Resumo agrupado por quadra.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function gerarRelatorioOcupacao() {
  const db = getConnection();
  // LEFT JOIN garante que quadras sem nenhuma reserva ainda apareçam no relatório com contagem 0.
  return db
    .prepare(`
      SELECT
        q.id AS quadra_id,
        q.nome AS quadra_nome,
        q.tipo_piso,
        q.ativa,
        COUNT(r.id) AS total_registros,
        COALESCE(SUM(CASE WHEN r.status = 'ativa' THEN 1 ELSE 0 END), 0) AS reservas_ativas,
        COALESCE(SUM(CASE WHEN r.status = 'cancelada' THEN 1 ELSE 0 END), 0) AS reservas_canceladas
      FROM quadras q
      LEFT JOIN reservas r ON r.quadra_id = q.id
      GROUP BY q.id, q.nome, q.tipo_piso, q.ativa
      ORDER BY q.id ASC
    `)
    .all();
}

module.exports = {
  listarQuadras,
  buscarPorId,
  buscarPorNome,
  criarQuadra,
  atualizarQuadra,
  listarHorariosOcupadosNaData,
  gerarRelatorioOcupacao
};