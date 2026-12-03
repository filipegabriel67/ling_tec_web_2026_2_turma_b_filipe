/**
 * Gerencia a conexão única com o banco de dados SQLite via better-sqlite3.
 * Camada: Dados (Infraestrutura de Banco).
 */

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const env = require('../config/env');

let dbInstance = null;

/**
 * Retorna a conexão ativa com o banco SQLite, criando o diretório e aplicando PRAGMAs na primeira chamada.
 * @returns {import('better-sqlite3').Database} Instância configurada do banco SQLite.
 * @throws {Error} Caso não seja possível criar o diretório ou abrir o arquivo do banco.
 */
function getConnection() {
  if (dbInstance) {
    return dbInstance;
  }

  const dbDir = path.dirname(env.dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  dbInstance = new Database(env.dbPath);

  // Integridade referencial: no SQLite, chaves estrangeiras ficam desativadas por padrão
  // e precisam ser ligadas explicitamente em toda conexão para que FKs bloqueiem dados órfãos.
  dbInstance.pragma('foreign_keys = ON');

  // Concorrência: o modo WAL reduz bloqueios entre leituras e escritas simultâneas na API.
  dbInstance.pragma('journal_mode = WAL');

  return dbInstance;
}

/**
 * Fecha a conexão ativa com o banco de dados, caso esteja aberta.
 * @returns {void}
 */
function closeConnection() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

module.exports = {
  getConnection,
  closeConnection
};