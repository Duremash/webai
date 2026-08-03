// When the frontend is hosted separately from the backend (e.g. frontend on
// Netlify, backend on Render), this tells the frontend where to send API
// requests. If the frontend and backend are served from the SAME origin
// (running everything on your own computer, or both together on Render),
// API calls just use relative paths automatically — no need to touch this.
(function () {
  const RENDER_BACKEND_URL = 'https://webai-nja3.onrender.com';

  const host = window.location.hostname;
  const isSameOriginSetup = host === 'localhost' || host === '127.0.0.1' || host.endsWith('.onrender.com');

  window.WEBAI_API_BASE = isSameOriginSetup ? '' : RENDER_BACKEND_URL;
})();
