const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimiters');
const { sanitizeText } = require('../utils/validators');
const { generateReply, saveMemoryFact, detectIntent } = require('../ai/engine');
const { spendPoints } = require('../utils/points');

const router = express.Router();
router.use(requireAuth);

function chatBelongsToUser(chatId, userId) {
  return db.prepare('SELECT * FROM chats WHERE id=? AND user_id=?').get(chatId, userId);
}

function autoTitle(text) {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length > 40 ? clean.slice(0, 40) + '…' : clean || 'Новый чат';
}

// List chats (with optional search)
router.get('/', (req, res) => {
  const { q } = req.query;
  let chats;
  if (q) {
    chats = db.prepare('SELECT * FROM chats WHERE user_id=? AND title LIKE ? ORDER BY updated_at DESC')
      .all(req.user.id, `%${q}%`);
  } else {
    chats = db.prepare('SELECT * FROM chats WHERE user_id=? ORDER BY updated_at DESC').all(req.user.id);
  }
  res.json({ chats });
});

router.post('/', (req, res) => {
  const id = uuidv4();
  const now = Date.now();
  db.prepare('INSERT INTO chats (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.user.id, 'Новый чат', now, now);
  res.status(201).json({ chat: { id, user_id: req.user.id, title: 'Новый чат', created_at: now, updated_at: now } });
});

router.get('/:id/messages', (req, res) => {
  const chat = chatBelongsToUser(req.params.id, req.user.id);
  if (!chat) return res.status(404).json({ error: 'not_found', message: 'Чат не найден.' });
  const messages = db.prepare('SELECT * FROM messages WHERE chat_id=? ORDER BY created_at ASC').all(chat.id);
  res.json({ chat, messages });
});

router.put('/:id/title', (req, res) => {
  const chat = chatBelongsToUser(req.params.id, req.user.id);
  if (!chat) return res.status(404).json({ error: 'not_found' });
  const title = sanitizeText(req.body?.title || '', 80) || 'Новый чат';
  db.prepare('UPDATE chats SET title=?, updated_at=? WHERE id=?').run(title, Date.now(), chat.id);
  res.json({ message: 'Название обновлено.' });
});

router.delete('/:id', (req, res) => {
  const chat = chatBelongsToUser(req.params.id, req.user.id);
  if (!chat) return res.status(404).json({ error: 'not_found' });
  db.prepare('DELETE FROM chats WHERE id=?').run(chat.id);
  res.json({ message: 'Чат удалён.' });
});

// Send a message -> get AI reply
router.post('/:id/messages', aiLimiter, async (req, res) => {
  try {
    const chat = chatBelongsToUser(req.params.id, req.user.id);
    if (!chat) return res.status(404).json({ error: 'not_found', message: 'Чат не найден.' });

    const content = sanitizeText(req.body?.content || '', 6000);
    if (!content) return res.status(400).json({ error: 'empty_message', message: 'Сообщение не может быть пустым.' });

    const now = Date.now();
    const userMsgId = uuidv4();
    db.prepare('INSERT INTO messages (id, chat_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(userMsgId, chat.id, 'user', content, now);

    const isFirstMessage = db.prepare('SELECT COUNT(*) as c FROM messages WHERE chat_id=?').get(chat.id).c === 1;
    if (isFirstMessage) {
      db.prepare('UPDATE chats SET title=? WHERE id=?').run(autoTitle(content), chat.id);
    }

    const history = db.prepare('SELECT * FROM messages WHERE chat_id=? ORDER BY created_at ASC').all(chat.id);
    const intent = detectIntent(content);
    const spend = spendPoints(req.user, intent);
    if (!spend.ok) {
      db.prepare('DELETE FROM messages WHERE id=?').run(userMsgId);
      return res.status(402).json({
        error: 'insufficient_points',
        message: `Недостаточно баллов (нужно ${spend.cost}, осталось ${spend.remaining}). Баллы обновятся завтра.`,
        remaining: spend.remaining,
        cost: spend.cost,
      });
    }
    const { reply, personalityUpdate, memoryFactToSave } = await generateReply({ text: content, user: req.user, chatHistory: history });

    if (personalityUpdate) {
      db.prepare('UPDATE users SET ai_personality=?, updated_at=? WHERE id=?').run(personalityUpdate, Date.now(), req.user.id);
    }
    if (memoryFactToSave) {
      saveMemoryFact(req.user.id, memoryFactToSave);
    }

    const aiMsgId = uuidv4();
    const aiNow = Date.now();
    db.prepare('INSERT INTO messages (id, chat_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(aiMsgId, chat.id, 'assistant', reply, aiNow);

    db.prepare('UPDATE chats SET updated_at=? WHERE id=?').run(aiNow, chat.id);

    res.status(201).json({
      userMessage: { id: userMsgId, chat_id: chat.id, role: 'user', content, created_at: now },
      aiMessage: { id: aiMsgId, chat_id: chat.id, role: 'assistant', content: reply, created_at: aiNow },
      personalityChanged: personalityUpdate,
      points: { remaining: spend.remaining, cost: spend.cost, level: spend.level },
    });
  } catch (err) {
    console.error('Error in POST /:id/messages:', err);
    res.status(500).json({ error: 'server_error', message: 'Не удалось получить ответ ИИ. Попробуйте ещё раз.' });
  }
});

// Edit a user message (and regenerate AI response that follows it)
router.put('/:id/messages/:messageId', aiLimiter, async (req, res) => {
  const chat = chatBelongsToUser(req.params.id, req.user.id);
  try {
    if (!chat) return res.status(404).json({ error: 'not_found' });
    const message = db.prepare('SELECT * FROM messages WHERE id=? AND chat_id=?').get(req.params.messageId, chat.id);
    if (!message || message.role !== 'user') return res.status(404).json({ error: 'not_found', message: 'Сообщение не найдено.' });

    const content = sanitizeText(req.body?.content || '', 6000);
    if (!content) return res.status(400).json({ error: 'empty_message' });

    db.prepare('UPDATE messages SET content=?, edited=1 WHERE id=?').run(content, message.id);

    // remove everything after this message, then regenerate
    db.prepare('DELETE FROM messages WHERE chat_id=? AND created_at > ?').run(chat.id, message.created_at);

    const history = db.prepare('SELECT * FROM messages WHERE chat_id=? ORDER BY created_at ASC').all(chat.id);
    const editIntent = detectIntent(content);
    const editSpend = spendPoints(req.user, editIntent);
    if (!editSpend.ok) {
      return res.status(402).json({
        error: 'insufficient_points',
        message: `Недостаточно баллов (нужно ${editSpend.cost}, осталось ${editSpend.remaining}). Баллы обновятся завтра.`,
        remaining: editSpend.remaining,
        cost: editSpend.cost,
      });
    }
    const { reply, personalityUpdate, memoryFactToSave } = await generateReply({ text: content, user: req.user, chatHistory: history });

    if (personalityUpdate) {
      db.prepare('UPDATE users SET ai_personality=?, updated_at=? WHERE id=?').run(personalityUpdate, Date.now(), req.user.id);
    }
    if (memoryFactToSave) {
      saveMemoryFact(req.user.id, memoryFactToSave);
    }

    const aiMsgId = uuidv4();
    const aiNow = Date.now();
    db.prepare('INSERT INTO messages (id, chat_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(aiMsgId, chat.id, 'assistant', reply, aiNow);
    db.prepare('UPDATE chats SET updated_at=? WHERE id=?').run(aiNow, chat.id);

    res.json({
      aiMessage: { id: aiMsgId, chat_id: chat.id, role: 'assistant', content: reply, created_at: aiNow },
      points: { remaining: editSpend.remaining, cost: editSpend.cost, level: editSpend.level },
    });
  } catch (err) {
    console.error('Error in PUT /:id/messages/:messageId:', err);
    res.status(500).json({ error: 'server_error', message: 'Не удалось получить ответ ИИ. Попробуйте ещё раз.' });
  }
});

router.delete('/:id/messages/:messageId', (req, res) => {
  const chat = chatBelongsToUser(req.params.id, req.user.id);
  if (!chat) return res.status(404).json({ error: 'not_found' });
  db.prepare('DELETE FROM messages WHERE id=? AND chat_id=?').run(req.params.messageId, chat.id);
  res.json({ message: 'Сообщение удалено.' });
});

// Regenerate the last AI response
router.post('/:id/regenerate', aiLimiter, async (req, res) => {
  const chat = chatBelongsToUser(req.params.id, req.user.id);
  try {
    if (!chat) return res.status(404).json({ error: 'not_found' });

    const lastAi = db.prepare("SELECT * FROM messages WHERE chat_id=? AND role='assistant' ORDER BY created_at DESC LIMIT 1").get(chat.id);
    if (!lastAi) return res.status(404).json({ error: 'not_found', message: 'Нет ответа для пересоздания.' });
    const lastUser = db.prepare("SELECT * FROM messages WHERE chat_id=? AND role='user' AND created_at < ? ORDER BY created_at DESC LIMIT 1")
      .get(chat.id, lastAi.created_at);
    if (!lastUser) return res.status(404).json({ error: 'not_found' });

    db.prepare('DELETE FROM messages WHERE id=?').run(lastAi.id);

    const history = db.prepare('SELECT * FROM messages WHERE chat_id=? ORDER BY created_at ASC').all(chat.id);
    const regenIntent = detectIntent(lastUser.content);
    const regenSpend = spendPoints(req.user, regenIntent);
    if (!regenSpend.ok) {
      return res.status(402).json({
        error: 'insufficient_points',
        message: `Недостаточно баллов (нужно ${regenSpend.cost}, осталось ${regenSpend.remaining}). Баллы обновятся завтра.`,
        remaining: regenSpend.remaining,
        cost: regenSpend.cost,
      });
    }
    const { reply, personalityUpdate, memoryFactToSave } = await generateReply({ text: lastUser.content, user: req.user, chatHistory: history });

    if (personalityUpdate) {
      db.prepare('UPDATE users SET ai_personality=?, updated_at=? WHERE id=?').run(personalityUpdate, Date.now(), req.user.id);
    }
    if (memoryFactToSave) {
      saveMemoryFact(req.user.id, memoryFactToSave);
    }

    const aiMsgId = uuidv4();
    const aiNow = Date.now();
    db.prepare('INSERT INTO messages (id, chat_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(aiMsgId, chat.id, 'assistant', reply, aiNow);
    db.prepare('UPDATE chats SET updated_at=? WHERE id=?').run(aiNow, chat.id);

    res.json({
      aiMessage: { id: aiMsgId, chat_id: chat.id, role: 'assistant', content: reply, created_at: aiNow },
      points: { remaining: regenSpend.remaining, cost: regenSpend.cost, level: regenSpend.level },
    });
  } catch (err) {
    console.error('Error in POST /:id/regenerate:', err);
    res.status(500).json({ error: 'server_error', message: 'Не удалось получить ответ ИИ. Попробуйте ещё раз.' });
  }
});

module.exports = router;
