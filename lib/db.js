'use strict';
const mysql = require('mysql2/promise');

let pool = null;
let ready = null;

function config(withDb) {
  const useSsl = String(process.env.DB_SSL || 'true').toLowerCase() !== 'false';
  const cfg = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 4000),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    timezone: 'Z',
    dateStrings: false,
    connectTimeout: 10000,
    ssl: useSsl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined
  };
  if (withDb) cfg.database = dbName();
  return cfg;
}

function dbName() {
  const n = process.env.DB_NAME || 'gta6';
  if (!/^[A-Za-z0-9_]{1,64}$/.test(n)) throw new Error('DB_NAME may only contain letters, numbers and underscores.');
  return n;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    display_name VARCHAR(20) NOT NULL,
    avatar JSON NULL,
    cash BIGINT NOT NULL DEFAULT 0,
    progress JSON NULL,
    missions_done TINYINT UNSIGNED NOT NULL DEFAULT 0,
    show_on_board TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    last_login_at DATETIME NULL,
    UNIQUE KEY uq_users_email (email),
    KEY ix_users_board (show_on_board, missions_done, cash)
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id CHAR(64) NOT NULL PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL,
    expires_at DATETIME NOT NULL,
    user_agent VARCHAR(200) NULL,
    KEY ix_sessions_user (user_id),
    KEY ix_sessions_exp (expires_at)
  )`,
  `CREATE TABLE IF NOT EXISTS password_resets (
    id CHAR(64) NOT NULL PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    KEY ix_resets_user (user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    k VARCHAR(190) NOT NULL PRIMARY KEY,
    hits INT NOT NULL,
    reset_at DATETIME NOT NULL
  )`
];

async function init() {
  // Create the database itself if it is missing, then the tables.
  const conn = await mysql.createConnection(config(false));
  try {
    await conn.query('CREATE DATABASE IF NOT EXISTS `' + dbName() + '` CHARACTER SET utf8mb4 COLLATE utf8mb4_bin');
  } finally { await conn.end(); }
  pool = mysql.createPool(Object.assign(config(true), {
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_POOL || 3),
    maxIdle: 2,
    idleTimeout: 30000,
    enableKeepAlive: true,
    charset: 'utf8mb4'
  }));
  for (const sql of SCHEMA) await pool.query(sql);
}

function ensure() {
  if (!ready) ready = init().catch(function (e) { ready = null; throw e; });
  return ready;
}

async function q(sql, params) {
  await ensure();
  const [rows] = await pool.execute(sql, params || []);
  return rows;
}

module.exports = { q, ensure };
