import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { db } from '../db.js';
import {
  AUTH_COOKIE_NAME,
  requireAuth,
  signToken,
} from '../middleware/auth.js';
import { logger } from '../services/logger.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.DISABLE_AUTH_RATE_LIMIT === '1',
  message: {
    error: 'Terlalu banyak percobaan login. Silakan coba lagi dalam 15 menit.',
  },
});

router.post('/login', loginLimiter, (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password wajib diisi.' });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE username = ?')
    .get(String(username).trim());

  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    logger.warn('AUTH', `Percobaan login gagal untuk username "${String(username)}"`);
    return res.status(401).json({ error: 'Username atau password salah.' });
  }

  const token = signToken(user);
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  logger.info('AUTH', `Admin "${user.username}" berhasil login.`);
  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      mustChangePassword: Boolean(user.must_change_password),
    },
  });
});

router.post('/logout', (req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME);
  return res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

router.post('/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Password lama dan password baru wajib diisi.' });
  }
  if (String(newPassword).length < 8) {
    return res.status(400).json({ error: 'Password baru minimal 8 karakter.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user || !bcrypt.compareSync(String(currentPassword), user.password_hash)) {
    return res.status(400).json({ error: 'Password lama tidak sesuai.' });
  }

  const newHash = bcrypt.hashSync(String(newPassword), 10);
  db.prepare(
    `UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?`
  ).run(newHash, user.id);

  logger.info('AUTH', `Admin "${user.username}" memperbarui password.`);
  return res.json({ ok: true, mustChangePassword: false });
});

export default router;
