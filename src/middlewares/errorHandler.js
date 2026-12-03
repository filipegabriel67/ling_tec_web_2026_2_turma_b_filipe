/**
 * Middlewares centralizados para rotas inexistentes da API e tratamento uniforme de erros.
 * Camada: Middlewares HTTP.
 */

const env = require('../config/env');
const { AppError, NotFoundError } = require('../utils/errors');

/**
 * Encaminha erro 404 quando nenhuma rota da API corresponde à URL requisitada.
 * @param {import('express').Request} req - Requisição Express.
 * @param {import('express').Response} _res - Resposta Express.
 * @param {import('express').NextFunction} next - Próximo middleware.
 * @returns {void}
 */
function notFoundHandler(req, _res, next) {
  next(new NotFoundError(`Rota não encontrada: ${req.method} ${req.originalUrl}`));
}

/**
 * Converte erros de domínio, validação, JSON inválido e banco de dados em respostas HTTP padronizadas.
 * @param {Error} err - Erro lançado durante o processamento da requisição.
 * @param {import('express').Request} _req - Requisição Express.
 * @param {import('express').Response} res - Resposta Express.
 * @param {import('express').NextFunction} _next - Assinatura exigida pelo Express para error middleware.
 * @returns {import('express').Response}
 */
function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      erro: err.message,
      codigo: err.code
    });
  }

  // Trata JSON malformado enviado no corpo antes de chegar às rotas.
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      erro: 'Corpo da requisição possui JSON inválido.',
      codigo: 'INVALID_JSON'
    });
  }

  // Rede de segurança: se duas requisições simultâneas passarem pela verificação do serviço
  // ao mesmo tempo, o índice UNIQUE do SQLite bloqueia a segunda e traduzimos aqui para 409.
  if (err && typeof err.code === 'string' && err.code.startsWith('SQLITE_CONSTRAINT')) {
    return res.status(409).json({
      erro: 'Operação em conflito com restrição de integridade dos dados.',
      codigo: 'CONSTRAINT_CONFLICT'
    });
  }

  console.error('Erro interno não tratado:', err);

  // Segurança: em produção não expomos detalhes internos nem stack trace ao cliente,
  // evitando vazar caminhos de arquivos ou estrutura do servidor.
  return res.status(500).json({
    erro: env.nodeEnv === 'development' ? err.message : 'Erro interno no servidor.',
    codigo: 'INTERNAL_ERROR'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};