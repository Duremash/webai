const Settings = (() => {
  let user = null;

  function setActivePill(grid, value) {
    grid.querySelectorAll('.option-pill').forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.value === value);
    });
  }

  function syncUiFromUser() {
    setActivePill(document.getElementById('personalityGrid'), user.aiPersonality);
    setActivePill(document.getElementById('lengthGrid'), user.aiResponseLength);
    setActivePill(document.getElementById('creativityGrid'), user.aiCreativity);
    setActivePill(document.getElementById('positivityGrid'), user.aiPositivity);
    setActivePill(document.getElementById('themeGrid'), Theme.get());
    setActivePill(document.getElementById('languageGrid'), I18n.current());
    document.getElementById('memoryToggle').checked = !!user.memoryEnabled;
    if (user.memoryEnabled) loadMemoryFacts();
  }

  async function saveSetting(key, value) {
    try {
      const res = await Api.put('/api/user/settings', { [key]: value });
      Object.assign(user, res.user);
      document.dispatchEvent(new CustomEvent('webai:user-updated', { detail: { user } }));
    } catch (err) {
      Toast.show(err.message, 'error');
    }
  }

  function wireOptionGrid(gridId, settingKey, onExtra) {
    const grid = document.getElementById(gridId);
    grid.querySelectorAll('.option-pill').forEach((pill) => {
      pill.addEventListener('click', async () => {
        setActivePill(grid, pill.dataset.value);
        if (settingKey) await saveSetting(settingKey, pill.dataset.value);
        if (onExtra) await onExtra(pill.dataset.value);
      });
    });
  }

  async function loadMemoryFacts() {
    const listEl = document.getElementById('memoryFactsList');
    try {
      const res = await Api.get('/api/user/memory');
      if (!res.facts.length) {
        listEl.innerHTML = `<p style="color:var(--text-muted); font-size:13.5px;">${I18n.get('settings.memory_empty')}</p>`;
        return;
      }
      listEl.innerHTML = res.facts.map((f) => `
        <div class="memory-fact-row" data-id="${f.id}">
          <span class="value">${Render.escapeHtml(f.fact_value)}</span>
          <button class="btn-icon" data-delete-fact="${f.id}">✕</button>
        </div>`).join('');
      listEl.querySelectorAll('[data-delete-fact]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await Api.del(`/api/user/memory/${btn.dataset.deleteFact}`);
          loadMemoryFacts();
        });
      });
    } catch (err) {
      Toast.show(err.message, 'error');
    }
  }

  function init(currentUser) {
    user = currentUser;
    wireOptionGrid('personalityGrid', 'aiPersonality');
    wireOptionGrid('lengthGrid', 'aiResponseLength');
    wireOptionGrid('creativityGrid', 'aiCreativity');
    wireOptionGrid('positivityGrid', 'aiPositivity');
    wireOptionGrid('themeGrid', 'theme', async (value) => { Theme.apply(value); });
    wireOptionGrid('languageGrid', null, async (value) => { await I18n.setLanguage(value); });

    document.getElementById('memoryToggle').addEventListener('change', async (e) => {
      await saveSetting('memoryEnabled', e.target.checked);
      if (e.target.checked) loadMemoryFacts();
      else document.getElementById('memoryFactsList').innerHTML = '';
    });

    document.addEventListener('webai:user-updated', (e) => { user = e.detail.user; });
  }

  return { init, syncUiFromUser, refreshMemoryIfEnabled: () => { if (user && user.memoryEnabled) loadMemoryFacts(); } };
})();
