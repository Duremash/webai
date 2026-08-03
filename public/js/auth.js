const Auth = (() => {
  let pendingEmail = '';

  function showScreen(id) {
    document.querySelectorAll('[data-screen]').forEach((s) => s.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
  }

  function setError(id, message) {
    const el = document.getElementById(id);
    el.textContent = message || '';
  }

  function setLoading(btn, loading, loadingText, defaultKey) {
    btn.disabled = loading;
    if (loading) {
      btn.dataset.originalText = btn.textContent;
      btn.innerHTML = `<span class="spinner" style="margin:0 auto;"></span>`;
    } else {
      btn.textContent = I18n.get(defaultKey);
    }
  }

  function init() {
    document.getElementById('langPicker').classList.remove('hidden');

    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => showScreen(btn.dataset.goto));
    });

    document.getElementById('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      setError('registerError', '');
      const email = document.getElementById('registerEmail').value.trim();
      const password = document.getElementById('registerPassword').value;
      const btn = document.getElementById('registerSubmit');
      setLoading(btn, true);
      try {
        const res = await Api.post('/api/auth/register', { email, password });
        pendingEmail = res.email;
        showScreen('screen-finish');
      } catch (err) {
        setError('registerError', err.message || I18n.get('errors.generic'));
      } finally {
        setLoading(btn, false, null, 'auth.continue_btn');
      }
    });

    document.getElementById('finishForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      setError('finishError', '');
      const username = document.getElementById('finishUsername').value.trim();
      const btn = document.getElementById('finishSubmit');
      setLoading(btn, true);
      try {
        const res = await Api.post('/api/auth/complete-registration', { email: pendingEmail, username });
        document.dispatchEvent(new CustomEvent('webai:authenticated', { detail: { user: res.user } }));
      } catch (err) {
        setError('finishError', err.message || I18n.get('errors.generic'));
      } finally {
        setLoading(btn, false, null, 'auth.finish_btn');
      }
    });

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      setError('loginError', '');
      document.getElementById('loginBanner').classList.add('hidden');
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      const btn = document.getElementById('loginSubmit');
      setLoading(btn, true);
      try {
        const res = await Api.post('/api/auth/login', { email, password });
        document.dispatchEvent(new CustomEvent('webai:authenticated', { detail: { user: res.user } }));
      } catch (err) {
        if (err.code === 'not_verified') {
          pendingEmail = email;
          const banner = document.getElementById('loginBanner');
          banner.textContent = I18n.get('auth.verify_first');
          banner.classList.remove('hidden');
        } else {
          setError('loginError', err.message || I18n.get('errors.generic'));
        }
      } finally {
        setLoading(btn, false, null, 'auth.login_btn');
      }
    });
  }

  function reset() {
    showScreen('screen-register');
    document.getElementById('registerForm').reset();
    document.getElementById('loginForm').reset();
  }

  return { init, showScreen, reset };
})();
