const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const { isValidEmail, isValidPassword, isValidUsername } = require('../utils/validators');
const { publicUser } = require('./auth');

const router = express.Router();
router.use(requireAuth);

const ALLOWED_LANGS = ['ru', 'en', 'kk', 'zh'];
const ALLOWED_THEMES = ['light', 'dark', 'auto'];
const ALLOWED_PERSONALITIES = ['friendly', 'serious', 'teacher', 'programmer', 'funny', 'strict', 'confident', 'sarcastic', 'arrogant', 'rude'];
const ALLOWED_LEVELS = ['low', 'medium', 'high'];

router.get('/profile', (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.put('/profile/username', (req, res) => {
  const { username } = req.body || {};
  if (!isValidUsername(username)) return res.status(400).json({ error: 'invalid_username', message: 'Логин: 3–20 символов.' });
  const taken = db.prepare('SELECT id FROM users WHERE username=? AND id!=?').get(username, req.user.id);
  if (taken) return res.status(409).json({ error: 'username_taken', message: 'Этот логин уже занят.' });
  db.prepare('UPDATE users SET username=?, updated_at=? WHERE id=?').run(username, Date.now(), req.user.id);
  res.json({ message: 'Логин обновлён.' });
});

router.put('/profile/password', async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!isValidPassword(newPassword)) return res.status(400).json({ error: 'invalid_password', message: 'Новый пароль: 8–128 символов.' });
  const ok = await bcrypt.compare(currentPassword || '', req.user.password_hash);
  if (!ok) return res.status(401).json({ error: 'invalid_password', message: 'Текущий пароль неверен.' });
  const hash = await bcrypt.hash(newPassword, 12);
  db.prepare('UPDATE users SET password_hash=?, updated_at=? WHERE id=?').run(hash, Date.now(), req.user.id);
  res.json({ message: 'Пароль обновлён.' });
});

router.put('/profile/email', async (req, res) => {
  const { newEmail, password } = req.body || {};
  if (!isValidEmail(newEmail)) return res.status(400).json({ error: 'invalid_email', message: 'Некорректная почта.' });
  const ok = await bcrypt.compare(password || '', req.user.password_hash);
  if (!ok) return res.status(401).json({ error: 'invalid_password', message: 'Неверный пароль.' });
  const taken = db.prepare('SELECT id FROM users WHERE email=? AND id!=?').get(newEmail.toLowerCase(), req.user.id);
  if (taken) return res.status(409).json({ error: 'email_taken', message: 'Эта почта уже используется.' });

  db.prepare('UPDATE users SET email=?, updated_at=? WHERE id=?')
    .run(newEmail.toLowerCase(), Date.now(), req.user.id);
  res.json({ message: 'Почта обновлена.' });
});

router.put('/settings', (req, res) => {
  const b = req.body || {};
  const updates = [];
  const params = [];

  if (b.language !== undefined) {
    if (!ALLOWED_LANGS.includes(b.language)) return res.status(400).json({ error: 'invalid_language' });
    updates.push('language=?'); params.push(b.language);
  }
  if (b.theme !== undefined) {
    if (!ALLOWED_THEMES.includes(b.theme)) return res.status(400).json({ error: 'invalid_theme' });
    updates.push('theme=?'); params.push(b.theme);
  }
  if (b.aiPersonality !== undefined) {
    if (!ALLOWED_PERSONALITIES.includes(b.aiPersonality)) return res.status(400).json({ error: 'invalid_personality' });
    updates.push('ai_personality=?'); params.push(b.aiPersonality);
  }
  if (b.aiStyle !== undefined) { updates.push('ai_style=?'); params.push(String(b.aiStyle).slice(0, 40)); }
  if (b.aiResponseLength !== undefined) {
    if (!ALLOWED_LEVELS.includes(b.aiResponseLength)) return res.status(400).json({ error: 'invalid_value' });
    updates.push('ai_response_length=?'); params.push(b.aiResponseLength);
  }
  if (b.aiCreativity !== undefined) {
    if (!ALLOWED_LEVELS.includes(b.aiCreativity)) return res.status(400).json({ error: 'invalid_value' });
    updates.push('ai_creativity=?'); params.push(b.aiCreativity);
  }
  if (b.aiFormality !== undefined) { updates.push('ai_formality=?'); params.push(String(b.aiFormality).slice(0, 40)); }
  if (b.aiPositivity !== undefined) {
    if (!ALLOWED_LEVELS.includes(b.aiPositivity)) return res.status(400).json({ error: 'invalid_value' });
    updates.push('ai_positivity=?'); params.push(b.aiPositivity);
  }
  if (b.aiLanguage !== undefined) { updates.push('ai_language=?'); params.push(String(b.aiLanguage).slice(0, 10)); }
  if (b.memoryEnabled !== undefined) { updates.push('memory_enabled=?'); params.push(b.memoryEnabled ? 1 : 0); }

  if (!updates.length) return res.status(400).json({ error: 'no_updates', message: 'Нет данных для обновления.' });

  updates.push('updated_at=?'); params.push(Date.now());
  params.push(req.user.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id=?`).run(...params);

  if (b.memoryEnabled === false) {
    db.prepare('DELETE FROM memory_facts WHERE user_id=?').run(req.user.id);
  }

  const updated = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  res.json({ message: 'Настройки сохранены.', user: publicUser(updated) });
});

router.put('/avatar', (req, res) => {
  const { type, data } = req.body || {};
  if (!['pixel', 'photo', 'default'].includes(type)) return res.status(400).json({ error: 'invalid_type' });
  if (type !== 'default' && (typeof data !== 'string' || data.length > 2_000_000)) {
    return res.status(400).json({ error: 'invalid_data', message: 'Данные аватара некорректны или слишком велики.' });
  }
  db.prepare('UPDATE users SET avatar_type=?, avatar_data=?, updated_at=? WHERE id=?')
    .run(type, type === 'default' ? null : data, Date.now(), req.user.id);
  res.json({ message: 'Аватар обновлён.' });
});

router.get('/memory', (req, res) => {
  const facts = db.prepare('SELECT id, fact_key, fact_value, created_at FROM memory_facts WHERE user_id=? ORDER BY created_at DESC').all(req.user.id);
  res.json({ facts });
});

router.delete('/memory/:id', (req, res) => {
  db.prepare('DELETE FROM memory_facts WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ message: 'Запись удалена.' });
});

module.exports = router;
