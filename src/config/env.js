/**
 * Carrega e valida as variáveis de ambiente da aplicação.
 * Camada: Configuração / Infraestrutura.
 */

const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

// Segurança: falha rapidamente na inicialização caso o segredo do JWT não esteja configurado,
// evitando que a aplicação suba com uma chave padrão previsível ou indefinida.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
  throw new Error(
    'Variável JWT_SECRET ausente ou muito curta no .env (mínimo 16 caracteres).'
  );
}

const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  dbPath: path.resolve(process.cwd(), process.env.DB_PATH || './data/arena.db'),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000'
};

module.exports = env;