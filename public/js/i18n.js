const I18n = (() => {
  const SUPPORTED = ['ru', 'en', 'kk', 'zh'];
  let dict = {};
  let current = 'ru';

  function detectDefault() {
    const stored = localStorage.getItem('webai_lang');
    if (stored && SUPPORTED.includes(stored)) return stored;
    const nav = (navigator.language || 'ru').slice(0, 2);
    return SUPPORTED.includes(nav) ? nav : 'ru';
  }

  function get(key) {
    const parts = key.split('.');
    let node = dict;
    for (const p of parts) {
      node = node && node[p];
    }
    return typeof node === 'string' ? node : key;
  }

  async function setLanguage(lang) {
    if (!SUPPORTED.includes(lang)) lang = 'ru';
    const res = await fetch(`/locales/${lang}.json`);
    dict = await res.json();
    current = lang;
    localStorage.setItem('webai_lang', lang);
    document.documentElement.lang = lang === 'kk' ? 'kk' : lang === 'zh' ? 'zh' : lang;
    applyToDom();
    document.dispatchEvent(new CustomEvent('webai:lang-changed', { detail: { lang } }));
  }

  function applyToDom() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      el.textContent = get(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', get(el.getAttribute('data-i18n-placeholder')));
    });
  }

  async function init() {
    await setLanguage(detectDefault());
  }

  return { init, setLanguage, get, current: () => current, applyToDom, SUPPORTED };
})();
