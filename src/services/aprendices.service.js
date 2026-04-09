'use strict';

const bcrypt = require('bcryptjs');

const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;

// ── Helper: crea un error de negocio con código HTTP ────────────────────────
function crearError(mensaje, status = 400) {
  const err = new Error(mensaje);
  err.status = status;
  return err;
}

// ════════════════════════════════════════════════════════════════════════════
/**
 * registrarAprendiz
 *
 * Ejecuta los 6 pasos del flujo de registro dentro de una transacción.
 * Si cualquier paso falla, se hace ROLLBACK completo.
 *
 * @param {Object} datos         - Datos del aprendiz a registrar
 * @param {Object} conexion      - Conexión mysql2 obtenida desde el pool
 * @returns {Object}             - { id_usuario, id_aprendiz, id_grupo }
 */
async function registrarAprendiz(datos, conexion) {
  const {
    tipo_documento,
    numero_documento,
    nombres,
    apellidos,
    email,
    telefono,
    numero_ficha,
  } = datos;

  await conexion.beginTransaction();

  try {
    // ──────────────────────────────────────────────────────────────────────
    // PASO 1 — Validar que la ficha existe y tiene estado ACTIVO
    // ──────────────────────────────────────────────────────────────────────
    const [fichas] = await conexion.execute(
      `SELECT id_grupo
       FROM grupos_formativos
       WHERE numero_ficha = ? AND estado = 'ACTIVO'
       LIMIT 1`,
      [numero_ficha],
    );

    if (fichas.length === 0) {
      throw crearError(
        `La ficha '${numero_ficha}' no existe o no tiene estado ACTIVO`,
        400,
      );
    }
    const id_grupo = fichas[0].id_grupo;

    // ──────────────────────────────────────────────────────────────────────
    // PASO 2 — Obtener el id_rol del rol 'Aprendiz'
    // ──────────────────────────────────────────────────────────────────────
    const [roles] = await conexion.execute(
      `SELECT id_rol FROM roles WHERE nombre = 'Aprendiz' LIMIT 1`,
    );

    if (roles.length === 0) {
      throw crearError(
        "El rol 'Aprendiz' no está configurado en la base de datos. Contacte al administrador.",
        500,
      );
    }
    const id_rol = roles[0].id_rol;

    // ──────────────────────────────────────────────────────────────────────
    // PASO 3 — Crear credenciales en `usuarios`
    //          Password por defecto = bcrypt(numero_documento)
    // ──────────────────────────────────────────────────────────────────────
    const passwordHash = await bcrypt.hash(numero_documento, SALT_ROUNDS);

    const [resultUsuario] = await conexion.execute(
      `INSERT INTO usuarios (email, password, id_rol, estado)
       VALUES (?, ?, ?, 'ACTIVO')`,
      [email, passwordHash, id_rol],
    );
    const id_usuario = resultUsuario.insertId;

    // ──────────────────────────────────────────────────────────────────────
    // PASO 4 — Guardar datos demográficos en `personas`
    // ──────────────────────────────────────────────────────────────────────
    await conexion.execute(
      `INSERT INTO personas (id_usuario, tipo_documento, numero_documento, nombres, apellidos, telefono)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id_usuario, tipo_documento, numero_documento, nombres, apellidos, telefono],
    );

    // ──────────────────────────────────────────────────────────────────────
    // PASO 5 — Activar al aprendiz en `aprendices`
    //          estado_formativo = 'EN_FORMACION' por defecto
    // ──────────────────────────────────────────────────────────────────────
    const [resultAprendiz] = await conexion.execute(
      `INSERT INTO aprendices (id_usuario, estado_formativo, estado)
       VALUES (?, 'EN_FORMACION', 'ACTIVO')`,
      [id_usuario],
    );
    const id_aprendiz = resultAprendiz.insertId;

    // ──────────────────────────────────────────────────────────────────────
    // PASO 6 — Matricular al aprendiz en la ficha → `aprendiz_grupo`
    // ──────────────────────────────────────────────────────────────────────
    await conexion.execute(
      `INSERT INTO aprendiz_grupo (id_aprendiz, id_grupo, estado)
       VALUES (?, ?, 'ACTIVO')`,
      [id_aprendiz, id_grupo],
    );

    // ── Confirmar la transacción ─────────────────────────────────────────
    await conexion.commit();

    return { id_usuario, id_aprendiz, id_grupo };

  } catch (err) {
    // Revertir TODO si algo falló
    await conexion.rollback();
    throw err; // propagar al controlador
  }
}

module.exports = { registrarAprendiz };
