/**
 * Define e cria o esquema relacional do sistema (tabelas, chaves e restrições de negócio).
 * Camada: Dados (Esquema do Banco).
 */

/**
 * Cria as tabelas usuarios, quadras e reservas caso ainda não existam.
 * @param {import('better-sqlite3').Database} db - Conexão ativa com o SQLite.
 * @returns {void}
 * @throws {Error} Caso ocorra falha na execução do DDL.
 */
function createSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      senha_hash TEXT NOT NULL,
      -- Restrição de domínio: impede cadastro de papéis inválidos diretamente no banco.
      papel TEXT NOT NULL CHECK (papel IN ('jogador', 'admin')),
      criado_em TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS quadras (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL UNIQUE,
      tipo_piso TEXT NOT NULL,
      ativa INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS reservas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL,
      quadra_id INTEGER NOT NULL,
      data TEXT NOT NULL,
      -- REGRA DE NEGÓCIO (faixa de funcionamento): a arena opera de 17h às 22h,
      -- portanto os horários válidos de início (blocos de 1h) são 17:00 até 21:00.
      horario TEXT NOT NULL CHECK (horario IN ('17:00', '18:00', '19:00', '20:00', '21:00')),
      status TEXT NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'cancelada')),
      observacao TEXT NOT NULL DEFAULT '',
      criado_em TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
      FOREIGN KEY (quadra_id) REFERENCES quadras(id) ON DELETE RESTRICT
    );

    -- REGRA DE NEGÓCIO PRINCIPAL (anti-duplicidade no banco):
    -- O índice UNIQUE parcial garante que uma mesma quadra, na mesma data e horário,
    -- não possa ter mais de uma reserva 'ativa' simultaneamente, mesmo em condição de corrida
    -- (duas requisições chegando no mesmo milissegundo), liberando o horário se houver cancelamento.
    CREATE UNIQUE INDEX IF NOT EXISTS idx_reservas_slot_unico
      ON reservas (quadra_id, data, horario)
      WHERE status = 'ativa';
  `);
}

module.exports = {
  createSchema
};