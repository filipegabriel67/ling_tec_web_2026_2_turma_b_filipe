/**
 * Ponto de entrada da aplicação: inicializa o esquema do banco e sobe o servidor HTTP.
 * Camada: Infraestrutura / Inicialização.
 */

const env = require('./config/env');
const app = require('./app');
const { getConnection, closeConnection } = require('./database/connection');
const { createSchema } = require('./database/schema');

// Garante que o esquema e as restrições do SQLite existam ao subir a aplicação.
const db = getConnection();
createSchema(db);

const server = app.listen(env.port, () => {
  console.log(`Servidor rodando em http://localhost:${env.port} (${env.nodeEnv})`);
});

/**
 * Encerra o servidor HTTP e fecha a conexão SQLite de forma limpa ao receber sinal do sistema.
 * @returns {void}
 */
function encerrarGraciosamente() {
  console.log('Encerrando servidor...');
  server.close(() => {
    closeConnection();
    process.exit(0);
  });
}

process.on('SIGINT', encerrarGraciosamente);
process.on('SIGTERM', encerrarGraciosamente);