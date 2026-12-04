/**
 * Middleware próprio para registrar método, rota, status e tempo de resposta das requisições.
 * Camada: Middlewares HTTP.
 */

/**
 * Registra no console um resumo seguro de cada requisição HTTP ao finalizar a resposta.
 * @param {import('express').Request} req - Requisição Express.
 * @param {import('express').Response} res - Resposta Express.
 * @param {import('express').NextFunction} next - Próximo middleware.
 * @returns {void}
 */
function requestLogger(req, res, next) {
  const inicioMs = Date.now();

  res.on('finish', () => {
    const duracaoMs = Date.now() - inicioMs;
    // Segurança: registramos apenas método, caminho, status e tempo — nunca cabeçalhos
    // (onde trafega o token JWT) nem corpo da requisição (onde trafegam senhas).
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duracaoMs}ms)`);
  });

  next();
}

module.exports = requestLogger;