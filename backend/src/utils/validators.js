const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Zа-яА-ЯёЁ0-9_-]{3,20}$/;

function isValidEmail(email) {
  return typeof email === 'string' && email.length <= 254 && EMAIL_RE.test(email);
}

function isValidPassword(password) {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

function isValidUsername(username) {
  return typeof username === 'string' && USERNAME_RE.test(username);
}

// Strip control chars and cap length. Actual XSS defense happens at render time
// (frontend inserts user/AI content via textContent or an escaping markdown renderer,
// never raw innerHTML), so we don't HTML-escape here to avoid double-encoding.
function sanitizeText(text, maxLen = 8000) {
  if (typeof text !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').slice(0, maxLen).trim();
}

function generateVerificationCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

module.exports = {
  isValidEmail,
  isValidPassword,
  isValidUsername,
  sanitizeText,
  generateVerificationCode,
};
