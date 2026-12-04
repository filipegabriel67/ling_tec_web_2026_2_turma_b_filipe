/**
 * Middlewares de autenticação via JWT (401) e autorização baseada em papéis (403).
 * Camada: Middlewares HTTP (Segurança).
 */

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { UnauthorizedError, ForbiddenError } = require('../utils/errors');

/**
 * Exige um token Bearer válido no cabeçalho Authorization e anexa req.usuario.
 * @param {import('express').Request} req - Requisição Express.
 * @param {import('express').Response} _res - Resposta Express.
 * @param {import('express').NextFunction} next - Próximo middleware.
 * @returns {void}
 * @throws {UnauthorizedError} Se o cabeçalho estiver ausente, malformado ou o token for inválido/expirado.
 */
function autenticarJWT(req, _res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Token de autenticação não informado.'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new UnauthorizedError('Token de autenticação inválido.'));
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);

    // O ID e o papel passam a vir exclusivamente do token assinado pelo servidor,
    // nunca de parâmetros enviados livremente no corpo ou URL.
    req.usuario = {
      id: Number(payload.sub),
      nome: payload.nome,
      papel: payload.papel
    };

    return next();
  } catch (_erro) {
    return next(new UnauthorizedError('Sessão inválida ou expirada. Faça login novamente.'));
  }
}

/**
 * Restringe o acesso da rota apenas aos papéis informados (ex.: 'admin', 'jogador').
 * @param {...string} papeisPermitidos - Lista de papéis autorizados.
 * @returns {import('express').RequestHandler} Middleware de autorização.
 */
function exigirPapel(...papeisPermitidos) {
  return (req, _res, next) => {
    if (!req.usuario) {
      return next(new UnauthorizedError());
    }

    if (!papeisPermitidos.includes(req.usuario.papel)) {
      return next(
        new ForbiddenError('Seu perfil não possui permissão para acessar este recurso.')
      );
    }

    return next();
  };
}

module.exports = {
  autenticarJWT,
  exigirPapel
};