// Renders WebAi/user message text into safe HTML.
// Strategy: HTML-escape the raw text FIRST, then apply markdown-like
// transformations on top of the already-escaped string. Because angle
// brackets are neutralized before any transformation runs, no user- or
// AI-generated text can introduce real HTML/script tags — only the
// specific safe elements we construct ourselves (code blocks, <strong>, <br>).
const Render = (() => {
  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function unescapeHtml(str) {
    return str
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  let codeBlockCounter = 0;

  function renderMessage(rawText) {
    const escaped = escapeHtml(rawText);
    const codeBlocks = [];

    // Extract fenced code blocks first so the rest of the markdown pass
    // doesn't touch their contents.
    let withoutCode = escaped.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push({ lang: (lang || 'plaintext').toLowerCase(), code: unescapeHtml(code) });
      return `@@CODEBLOCK${idx}@@`;
    });

    // Bold
    withoutCode = withoutCode.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // Inline code
    withoutCode = withoutCode.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
    // Paragraphs
    const paragraphs = withoutCode.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');

    const html = paragraphs.replace(/@@CODEBLOCK(\d+)@@/g, (m, idx) => buildCodeBlockHtml(codeBlocks[Number(idx)]));
    return html;
  }

  function buildCodeBlockHtml({ lang, code }) {
    codeBlockCounter += 1;
    const id = `code-block-${codeBlockCounter}`;
    const escapedCode = escapeHtml(code);
    return `<div class="code-block" data-lang="${escapeHtml(lang)}">
      <div class="code-block-header">
        <span>${escapeHtml(lang)}</span>
        <span class="actions">
          <button type="button" data-action="copy-code" data-target="${id}">${copyIcon()} <span data-i18n="app.copy">Копировать</span></button>
          <button type="button" data-action="download-code" data-target="${id}" data-lang="${escapeHtml(lang)}">${downloadIcon()} <span data-i18n="app.download">Скачать</span></button>
        </span>
      </div>
      <pre><code id="${id}" class="language-${escapeHtml(lang)}">${escapedCode}</code></pre>
    </div>`;
  }

  function copyIcon() {
    return '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
  }
  function downloadIcon() {
    return '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>';
  }

  const EXT_MAP = {
    javascript: 'js', typescript: 'ts', python: 'py', java: 'java', cpp: 'cpp',
    csharp: 'cs', php: 'php', sql: 'sql', html: 'html', css: 'css', bash: 'sh', json: 'json', plaintext: 'txt',
  };

  function highlightAll(container) {
    if (!window.hljs) return;
    container.querySelectorAll('pre code').forEach((block) => {
      try { window.hljs.highlightElement(block); } catch { /* unsupported lang, skip */ }
    });
  }

  function attachCodeBlockHandlers(container) {
    container.querySelectorAll('[data-action="copy-code"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.target);
        if (!target) return;
        navigator.clipboard.writeText(target.textContent).then(() => {
          Toast.show(I18n.get('app.copied'), 'success');
        });
      });
    });
    container.querySelectorAll('[data-action="download-code"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.target);
        if (!target) return;
        const ext = EXT_MAP[btn.dataset.lang] || 'txt';
        const blob = new Blob([target.textContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `webai-snippet.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      });
    });
  }

  return { renderMessage, escapeHtml, highlightAll, attachCodeBlockHandlers };
})();
