'use strict';
// PostgreSQL (Neon) connection. Vercel's Neon integration provides DATABASE_URL automatically.
const { Pool } = require('pg');

let pool = null;
let ready = null;

function connectionString() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL_UNPOOLED;
  if (!url) throw Object.assign(new Error('DATABASE_URL is not set'), { code: 'ENOTFOUND' });
  return url;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    display_name VARCHAR(20) NOT NULL,
    avatar JSONB,
    cash BIGINT NOT NULL DEFAULT 0,
    progress JSONB,
    missions_done SMALLINT NOT NULL DEFAULT 0,
    show_on_board SMALLINT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    last_login_at TIMESTAMPTZ
  )`,
  'CREATE INDEX IF NOT EXISTS ix_users_board ON users (show_on_board, missions_done DESC, cash DESC)',
  `CREATE TABLE IF NOT EXISTS sessions (
    id CHAR(64) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    user_agent VARCHAR(200)
  )`,
  'CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions (user_id)',
  'CREATE INDEX IF NOT EXISTS ix_sessions_exp ON sessions (expires_at)',
  `CREATE TABLE IF NOT EXISTS password_resets (
    id CHAR(64) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ
  )`,
  'CREATE INDEX IF NOT EXISTS ix_resets_user ON password_resets (user_id)',
  `CREATE TABLE IF NOT EXISTS rate_limits (
    k VARCHAR(190) PRIMARY KEY,
    hits INT NOT NULL,
    reset_at TIMESTAMPTZ NOT NULL
  )`
];

async function init() {
  pool = new Pool({
    connectionString: connectionString(),
    max: Number(process.env.DB_POOL || 3),
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000
  });
  pool.on('error', function (e) { console.error('[db] idle client error', e.code || e.message); });
  for (const sql of SCHEMA) await pool.query(sql);
}

function ensure() {
  if (!ready) ready = init().catch(function (e) { ready = null; pool = null; throw e; });
  return ready;
}

// Write queries with "?" placeholders; they are numbered ($1, $2, ...) here.
function number(sql) { let i = 0; return sql.replace(/\?/g, function () { i += 1; return '$' + i; }); }

async function q(sql, params) {
  await ensure();
  const res = await pool.query(number(sql), params || []);
  return res.rows;
}

module.exports = { q, ensure };
