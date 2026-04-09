'use strict';

const { validationResult } = require('express-validator');
const ExcelJS = require('exceljs');
const pool = require('../config/db');
const aprendizService = require('../services/aprendices.service');

// ── Campos obligatorios esperados en el Excel ────────────────────────────────
const CAMPOS_EXCEL = [
  'tipo_documento',
  'numero_documento',
  'nombres',
  'apellidos',
  'email',
  'numero_ficha',
];

// Tipos de documento válidos
const TIPOS_DOC_VALIDOS = ['CC', 'TI', 'CE', 'PA', 'PEP', 'PPT'];

// ── Helper: normaliza encabezados del Excel a minúsculas sin espacios ────────
function normalizarClave(clave) {
  return String(clave).trim().toLowerCase().replace(/\s+/g, '_');
}

// ── Helper: valida que una fila tenga los campos mínimos ─────────────────────
function validarFila(fila) {
  const errores = [];

  for (const campo of CAMPOS_EXCEL) {
    if (!fila[campo] || String(fila[campo]).trim() === '') {
      errores.push(`El campo '${campo}' es obligatorio`);
    }
  }

  if (fila.tipo_documento && !TIPOS_DOC_VALIDOS.includes(String(fila.tipo_documento).trim().toUpperCase())) {
    errores.push(`Tipo de documento '${fila.tipo_documento}' no válido. Use: ${TIPOS_DOC_VALIDOS.join(', ')}`);
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (fila.email && !emailRegex.test(String(fila.email).trim())) {
    errores.push(`El email '${fila.email}' no tiene formato válido`);
  }

  return errores;
}

// ════════════════════════════════════════════════════════════════════════════
// CONTROLADORES
// ════════════════════════════════════════════════════════════════════════════

/**
 * GET /api/aprendices/fichas-activas
 * Lista todas las fichas de formación con estado ACTIVO.
 */
const getFichasActivas = async (_req, res) => {
  try {
    const [filas] = await pool.query(
      `SELECT id_grupo, numero_ficha, programa, jornada, fecha_inicio, fecha_fin
       FROM grupos_formativos
       WHERE estado = 'ACTIVO'
       ORDER BY numero_ficha ASC`,
    );

    return res.json({
      ok: true,
      total: filas.length,
      data: filas,
    });
  } catch (err) {
    console.error('getFichasActivas error:', err);
    return res.status(500).json({ ok: false, error: 'Error al consultar fichas activas' });
  }
};

/**
 * GET /api/aprendices
 * Lista todos los aprendices registrados.
 */
const getAprendices = async (_req, res) => {
  try {
    const [filas] = await pool.query(
      `SELECT
         p.id_persona,
         p.tipo_documento,
         p.numero_documento,
         p.nombres,
         p.apellidos,
         u.email,
         p.telefono,
         a.estado_formativo,
         g.numero_ficha
       FROM personas p
       INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
       INNER JOIN aprendices a ON a.id_usuario = u.id_usuario
       LEFT JOIN aprendiz_grupo ag ON ag.id_aprendiz = a.id_aprendiz AND ag.estado = 'ACTIVO'
       LEFT JOIN grupos_formativos g ON g.id_grupo = ag.id_grupo
       ORDER BY p.id_persona DESC`
    );

    return res.json({
      ok: true,
      total: filas.length,
      data: filas,
    });
  } catch (err) {
    console.error('getAprendices error:', err);
    return res.status(500).json({ ok: false, error: 'Error al consultar aprendices' });
  }
};

/**
 * POST /api/aprendices/registro
 * Registra un aprendiz de forma individual a partir de un JSON.
 */
const registrarIndividual = async (req, res) => {
  // Verificar errores de express-validator
  const erroresValidacion = validationResult(req);
  if (!erroresValidacion.isEmpty()) {
    return res.status(400).json({
      ok: false,
      error: 'Datos inválidos',
      detalles: erroresValidacion.array().map((e) => ({ campo: e.path, mensaje: e.msg })),
    });
  }

  const datos = {
    tipo_documento:   String(req.body.tipo_documento).trim().toUpperCase(),
    numero_documento: String(req.body.numero_documento).trim(),
    nombres:          String(req.body.nombres).trim(),
    apellidos:        String(req.body.apellidos).trim(),
    email:            String(req.body.email).trim().toLowerCase(),
    telefono:         req.body.telefono ? String(req.body.telefono).trim() : null,
    numero_ficha:     String(req.body.numero_ficha).trim(),
  };

  const conexion = await pool.getConnection();
  try {
    const resultado = await aprendizService.registrarAprendiz(datos, conexion);
    return res.status(201).json({
      ok: true,
      mensaje: 'Aprendiz registrado correctamente',
      data: resultado,
    });
  } catch (err) {
    console.error('registrarIndividual error:', err);

    // Errores conocidos de negocio (lanzados con .status definido)
    if (err.status) {
      return res.status(err.status).json({ ok: false, error: err.message });
    }

    // Duplicado de email o documento (unique key MySQL)
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        error: 'Ya existe un usuario con ese email o número de documento',
      });
    }

    return res.status(500).json({ ok: false, error: 'Error interno al registrar el aprendiz' });
  } finally {
    conexion.release();
  }
};

