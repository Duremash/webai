const Chat = (() => {
  let chats = [];
  let activeChatId = null;
  let currentUser = null;

  function setUser(user) { currentUser = user; }

  async function loadChats(query) {
    const res = await Api.get(`/api/chats${query ? `?q=${encodeURIComponent(query)}` : ''}`);
    chats = res.chats;
    renderChatList();
  }

  function renderChatList() {
    const list = document.getElementById('chatList');
    list.innerHTML = '';
    chats.forEach((chat) => {
      const item = document.createElement('div');
      item.className = 'chat-list-item' + (chat.id === activeChatId ? ' active' : '');
      item.dataset.chatId = chat.id;
      item.innerHTML = `
        <span class="title">${Render.escapeHtml(chat.title)}</span>
        <span class="item-actions">
          <button class="btn-icon" data-action="rename" title="Rename" style="width:26px;height:26px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          </button>
          <button class="btn-icon" data-action="delete" title="Delete" style="width:26px;height:26px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </span>`;
      item.querySelector('.title').addEventListener('click', () => openChat(chat.id));
      item.querySelector('[data-action="rename"]').addEventListener('click', (e) => { e.stopPropagation(); startRename(item, chat); });
      item.querySelector('[data-action="delete"]').addEventListener('click', (e) => { e.stopPropagation(); deleteChat(chat.id); });
      list.appendChild(item);
    });
  }

  function startRename(item, chat) {
    const titleEl = item.querySelector('.title');
    const input = document.createElement('input');
    input.className = 'rename-input';
    input.value = chat.title;
    titleEl.replaceWith(input);
    input.focus();
    input.select();
    const commit = async () => {
      const newTitle = input.value.trim() || chat.title;
      try {
        await Api.put(`/api/chats/${chat.id}/title`, { title: newTitle });
        chat.title = newTitle;
        if (chat.id === activeChatId) document.getElementById('chatTitleLabel').textContent = newTitle;
      } catch (err) {
        Toast.show(err.message, 'error');
      }
      renderChatList();
    };
    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
      if (e.key === 'Escape') { input.value = chat.title; input.blur(); }
    });
  }

  async function deleteChat(chatId) {
    if (!confirm(I18n.get('app.delete_confirm'))) return;
    try {
      await Api.del(`/api/chats/${chatId}`);
      chats = chats.filter((c) => c.id !== chatId);
      if (activeChatId === chatId) {
        activeChatId = null;
        showEmptyState();
      }
      renderChatList();
    } catch (err) {
      Toast.show(err.message, 'error');
    }
  }

  async function createChat() {
    const res = await Api.post('/api/chats', {});
    chats.unshift(res.chat);
    renderChatList();
    await openChat(res.chat.id);
    closeSidebarMobile();
  }

  function showEmptyState() {
    document.getElementById('chatTitleLabel').textContent = 'WebAi';
    renderEmptyState();
  }

  function renderEmptyState() {
    const inner = document.getElementById('messagesInner');
    inner.innerHTML = `
      <div class="empty-state" id="emptyState">
        <div class="pulse-mark"><span>W</span></div>
        <h2 data-i18n="app.empty_state_title"></h2>
        <p data-i18n="app.empty_state_desc"></p>
        <div class="suggestion-chips" id="suggestionChips">
          <button class="suggestion-chip" data-suggest data-i18n="app.suggestion_1"></button>
          <button class="suggestion-chip" data-suggest data-i18n="app.suggestion_2"></button>
          <button class="suggestion-chip" data-suggest data-i18n="app.suggestion_3"></button>
          <button class="suggestion-chip" data-suggest data-i18n="app.suggestion_4"></button>
        </div>
      </div>`;
    I18n.applyToDom();
    wireSuggestions();
  }

  function wireSuggestions() {
    document.querySelectorAll('[data-suggest]').forEach((chip) => {
      chip.addEventListener('click', async () => {
        if (!activeChatId) await createChat();
        document.getElementById('composerInput').value = chip.textContent;
        document.getElementById('composerForm').dispatchEvent(new Event('submit', { cancelable: true }));
      });
    });
  }

  async function openChat(chatId) {
    activeChatId = chatId;
    renderChatList();
    document.getElementById('sidebarBackdrop').classList.remove('show');
    document.getElementById('sidebar').classList.remove('open');
    try {
      const res = await Api.get(`/api/chats/${chatId}/messages`);
      document.getElementById('chatTitleLabel').textContent = res.chat.title;
      renderMessages(res.messages);
    } catch (err) {
      Toast.show(err.message, 'error');
    }
  }

  function closeSidebarMobile() {
    document.getElementById('sidebarBackdrop').classList.remove('show');
    document.getElementById('sidebar').classList.remove('open');
  }

  function avatarLetterFor(role) {
    return role === 'user' ? (currentUser?.username?.[0] || '?') : 'W';
  }

  function buildMessageRow(msg) {
    const row = document.createElement('div');
    row.className = `msg-row ${msg.role}`;
    row.dataset.messageId = msg.id;

    const avatar = document.createElement('div');
    if (msg.role === 'assistant') {
      avatar.className = 'msg-avatar ai';
      avatar.textContent = 'W';
    } else {
      avatar.className = 'msg-avatar user-av';
      Avatar.renderInto(avatar, currentUser?.avatarType, currentUser?.avatarData, currentUser?.username?.[0]);
    }

    const wrap = document.createElement('div');
    wrap.className = 'msg-bubble-wrap';

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.innerHTML = Render.renderMessage(msg.content);

    const actions = document.createElement('div');
    actions.className = 'msg-actions';
    if (msg.role === 'user') {
      actions.innerHTML = `
        <button data-action="edit">${I18n.get('app.edit')}</button>
        <button data-action="copy">${I18n.get('app.copy')}</button>
        <button data-action="delete">${I18n.get('app.delete')}</button>`;
    } else {
      actions.innerHTML = `
        <button data-action="copy">${I18n.get('app.copy')}</button>
        <button data-action="regenerate">${I18n.get('app.regenerate')}</button>`;
    }

    wrap.appendChild(bubble);
    wrap.appendChild(actions);
    row.appendChild(avatar);
    row.appendChild(wrap);

    wireMessageActions(row, msg, bubble, actions);
    return row;
  }

  function wireMessageActions(row, msg, bubble, actions) {
    actions.querySelectorAll('[data-action="copy"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigator.clipboard.writeText(msg.content);
        Toast.show(I18n.get('app.copied'), 'success');
      });
    });
    const deleteBtn = actions.querySelector('[data-action="delete"]');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        try {
          await Api.del(`/api/chats/${activeChatId}/messages/${msg.id}`);
          row.remove();
        } catch (err) {
          Toast.show(err.message, 'error');
        }
      });
    }
    const editBtn = actions.querySelector('[data-action="edit"]');
    if (editBtn) {
      editBtn.addEventListener('click', () => startEdit(row, msg, bubble));
    }
    const regenBtn = actions.querySelector('[data-action="regenerate"]');
    if (regenBtn) {
      regenBtn.addEventListener('click', () => regenerateLast());
    }
    Render.attachCodeBlockHandlers(bubble);
    Render.highlightAll(bubble);
  }

  function startEdit(row, msg, bubble) {
    const textarea = document.createElement('textarea');
    textarea.className = 'msg-edit-textarea';
    textarea.value = msg.content;
    bubble.replaceWith(textarea);
    textarea.focus();

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'msg-edit-actions';
    actionsWrap.innerHTML = `<button class="btn btn-ghost" data-edit-cancel>${I18n.get('app.cancel')}</button><button class="btn btn-primary" data-edit-save>${I18n.get('app.save')}</button>`;
    textarea.after(actionsWrap);

    actionsWrap.querySelector('[data-edit-cancel]').addEventListener('click', () => openChat(activeChatId));
    actionsWrap.querySelector('[data-edit-save]').addEventListener('click', async () => {
      const newContent = textarea.value.trim();
      if (!newContent) return;
      try {
        const res = await Api.put(`/api/chats/${activeChatId}/messages/${msg.id}`, { content: newContent });
        if (res.points) {
          document.dispatchEvent(new CustomEvent('webai:points-updated', { detail: { remaining: res.points.remaining } }));
        }
        await openChat(activeChatId);
      } catch (err) {
        if (err.code === 'insufficient_points') {
          document.dispatchEvent(new CustomEvent('webai:points-updated', { detail: { remaining: err.data.remaining } }));
        }
        Toast.show(err.message, 'error');
      }
    });
  }

  async function regenerateLast() {
    showTyping();
    try {
      const res = await Api.post(`/api/chats/${activeChatId}/regenerate`, {});
      if (res.points) {
        document.dispatchEvent(new CustomEvent('webai:points-updated', { detail: { remaining: res.points.remaining } }));
      }
      await openChat(activeChatId);
    } catch (err) {
      if (err.code === 'insufficient_points') {
        document.dispatchEvent(new CustomEvent('webai:points-updated', { detail: { remaining: err.data.remaining } }));
      }
      Toast.show(err.message, 'error');
    } finally {
      hideTyping();
    }
  }

  function renderMessages(messages) {
    const inner = document.getElementById('messagesInner');
    inner.innerHTML = '';
    if (!messages.length) {
      renderEmptyState();
      return;
    }
    messages.forEach((msg) => inner.appendChild(buildMessageRow(msg)));
    scrollToBottom();
  }

  function scrollToBottom() {
    const scroll = document.getElementById('messagesScroll');
    scroll.scrollTop = scroll.scrollHeight;
  }

  function showTyping() {
    const inner = document.getElementById('messagesInner');
    const row = document.createElement('div');
    row.className = 'msg-row assistant';
    row.id = 'typingRow';
    row.innerHTML = `
      <div class="msg-avatar ai">W</div>
      <div class="msg-bubble-wrap"><div class="msg-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div></div>`;
    inner.appendChild(row);
    scrollToBottom();
  }
  function hideTyping() {
    document.getElementById('typingRow')?.remove();
  }

  async function sendMessage(text) {
    if (!activeChatId) await createChat();
    const emptyState = document.getElementById('emptyState');
    if (emptyState) document.getElementById('messagesInner').innerHTML = '';

    const userRowPreview = buildMessageRow({ id: 'temp', role: 'user', content: text });
    document.getElementById('messagesInner').appendChild(userRowPreview);
    scrollToBottom();
    showTyping();

    try {
      const res = await Api.post(`/api/chats/${activeChatId}/messages`, { content: text });
      userRowPreview.dataset.messageId = res.userMessage.id;
      hideTyping();
      document.getElementById('messagesInner').appendChild(buildMessageRow(res.aiMessage));
      scrollToBottom();
      if (res.points) {
        document.dispatchEvent(new CustomEvent('webai:points-updated', { detail: { remaining: res.points.remaining } }));
      }

      const chatMeta = chats.find((c) => c.id === activeChatId);
      if (chatMeta) {
        const list = await Api.get('/api/chats');
        chats = list.chats;
        renderChatList();
        const updated = chats.find((c) => c.id === activeChatId);
        if (updated) document.getElementById('chatTitleLabel').textContent = updated.title;
      }
      if (res.personalityChanged && currentUser) {
        currentUser.aiPersonality = res.personalityChanged;
        document.dispatchEvent(new CustomEvent('webai:user-updated', { detail: { user: currentUser } }));
      }
    } catch (err) {
      hideTyping();
      if (err.code === 'insufficient_points') {
        userRowPreview.remove();
        document.dispatchEvent(new CustomEvent('webai:points-updated', { detail: { remaining: err.data.remaining } }));
      }
      Toast.show(err.message || I18n.get('errors.generic'), 'error');
    }
  }

  function wireComposer() {
    const textarea = document.getElementById('composerInput');
    const sendBtn = document.getElementById('sendBtn');
    const form = document.getElementById('composerForm');

    textarea.addEventListener('input', () => {
      textarea.style.height = 'auto';
      textarea.style.height = Math.min(textarea.scrollHeight, 220) + 'px';
      sendBtn.disabled = !textarea.value.trim();
    });
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        form.dispatchEvent(new Event('submit', { cancelable: true }));
      }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = textarea.value.trim();
      if (!text) return;
      textarea.value = '';
      textarea.style.height = 'auto';
      sendBtn.disabled = true;
      sendMessage(text);
    });
  }

  function wireSidebar() {
    document.getElementById('newChatBtn').addEventListener('click', createChat);
    let searchTimeout;
    document.getElementById('chatSearchInput').addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => loadChats(e.target.value.trim()), 250);
    });
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebarBackdrop').classList.add('show');
    });
    document.getElementById('sidebarBackdrop').addEventListener('click', closeSidebarMobile);
  }

  async function init(user) {
    setUser(user);
    wireComposer();
    wireSidebar();
    wireSuggestions();
    await loadChats();
    if (chats.length) {
      await openChat(chats[0].id);
    } else {
      renderEmptyState();
    }
  }

  return { init, setUser, createChat, loadChats };
})();
