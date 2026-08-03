const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { signToken } = require('../utils/jwt');
const { isValidEmail, isValidPassword, isValidUsername } = require('../utils/validators');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiters');
const { ensureDailyReset } = require('../utils/points');

const router = express.Router();
const LOCKOUT_THRESHOLD = 6;
const LOCKOUT_MS = 15 * 60 * 1000;

function cookieOpts() {
  const crossSite = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    // 'none' is required when the frontend (e.g. Netlify) and backend
    // (e.g. Render) live on different domains — browsers won't send
    // 'strict'/'lax' cookies cross-site. 'none' requires secure:true (HTTPS).
    sameSite: crossSite ? 'none' : 'strict',
    secure: crossSite,
    maxAge: 1000 * 60 * 60 * 24 * 90,
  };
}

function publicUser(u) {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    emailVerified: !!u.email_verified,
    registrationComplete: !!u.registration_complete,
    language: u.language,
    theme: u.theme,
    aiPersonality: u.ai_personality,
    aiStyle: u.ai_style,
    aiResponseLength: u.ai_response_length,
    aiCreativity: u.ai_creativity,
    aiFormality: u.ai_formality,
    aiPositivity: u.ai_positivity,
    aiLanguage: u.ai_language,
    avatarType: u.avatar_type,
    avatarData: u.avatar_data,
    memoryEnabled: !!u.memory_enabled,
    points: u.points,
    pointsMax: 500,
  };
}

// STEP 1 — request registration: create the account, no email verification needed
router.post('/register', registerLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'invalid_email', message: 'Введите корректный адрес электронной почты.' });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({ error: 'invalid_password', message: 'Пароль должен быть от 8 до 128 символов.' });
    }

    const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
    if (existing && existing.registration_complete) {
      return res.status(409).json({ error: 'email_taken', message: 'Этот адрес уже зарегистрирован. Попробуйте войти.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const now = Date.now();

    if (existing) {
      db.prepare(`UPDATE users SET password_hash=?, email_verified=1, updated_at=? WHERE id=?`)
        .run(passwordHash, now, existing.id);
    } else {
      db.prepare(`INSERT INTO users (id, email, password_hash, email_verified, created_at, updated_at)
                  VALUES (?, ?, ?, 1, ?, ?)`)
        .run(uuidv4(), email.toLowerCase(), passwordHash, now, now);
    }

    res.json({ message: 'Аккаунт создан.', email: email.toLowerCase() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server_error', message: 'Что-то пошло не так. Попробуйте ещё раз.' });
  }
});

// STEP 2 — finish registration: set username, log the user in
router.post('/complete-registration', async (req, res) => {
  const { email, username } = req.body || {};
  if (!isValidEmail(email)) return res.status(400).json({ error: 'invalid_email', message: 'Некорректный адрес почты.' });
  if (!isValidUsername(username)) {
    return res.status(400).json({ error: 'invalid_username', message: 'Логин: 3–20 символов, буквы/цифры/_/-.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
  if (!user || !user.email_verified) {
    return res.status(403).json({ error: 'not_verified', message: 'Сначала подтвердите почту.' });
  }

  const usernameTaken = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(username, user.id);
  if (usernameTaken) {
    return res.status(409).json({ error: 'username_taken', message: 'Этот логин уже занят.' });
  }

  db.prepare('UPDATE users SET username=?, registration_complete=1, updated_at=? WHERE id=?')
    .run(username, Date.now(), user.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  const token = signToken({ sub: updated.id });
  res.cookie('webai_token', token, cookieOpts());
  res.json({ message: 'Регистрация завершена.', user: publicUser(updated) });
});

// LOGIN
router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (!isValidEmail(email) || typeof password !== 'string') {
    return res.status(400).json({ error: 'invalid_input', message: 'Введите почту и пароль.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
  if (!user) {
    return res.status(401).json({ error: 'invalid_credentials', message: 'Неверная почта или пароль.' });
  }

  if (user.lockout_until && Date.now() < user.lockout_until) {
    const minutes = Math.ceil((user.lockout_until - Date.now()) / 60000);
    return res.status(429).json({ error: 'locked_out', message: `Слишком много попыток. Попробуйте снова через ${minutes} мин.` });
  }

  const passwordOk = await bcrypt.compare(password, user.password_hash);
  if (!passwordOk) {
    const attempts = user.failed_login_attempts + 1;
    const lockout = attempts >= LOCKOUT_THRESHOLD ? Date.now() + LOCKOUT_MS : null;
    db.prepare('UPDATE users SET failed_login_attempts=?, lockout_until=? WHERE id=?').run(attempts, lockout, user.id);
    return res.status(401).json({ error: 'invalid_credentials', message: 'Неверная почта или пароль.' });
  }

  db.prepare('UPDATE users SET failed_login_attempts=0, lockout_until=NULL WHERE id=?').run(user.id);

  if (!user.email_verified) {
    return res.status(403).json({ error: 'not_verified', message: 'Сначала подтвердите электронную почту.', email: user.email });
  }
  if (!user.registration_complete) {
    return res.status(403).json({ error: 'incomplete_registration', message: 'Завершите регистрацию, указав логин.', email: user.email });
  }

  ensureDailyReset(user);
  const token = signToken({ sub: user.id });
  res.cookie('webai_token', token, cookieOpts());
  res.json({ message: 'Вход выполнен.', user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  const crossSite = process.env.NODE_ENV === 'production';
  res.clearCookie('webai_token', { sameSite: crossSite ? 'none' : 'strict', secure: crossSite });
  res.json({ message: 'Вы вышли из аккаунта.' });
});

router.get('/me', (req, res) => {
  const token = req.cookies?.webai_token;
  if (!token) return res.status(401).json({ error: 'not_authenticated' });
  try {
    const { verifyToken } = require('../utils/jwt');
    const payload = verifyToken(token);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
    if (!user) return res.status(401).json({ error: 'not_authenticated' });
    ensureDailyReset(user);
    res.json({ user: publicUser(user) });
  } catch {
    res.status(401).json({ error: 'invalid_token' });
  }
});

module.exports = { router, publicUser };
