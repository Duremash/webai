const crypto = require('crypto');

// Double-submit cookie CSRF protection.
// A random token is set as a readable cookie; the frontend must echo it back
// in the X-CSRF-Token header on every state-changing request. A cross-site
// attacker can trigger the request but cannot read the cookie to copy its value.

function issueCsrfToken(req, res, next) {
  const crossSite = process.env.NODE_ENV === 'production';
  if (!req.cookies?.webai_csrf) {
    const token = crypto.randomBytes(24).toString('hex');
    res.cookie('webai_csrf', token, {
      httpOnly: false,
      sameSite: crossSite ? 'none' : 'strict',
      secure: crossSite,
      maxAge: 1000 * 60 * 60 * 24 * 90,
    });
    req.csrfToken = token;
  } else {
    req.csrfToken = req.cookies.webai_csrf;
  }
  next();
}

function verifyCsrf(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) return next();

  const cookieToken = req.cookies?.webai_csrf;
  const headerToken = req.get('X-CSRF-Token');

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'csrf_failed', message: 'Не удалось подтвердить запрос. Обновите страницу.' });
  }
  next();
}

module.exports = { issueCsrfToken, verifyCsrf };