/**
 * POST /api/aprendices/registro-masivo
 * Recibe un archivo .xlsx y registra los aprendices fila por fila.
 * Retorna un resumen completo: exitosos, fallidos, detalle por fila.
 */
const registrarMasivo = async (req, res) => {
  // Verificar que se subió el archivo
  if (!req.file) {
    return res.status(400).json({
      ok: false,
      error: "Se requiere un archivo Excel. Envía el campo 'archivo' como form-data.",
    });
  }

  let filas;
  try {
    // Parsear el buffer del .xlsx a JSON en memoria usando ExcelJS
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(req.file.buffer);

    const hoja = workbook.worksheets[0];
    if (!hoja || hoja.rowCount < 2) {
      return res.status(400).json({ ok: false, error: 'El archivo está vacío o no tiene datos' });
    }

    // La primera fila contiene los encabezados
    const encabezados = [];
    hoja.getRow(1).eachCell({ includeEmpty: true }, (celda, colNum) => {
      encabezados[colNum] = normalizarClave(celda.value ?? '');
    });

    // Convertir cada fila de datos a objeto usando los encabezados
    filas = [];
    hoja.eachRow({ includeEmpty: false }, (fila, numFila) => {
      if (numFila === 1) return; // saltar encabezado
      const objeto = {};
      fila.eachCell({ includeEmpty: true }, (celda, colNum) => {
        const clave = encabezados[colNum];
        if (clave) objeto[clave] = celda.value !== null && celda.value !== undefined ? String(celda.value).trim() : '';
      });
      // Solo agregar si la fila tiene al menos un valor
      if (Object.values(objeto).some((v) => v !== '')) filas.push(objeto);
    });

    if (filas.length === 0) {
      return res.status(400).json({ ok: false, error: 'El archivo no contiene filas de datos' });
    }
  } catch (err) {
    console.error('Error al parsear el archivo Excel:', err);
    return res.status(422).json({
      ok: false,
      error: 'No se pudo leer el archivo. Verifique que sea un Excel válido (.xlsx).',
    });
  }

  const resultados = [];
  let exitosos = 0;
  let fallidos = 0;

  // Procesar fila por fila (fila 2 en adelante porque la 1 es el encabezado)
  for (let i = 0; i < filas.length; i++) {
    const filaNum = i + 2; // número de fila real en el Excel
    const fila = filas[i];

    // Validar campos mínimos antes de abrir transacción
    const erroresFila = validarFila(fila);
    if (erroresFila.length > 0) {
      fallidos++;
      resultados.push({
        fila: filaNum,
        ok: false,
        numero_documento: fila.numero_documento || '—',
        error: erroresFila.join(' | '),
      });
      continue;
    }

    const datos = {
      tipo_documento:   String(fila.tipo_documento).trim().toUpperCase(),
      numero_documento: String(fila.numero_documento).trim(),
      nombres:          String(fila.nombres).trim(),
      apellidos:        String(fila.apellidos).trim(),
      email:            String(fila.email).trim().toLowerCase(),
      telefono:         fila.telefono ? String(fila.telefono).trim() : null,
      numero_ficha:     String(fila.numero_ficha).trim(),
    };

    const conexion = await pool.getConnection();
    try {
      const resultado = await aprendizService.registrarAprendiz(datos, conexion);
      exitosos++;
      resultados.push({
        fila: filaNum,
        ok: true,
        numero_documento: datos.numero_documento,
        mensaje: 'Registrado correctamente',
        data: resultado,
      });
    } catch (err) {
      fallidos++;
      let mensajeError = 'Error interno';
      if (err.status || err.message) mensajeError = err.message;
      if (err.code === 'ER_DUP_ENTRY')
        mensajeError = 'Ya existe un usuario con ese email o número de documento';

      resultados.push({
        fila: filaNum,
        ok: false,
        numero_documento: datos.numero_documento,
        error: mensajeError,
      });
    } finally {
      conexion.release();
    }
  }

  return res.status(exitosos > 0 ? 207 : 400).json({
    ok: exitosos > 0,
    total: filas.length,
    exitosos,
    fallidos,
    resultados,
  });
};

module.exports = {
  getFichasActivas,
  registrarIndividual,
  registrarMasivo,
  getAprendices,
};
