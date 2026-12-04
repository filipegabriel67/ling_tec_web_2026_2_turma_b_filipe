/**
 * Define os endpoints HTTP de cadastro, login e consulta do usuário autenticado.
 * Camada: Rotas HTTP (Router).
 */

const express = require('express');
const authService = require('../services/authService');
const asyncHandler = require('../utils/asyncHandler');
const { autenticarJWT } = require('../middlewares/authMiddleware');
const { loginRateLimiter } = require('../middlewares/rateLimiter');

const router = express.Router();

// POST /api/auth/register -> 201 Created (ou 400 / 409)
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const resultado = await authService.registrar(req.body);
    res.status(201).json(resultado);
  })
);

// POST /api/auth/login -> 200 OK (ou 400 / 401 / 429)
router.post(
  '/login',
  loginRateLimiter,
  asyncHandler(async (req, res) => {
    const resultado = await authService.autenticar(req.body);
    res.status(200).json(resultado);
  })
);

// GET /api/auth/me -> 200 OK (ou 401)
router.get(
  '/me',
  autenticarJWT,
  asyncHandler(async (req, res) => {
    const usuario = authService.obterPerfil(req.usuario.id);
    res.status(200).json({ usuario });
  })
);

module.exports = router;