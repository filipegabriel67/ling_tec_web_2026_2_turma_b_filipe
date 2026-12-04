/**
 * Define os endpoints REST protegidos para criação, consulta, remarcação e cancelamento de reservas.
 * Camada: Rotas HTTP (Router).
 */

const express = require('express');
const reservaService = require('../services/reservaService');
const asyncHandler = require('../utils/asyncHandler');
const { autenticarJWT } = require('../middlewares/authMiddleware');

const router = express.Router();

// Segurança: todas as operações de reservas exigem usuário autenticado via JWT (401).
router.use(autenticarJWT);

// GET /api/reservas -> 200 OK (ou 400 / 401)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const resultado = reservaService.listar(req.usuario, req.query);
    res.status(200).json(resultado);
  })
);

// GET /api/reservas/:id -> 200 OK (ou 400 / 401 / 403 / 404)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const reserva = reservaService.buscarPorId(req.params.id, req.usuario);
    res.status(200).json({ reserva });
  })
);

// POST /api/reservas -> 201 Created (ou 400 / 401 / 404 / 409)
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const reserva = reservaService.criar(req.body, req.usuario);
    res.status(201).json({ reserva });
  })
);

// PATCH /api/reservas/:id -> 200 OK (ou 400 / 401 / 403 / 404 / 409)
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const reserva = reservaService.atualizar(req.params.id, req.body, req.usuario);
    res.status(200).json({ reserva });
  })
);

// DELETE /api/reservas/:id -> 204 No Content (ou 400 / 401 / 403 / 404 / 409)
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    reservaService.cancelar(req.params.id, req.usuario);
    res.status(204).send();
  })
);

module.exports = router;