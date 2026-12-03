/**
 * Define os endpoints REST do recurso Quadras, grade de horários e relatório administrativo.
 * Camada: Rotas HTTP (Router).
 */

const express = require('express');
const quadraService = require('../services/quadraService');
const asyncHandler = require('../utils/asyncHandler');
const { autenticarJWT, exigirPapel } = require('../middlewares/authMiddleware');

const router = express.Router();

// Ordem das rotas: caminhos fixos (/disponibilidade e /relatorio) devem vir ANTES de /:id,
// caso contrário o Express interpretaria "disponibilidade" ou "relatorio" como parâmetro :id.

// GET /api/quadras/disponibilidade?data=YYYY-MM-DD -> 200 OK (ou 400)
router.get(
  '/disponibilidade',
  asyncHandler(async (req, res) => {
    const grade = quadraService.listarDisponibilidadePorData(req.query.data);
    res.status(200).json(grade);
  })
);

// GET /api/quadras/relatorio -> 200 OK (apenas admin: 401 / 403)
router.get(
  '/relatorio',
  autenticarJWT,
  exigirPapel('admin'),
  asyncHandler(async (_req, res) => {
    const relatorio = quadraService.obterRelatorioOcupacao();
    res.status(200).json(relatorio);
  })
);

// GET /api/quadras -> 200 OK
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const apenasAtivas = req.query.ativas === 'true';
    const quadras = quadraService.listar(apenasAtivas);
    res.status(200).json({ quadras });
  })
);

// GET /api/quadras/:id -> 200 OK (ou 400 / 404)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const quadra = quadraService.buscarPorId(req.params.id);
    res.status(200).json({ quadra });
  })
);

// POST /api/quadras -> 201 Created (apenas admin: 400 / 401 / 403 / 409)
router.post(
  '/',
  autenticarJWT,
  exigirPapel('admin'),
  asyncHandler(async (req, res) => {
    const quadra = quadraService.criar(req.body);
    res.status(201).json({ quadra });
  })
);

// PATCH /api/quadras/:id -> 200 OK (apenas admin: 400 / 401 / 403 / 404 / 409)
router.patch(
  '/:id',
  autenticarJWT,
  exigirPapel('admin'),
  asyncHandler(async (req, res) => {
    const quadra = quadraService.atualizar(req.params.id, req.body);
    res.status(200).json({ quadra });
  })
);

module.exports = router;