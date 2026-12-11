import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';

export const AUTH_COOKIE_NAME = 'ljb_token';

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

export function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies[AUTH_COOKIE_NAME]) {
    return req.cookies[AUTH_COOKIE_NAME];
  }
  return null;
}

export function requireAuth(req, res, next) {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      return res.status(401).json({ error: 'Sesi login diperlukan. Silakan login terlebih dahulu.' });
    }
    const decoded = verifyToken(token);
    const user = db
      .prepare('SELECT id, username, role, must_change_password FROM users WHERE id = ?')
      .get(decoded.sub);

    if (!user) {
      return res.status(401).json({ error: 'Akun tidak ditemukan atau sesi tidak valid.' });
    }

    req.user = {
      id: user.id,
      username: user.username,
      role: user.role,
      mustChangePassword: Boolean(user.must_change_password),
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Token tidak valid atau telah kedaluwarsa.' });
  }
}

export function socketAuthMiddleware(socket, next) {
  try {
    let token = socket.handshake.auth?.token;
    if (!token && socket.handshake.headers?.cookie) {
      const cookies = Object.fromEntries(
        socket.handshake.headers.cookie.split(';').map((c) => {
          const idx = c.indexOf('=');
          if (idx === -1) return [c.trim(), ''];
          return [c.slice(0, idx).trim(), decodeURIComponent(c.slice(idx + 1).trim())];
        })
      );
      token = cookies[AUTH_COOKIE_NAME];
    }

    if (!token) {
      return next(new Error('Unauthorized'));
    }

    const decoded = verifyToken(token);
    socket.user = decoded;
    return next();
  } catch {
    return next(new Error('Unauthorized'));
  }
}
