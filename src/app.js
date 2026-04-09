'use strict';

const express = require('express');
const app = express();

// ── Middlewares globales ────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── CORS basico (ajustar origenes en produccion) ────────────────────────────
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ── Rutas ───────────────────────────────────────────────────────────────────
const aprendicesRouter = require('./routes/aprendices.routes');
app.use('/api/aprendices', aprendicesRouter);

// ── Ruta raiz de health-check ───────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({ ok: true, mensaje: 'API SIGMA MVP activa ' });
});

// ── Manejo de rutas no encontradas ──────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ ok: false, error: 'Ruta no encontrada' });
});

// ── Manejo global de errores ─────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(' Error no controlado:', err);
  res.status(500).json({ ok: false, error: 'Error interno del servidor' });
});

module.exports = app;
