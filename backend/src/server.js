require('dotenv').config();

// Safety net: log unexpected errors instead of letting the process crash
// (e.g. transient SMTP/network hiccups should never take the whole server down).
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');

require('./db/database'); // initializes schema on boot

const { issueCsrfToken, verifyCsrf } = require('./middleware/csrf');
const { generalLimiter } = require('./middleware/rateLimiters');
const { router: authRouter } = require('./routes/auth');
const userRouter = require('./routes/user');
const chatRouter = require('./routes/chat');

const app = express();
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
    },
  },
}));
app.use(cors({ origin: process.env.CLIENT_URL || true, credentials: true }));
app.use(express.json({ limit: '3mb' }));
app.use(cookieParser());
app.use(generalLimiter);
app.use(issueCsrfToken);
app.use(verifyCsrf);

app.get('/api/csrf-token', (req, res) => res.json({ csrfToken: req.csrfToken }));

app.use('/api/auth', authRouter);
app.use('/api/user', userRouter);
app.use('/api/chats', chatRouter);

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: Date.now() }));

// Serve frontend
const publicDir = path.join(__dirname, '..', '..', 'public');
app.use(express.static(publicDir, { maxAge: '1d', extensions: ['html'] }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(publicDir, 'index.html'));
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'server_error', message: 'Внутренняя ошибка сервера.' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`WebAi запущен: http://localhost:${PORT}`);
});
