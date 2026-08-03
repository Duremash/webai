const { verifyToken } = require('../utils/jwt');
const db = require('../db/database');
const { ensureDailyReset } = require('../utils/points');

function requireAuth(req, res, next) {
  const token = req.cookies?.webai_token;
  if (!token) {
    return res.status(401).json({ error: 'not_authenticated', message: 'Требуется вход в аккаунт.' });
  }
  try {
    const payload = verifyToken(token);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'not_authenticated', message: 'Аккаунт не найден.' });
    }
    if (!user.email_verified || !user.registration_complete) {
      return res.status(403).json({ error: 'not_verified', message: 'Подтвердите почту, чтобы продолжить.' });
    }
    ensureDailyReset(user);
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'invalid_token', message: 'Сессия истекла. Войдите снова.' });
  }
}

module.exports = { requireAuth };
