// Thin fetch wrapper: attaches CSRF token to state-changing requests,
// always sends cookies, and normalizes error handling.
const Api = (() => {
  let csrfToken = null;
  const BASE = window.WEBAI_API_BASE || '';

  function url(path) {
    return `${BASE}${path}`;
  }

  async function ensureCsrf() {
    if (csrfToken) return csrfToken;
    const res = await fetch(url('/api/csrf-token'), { credentials: 'include' });
    const data = await res.json();
    csrfToken = data.csrfToken;
    return csrfToken;
  }

  async function request(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (method !== 'GET') {
      headers['X-CSRF-Token'] = await ensureCsrf();
    }
    let res;
    try {
      res = await fetch(url(path), {
        method,
        headers,
        credentials: 'include',
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      const netErr = new Error('network');
      netErr.isNetworkError = true;
      throw netErr;
    }

    let data = null;
    try { data = await res.json(); } catch { /* no body */ }

    if (!res.ok) {
      const err = new Error((data && data.message) || 'request_failed');
      err.status = res.status;
      err.code = data && data.error;
      err.data = data;
      throw err;
    }
    return data;
  }

  return {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body),
    put: (path, body) => request('PUT', path, body),
    del: (path) => request('DELETE', path),
  };
})();

