(async function bootstrap() {
  await I18n.init();
  Theme.init();
  Avatar.init();

  const langSelect = document.getElementById('langSelect');
  langSelect.value = I18n.current();
  langSelect.addEventListener('change', () => I18n.setLanguage(langSelect.value));
  document.addEventListener('webai:lang-changed', (e) => {
    langSelect.value = e.detail.lang;
  });

  wireOverlays();

  let currentUser = null;

  function showAuthView() {
    document.getElementById('authView').classList.remove('hidden');
    document.getElementById('appView').classList.add('hidden');
    document.getElementById('langPicker').classList.remove('hidden');
    document.querySelectorAll('.overlay-backdrop').forEach((o) => o.classList.add('hidden'));
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('show');
    Auth.reset();
  }

  function updatePointsUI(points, pointsMax) {
    const max = pointsMax || 500;
    document.getElementById('pointsValue').textContent = points;
    document.getElementById('pointsBarFill').style.width = `${Math.max(0, Math.min(100, (points / max) * 100))}%`;
  }

  function updateSidebarIdentity(user) {
    document.getElementById('sidebarUsername').textContent = user.username || '';
    Avatar.renderInto(document.getElementById('sidebarAvatar'), user.avatarType, user.avatarData, user.username?.[0]);
    updatePointsUI(user.points, user.pointsMax);
  }

  document.addEventListener('webai:points-updated', (e) => {
    updatePointsUI(e.detail.remaining, 500);
  });

  async function showAppView(user) {
    currentUser = user;
    document.getElementById('authView').classList.add('hidden');
    document.getElementById('appView').classList.remove('hidden');
    document.getElementById('langPicker').classList.add('hidden');
    updateSidebarIdentity(user);
    Settings.init(user);
    Settings.syncUiFromUser();
    Profile.init(user);
    Profile.syncUiFromUser();
    await Chat.init(user);
  }

  document.addEventListener('webai:authenticated', (e) => showAppView(e.detail.user));
  document.addEventListener('webai:logout', () => { currentUser = null; showAuthView(); });
  document.addEventListener('webai:user-updated', (e) => {
    currentUser = e.detail.user;
    updateSidebarIdentity(currentUser);
    Chat.setUser(currentUser);
  });

  Auth.init();

  // Check for an existing session.
  try {
    const res = await Api.get('/api/auth/me');
    await showAppView(res.user);
  } catch {
    showAuthView();
  }

  function wireOverlays() {
    document.getElementById('userChipBtn').addEventListener('click', () => openOverlay('profileOverlay'));
    document.getElementById('openSettingsBtn').addEventListener('click', () => openOverlay('settingsOverlay'));

    document.querySelectorAll('[data-close-overlay]').forEach((btn) => {
      btn.addEventListener('click', () => closeOverlay(btn.dataset.closeOverlay));
    });
    document.querySelectorAll('.overlay-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeOverlay(backdrop.id);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.overlay-backdrop:not(.hidden)').forEach((o) => o.classList.add('hidden'));
      }
    });

    // Tabs (scoped to each overlay panel independently)
    document.querySelectorAll('.overlay-panel').forEach((panel) => {
      const tabBtns = panel.querySelectorAll('.tab-btn');
      tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          tabBtns.forEach((b) => b.classList.remove('active'));
          panel.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
          btn.classList.add('active');
          document.getElementById(btn.dataset.tab).classList.add('active');
          if (btn.dataset.tab === 'tab-memory') Settings.refreshMemoryIfEnabled();
        });
      });
    });
  }

  function openOverlay(id) {
    document.getElementById(id).classList.remove('hidden');
  }
  function closeOverlay(id) {
    document.getElementById(id).classList.add('hidden');
  }
})();
