const Theme = (() => {
  const mql = window.matchMedia('(prefers-color-scheme: dark)');

  function resolve(pref) {
    if (pref === 'auto') return mql.matches ? 'dark' : 'light';
    return pref;
  }

  function apply(pref) {
    document.documentElement.setAttribute('data-theme', resolve(pref));
    document.documentElement.setAttribute('data-theme-pref', pref);
    localStorage.setItem('webai_theme', pref);
    updateHljsTheme();
  }

  function updateHljsTheme() {
    const link = document.getElementById('hljs-theme-link');
    if (!link) return;
    link.href = resolve(get()) === 'dark' ? '/vendor/hljs/dark.css' : '/vendor/hljs/light.css';
  }

  function get() {
    return localStorage.getItem('webai_theme') || 'auto';
  }

  function init() {
    apply(get());
    mql.addEventListener('change', () => {
      if (get() === 'auto') apply('auto');
    });
  }

  return { init, apply, get, resolve };
})();
