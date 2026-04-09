'use strict';

const { Router } = require('express');
const { body } = require('express-validator');
const upload = require('../middlewares/uploadMiddleware');
const ctrl = require('../controllers/aprendices.controller');

const router = Router();

// ── Validaciones reutilizables para el registro individual ──────────────────
const validacionesRegistro = [
  body('tipo_documento')
    .trim()
    .notEmpty().withMessage('El tipo de documento es obligatorio')
    .isIn(['CC', 'TI', 'CE', 'PA', 'PEP', 'PPT'])
    .withMessage('Tipo de documento no valido. Use: CC, TI, CE, PA, PEP o PPT'),

  body('numero_documento')
    .trim()
    .notEmpty().withMessage('El numero de documento es obligatorio')
    .isLength({ min: 5, max: 20 }).withMessage('El documento debe tener entre 5 y 20 caracteres'),

  body('nombres')
    .trim()
    .notEmpty().withMessage('Los nombres son obligatorios')
    .isLength({ max: 100 }).withMessage('Los nombres no pueden superar 100 caracteres'),

  body('apellidos')
    .trim()
    .notEmpty().withMessage('Los apellidos son obligatorios')
    .isLength({ max: 100 }).withMessage('Los apellidos no pueden superar 100 caracteres'),

  body('email')
    .trim()
    .notEmpty().withMessage('El email es obligatorio')
    .isEmail().withMessage('El email no tiene un formato valido')
    .isLength({ max: 120 }).withMessage('El email no puede superar 120 caracteres'),

  body('telefono')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 20 }).withMessage('El telefono no puede superar 20 caracteres'),

  body('numero_ficha')
    .trim()
    .notEmpty().withMessage('El numero de ficha es obligatorio'),
];

// ── Rutas ───────────────────────────────────────────────────────────────────

/**
 * GET /api/aprendices/fichas-activas
 * Devuelve la lista de fichas con estado ACTIVO (util para poblar formularios)
 */
router.get('/fichas-activas', ctrl.getFichasActivas);

/**
 * GET /api/aprendices
 * Devuelve la lista de aprendices registrados.
 */
router.get('/', ctrl.getAprendices);

/**
 * POST /api/aprendices/registro
 * Registra un aprendiz individualmente mediante un JSON
 */
router.post('/registro', validacionesRegistro, ctrl.registrarIndividual);

/**
 * POST /api/aprendices/registro-masivo
 * Recibe un archivo .xlsx y registra los aprendices fila por fila
 * Campo del formulario multipart: "archivo"
 */
router.post(
  '/registro-masivo',
  upload.single('archivo'),
  ctrl.registrarMasivo,
);

module.exports = router;
