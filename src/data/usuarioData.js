/**
 * Realiza operações SQL parametrizadas na tabela de usuários.
 * Camada: Dados (Repositório).
 */

const { getConnection } = require('../database/connection');

/**
 * Busca um usuário pelo e-mail (incluindo senha_hash apenas para verificação de login).
 * @param {string} email - E-mail normalizado do usuário.
 * @returns {{ id: number, nome: string, email: string, senha_hash: string, papel: string, criado_em: string } | undefined} Usuário encontrado ou undefined.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function buscarPorEmail(email) {
  const db = getConnection();
  // Segurança: placeholder (?) impede SQL Injection ao consultar com entrada do usuário.
  const stmt = db.prepare(`
    SELECT id, nome, email, senha_hash, papel, criado_em
    FROM usuarios
    WHERE email = ?
  `);
  return stmt.get(email);
}

/**
 * Busca um usuário pelo ID retornando apenas campos públicos seguros (sem senha_hash).
 * @param {number} id - Identificador único do usuário.
 * @returns {{ id: number, nome: string, email: string, papel: string, criado_em: string } | undefined} Dados públicos do usuário ou undefined.
 * @throws {Error} Caso ocorra falha na consulta SQL.
 */
function buscarPorId(id) {
  const db = getConnection();
  // Segurança: senha_hash é omitida da projeção para nunca circular fora do fluxo de autenticação.
  const stmt = db.prepare(`
    SELECT id, nome, email, papel, criado_em
    FROM usuarios
    WHERE id = ?
  `);
  return stmt.get(id);
}

/**
 * Insere um novo usuário na tabela usuarios e retorna seus dados públicos.
 * @param {{ nome: string, email: string, senhaHash: string, papel: string }} dados - Dados validados do usuário.
 * @returns {{ id: number, nome: string, email: string, papel: string, criado_em: string }} Usuário criado sem senha_hash.
 * @throws {Error} Caso viole restrição UNIQUE de e-mail ou ocorra falha no banco.
 */
function criarUsuario({ nome, email, senhaHash, papel }) {
  const db = getConnection();
  const stmt = db.prepare(`
    INSERT INTO usuarios (nome, email, senha_hash, papel)
    VALUES (?, ?, ?, ?)
  `);
  const resultado = stmt.run(nome, email, senhaHash, papel);
  return buscarPorId(Number(resultado.lastInsertRowid));
}

module.exports = {
  buscarPorEmail,
  buscarPorId,
  criarUsuario
};