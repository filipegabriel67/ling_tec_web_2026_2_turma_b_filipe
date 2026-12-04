/**
 * Limita tentativas repetidas de login por IP para mitigar ataques de força bruta.
 * Camada: Middlewares HTTP (Segurança).
 */

const rateLimit = require('express-rate-limit');

// Segurança (Defesa 3 - Rate Limit no /login): bloqueia abuso automatizado de tentativas
// de senha por IP dentro de uma janela de 15 minutos, retornando status 429.
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    erro: 'Muitas tentativas de login a partir deste endereço. Aguarde 15 minutos e tente novamente.',
    codigo: 'TOO_MANY_REQUESTS'
  }
});

module.exports = {
  loginRateLimiter
};