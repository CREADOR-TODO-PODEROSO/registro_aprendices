'use strict';

const mysql = require('mysql2/promise');

/**
 * Pool de conexiones a MySQL.
 * Reutilizado en toda la aplicación para evitar abrir/cerrar conexiones
 * en cada peticion.
 */
const pool = mysql.createPool({
  host:              process.env.DB_HOST     || 'localhost',
  port:              Number(process.env.DB_PORT) || 3306,
  user:              process.env.DB_USER     || 'root',
  password:          process.env.DB_PASSWORD || '',
  database:          process.env.DB_NAME     || 'sigma_mvp',
  charset:           'utf8mb4',
  waitForConnections: true,
  connectionLimit:   10,
  queueLimit:        0,
  timezone:          'local',
});

// Verificacion de conectividad al arrancar
pool.getConnection()
  .then((conn) => {
    console.log('  Conexion a MySQL establecida');
    conn.release();
  })
  .catch((err) => {
    console.error('  No se pudo conectar a MySQL:', err.message);
    process.exit(1);
  });

module.exports = pool;
