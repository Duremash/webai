const Profile = (() => {
  let user = null;
  let photoDataUrl = null;

  function syncUiFromUser() {
    document.getElementById('profileUsername').value = user.username || '';
    document.querySelectorAll('.avatar-tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelector('.avatar-tab-btn[data-avatar-tab="pixel"]').classList.add('active');
    document.getElementById('avatarPixelPanel').classList.remove('hidden');
    document.getElementById('avatarPhotoPanel').classList.add('hidden');
    if (user.avatarType === 'pixel' && user.avatarData) {
      Avatar.loadFromDataURL(user.avatarData);
    }
  }

  function wireAvatarTabs() {
    document.querySelectorAll('.avatar-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.avatar-tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const isPixel = btn.dataset.avatarTab === 'pixel';
        document.getElementById('avatarPixelPanel').classList.toggle('hidden', !isPixel);
        document.getElementById('avatarPhotoPanel').classList.toggle('hidden', isPixel);
      });
    });
  }

  function wirePhotoUpload() {
    const input = document.getElementById('photoFileInput');
    const zone = document.getElementById('photoUploadZone');
    const previewWrap = document.getElementById('photoPreviewWrap');
    const previewImg = document.getElementById('photoPreviewImg');
    const saveBtn = document.getElementById('savePhotoAvatarBtn');

    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 1_500_000) {
        Toast.show('Файл слишком большой (максимум ~1.5MB).', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        photoDataUrl = reader.result;
        previewImg.src = photoDataUrl;
        previewWrap.classList.remove('hidden');
        saveBtn.disabled = false;
      };
      reader.readAsDataURL(file);
    });

    saveBtn.addEventListener('click', async () => {
      if (!photoDataUrl) return;
      try {
        await Api.put('/api/user/avatar', { type: 'photo', data: photoDataUrl });
        user.avatarType = 'photo';
        user.avatarData = photoDataUrl;
        document.dispatchEvent(new CustomEvent('webai:user-updated', { detail: { user } }));
        Toast.show(I18n.get('profile.save_avatar') + ' ✓', 'success');
      } catch (err) {
        Toast.show(err.message, 'error');
      }
    });
  }

  function wirePixelSave() {
    document.getElementById('savePixelAvatarBtn').addEventListener('click', async () => {
      const dataUrl = Avatar.toDataURL();
      try {
        await Api.put('/api/user/avatar', { type: 'pixel', data: dataUrl });
        user.avatarType = 'pixel';
        user.avatarData = dataUrl;
        document.dispatchEvent(new CustomEvent('webai:user-updated', { detail: { user } }));
        Toast.show(I18n.get('profile.save_avatar') + ' ✓', 'success');
      } catch (err) {
        Toast.show(err.message, 'error');
      }
    });
  }

  function wireAccountForms() {
    document.getElementById('saveUsernameBtn').addEventListener('click', async () => {
      const username = document.getElementById('profileUsername').value.trim();
      try {
        await Api.put('/api/user/profile/username', { username });
        user.username = username;
        document.dispatchEvent(new CustomEvent('webai:user-updated', { detail: { user } }));
        Toast.show('✓', 'success');
      } catch (err) {
        Toast.show(err.message, 'error');
      }
    });

    document.getElementById('changeEmailBtn').addEventListener('click', async () => {
      const errEl = document.getElementById('emailChangeError');
      errEl.textContent = '';
      const newEmail = document.getElementById('newEmailInput').value.trim();
      const password = document.getElementById('emailChangePassword').value;
      try {
        await Api.put('/api/user/profile/email', { newEmail, password });
        Toast.show('✓', 'success');
        document.getElementById('newEmailInput').value = '';
        document.getElementById('emailChangePassword').value = '';
      } catch (err) {
        errEl.textContent = err.message;
      }
    });

    document.getElementById('changePasswordBtn').addEventListener('click', async () => {
      const errEl = document.getElementById('passwordChangeError');
      errEl.textContent = '';
      const currentPassword = document.getElementById('currentPasswordInput').value;
      const newPassword = document.getElementById('newPasswordInput').value;
      try {
        await Api.put('/api/user/profile/password', { currentPassword, newPassword });
        Toast.show('✓', 'success');
        document.getElementById('currentPasswordInput').value = '';
        document.getElementById('newPasswordInput').value = '';
      } catch (err) {
        errEl.textContent = err.message;
      }
    });

    document.getElementById('logoutBtn').addEventListener('click', async () => {
      await Api.post('/api/auth/logout', {});
      document.dispatchEvent(new CustomEvent('webai:logout'));
    });
  }

  function init(currentUser) {
    user = currentUser;
    wireAvatarTabs();
    wirePhotoUpload();
    wirePixelSave();
    wireAccountForms();
    document.addEventListener('webai:user-updated', (e) => { user = e.detail.user; });
  }

  return { init, syncUiFromUser };
})();
