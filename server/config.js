import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, process.env.DATA_DIR || './data');
const SESSIONS_DIR = path.resolve(ROOT_DIR, process.env.SESSIONS_DIR || './sessions');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(SESSIONS_DIR, { recursive: true });

function loadOrCreateJwtSecret() {
  const envSecret = (process.env.JWT_SECRET || '').trim();
  if (envSecret.length >= 32) {
    return envSecret;
  }

  const secretFile = path.join(DATA_DIR, '.jwt_secret');
  if (fs.existsSync(secretFile)) {
    const existing = fs.readFileSync(secretFile, 'utf8').trim();
    if (existing.length >= 32) {
      return existing;
    }
  }

  const generated = crypto.randomBytes(64).toString('hex');
  fs.writeFileSync(secretFile, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

export const SESSION_ID_REGEX = /^[a-z0-9_-]{2,40}$/;

export function isValidSessionId(id) {
  return typeof id === 'string' && SESSION_ID_REGEX.test(id);
}

export const config = {
  rootDir: ROOT_DIR,
  port: Number.parseInt(process.env.PORT || '3000', 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'production',
  dataDir: DATA_DIR,
  sessionsDir: SESSIONS_DIR,
  dbPath: path.join(DATA_DIR, 'lintasjb.db'),
  jwtSecret: loadOrCreateJwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminUsername: (process.env.ADMIN_USERNAME || 'admin').trim(),
  adminPassword: process.env.ADMIN_PASSWORD || 'LintasJB@2026',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  brandName: 'LintasJB Group',
};
