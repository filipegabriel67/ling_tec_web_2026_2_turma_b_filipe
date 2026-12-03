/**
 * Envolve handlers assíncronos de rota para encaminhar exceções ao errorHandler centralizado.
 * Camada: Utilitários / Infraestrutura HTTP.
 */

/**
 * Garante que Promises rejeitadas em rotas Express 4 cheguem ao middleware de erro via next(err).
 * @param {Function} fn - Função assíncrona (req, res, next) da rota.
 * @returns {import('express').RequestHandler} Handler compatível com Express.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;