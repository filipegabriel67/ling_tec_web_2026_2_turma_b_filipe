/**
 * Configura a instância principal do Express com defesas de segurança, middlewares, estáticos e rotas.
 * Camada: Aplicação HTTP (Rotas / Middlewares).
 */

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const requestLogger = require('./middlewares/requestLogger');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const authRoutes = require('./routes/authRoutes');
const quadraRoutes = require('./routes/quadraRoutes');
const reservaRoutes = require('./routes/reservaRoutes');

const app = express();

// Segurança (Defesa 1 - Helmet): adiciona cabeçalhos HTTP de proteção (X-Content-Type-Options,
// X-Frame-Options, CSP etc.) mitigando XSS, clickjacking e sniffing de MIME.
app.use(helmet());

// Segurança (Defesa 2 - CORS restrito): restringe origens autorizadas ao domínio configurado no .env,
// evitando que sites externos arbitrários façam requisições autenticadas para a API.
app.use(
  cors({
    origin: env.corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

// Segurança: limita o tamanho do payload JSON para evitar abuso de memória por requisições gigantes.
app.use(express.json({ limit: '100kb' }));

// Middleware próprio de auditoria/observabilidade das requisições.
app.use(requestLogger);

// Serve o front-end estático diretamente pelo Express (mesma origem da API).
app.use(express.static(path.resolve(process.cwd(), 'public')));

// Rota de diagnóstico para verificar se a API está respondendo.
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    servico: 'Arena Beach Tennis API'
  });
});

// Rotas de recursos da API
app.use('/api/auth', authRoutes);
app.use('/api/quadras', quadraRoutes);
app.use('/api/reservas', reservaRoutes);

// Qualquer rota /api/* não mapeada cai no 404 padronizado.
app.use('/api', notFoundHandler);

// Tratamento centralizado de erros sempre deve ser o último middleware registrado.
app.use(errorHandler);

module.exports = app;