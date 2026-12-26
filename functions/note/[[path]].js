const MAX_TEXT_BYTES = 512 * 1024; // 512 KB per note
const MAX_SLUG_LEN = 120;
const KV_PREFIX = 'note:';
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function randomSlug(len = 4) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeSlug(rawParam) {
  let parts = [];
  if (Array.isArray(rawParam)) {
    parts = rawParam;
  } else if (typeof rawParam === 'string' && rawParam) {
    parts = rawParam.split('/');
  }
  const decoded = parts
    .map((p) => {
      try {
        return decodeURIComponent(p).trim();
      } catch (_) {
        return String(p).trim();
      }
    })
    .filter(Boolean)
    .join('/');
  return decoded.slice(0, MAX_SLUG_LEN);
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function wantsPlainText(request, url) {
  if (url.searchParams.get('raw') === '1' || url.searchParams.has('raw')) return true;
  const accept = (request.headers.get('Accept') || '').toLowerCase();
  if (accept.includes('text/plain') && !accept.includes('text/html')) return true;
  const ua = (request.headers.get('User-Agent') || '').toLowerCase();
  if (/^(curl|wget|httpie|libcurl|python-requests|powershell)/.test(ua)) return true;
  return false;
}

async function readIncomingText(request) {
  const ct = (request.headers.get('Content-Type') || '').toLowerCase();
  if (ct.includes('application/json')) {
    const body = await request.json().catch(() => ({}));
    return typeof body.text === 'string' ? body.text : typeof body.t === 'string' ? body.t : '';
  }
  if (ct.includes('application/x-www-form-urlencoded')) {
    const raw = await request.text();
    const params = new URLSearchParams(raw);
    if (params.has('text')) return params.get('text') || '';
    if (params.has('t')) return params.get('t') || '';
    return raw;
  }
  if (ct.includes('multipart/form-data')) {
    const form = await request.formData();
    const val = form.get('text') ?? form.get('t') ?? '';
    return typeof val === 'string' ? val : '';
  }
  return await request.text();
}

function renderHtml(slug, text, updatedAt, origin) {
  const fullUrl = `${origin}/note/${slug}`;
  const rawUrl = `/note/${slug}?raw=1`;
  const initialJson = JSON.stringify({ slug, text, updatedAt: updatedAt || 0, fullUrl, rawUrl })
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="theme-color" content="#ebeef2" id="themeMeta" />
  <title>${escapeHtml(slug)} — pyxcn note</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect x='6' y='6' width='52' height='52' rx='12' fill='%2316a34a'/%3E%3Cpath d='M20 24h24M20 33h24M20 42h14' stroke='white' stroke-width='5' stroke-linecap='round'/%3E%3C/svg%3E" />
  <script>
    (function () {
      try {
        var s = localStorage.getItem('pyxcn_theme');
        var d = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        var t = (s === 'dark' || s === 'light') ? s : (d ? 'dark' : 'light');
        document.documentElement.dataset.theme = t;
        var m = document.getElementById('themeMeta');
        if (m) m.setAttribute('content', t === 'dark' ? '#17171a' : '#ebeef2');
      } catch (e) {
        document.documentElement.dataset.theme = 'light';
      }
    })();
  </script>
  <style>
    :root {
      --bg: #ebeef2;
      --paper: #ffffff;
      --border: #dfe4ec;
      --text: #1d2129;
      --muted: #6e7787;
      --accent: #16a34a;
      --bar-bg: rgba(255, 255, 255, 0.92);
      --btn-bg: #f3f5f8;
      --btn-hover: #e5e9f0;
      color-scheme: light;
    }
    [data-theme="dark"] {
      --bg: #14161a;
      --paper: #1e2128;
      --border: rgba(255, 255, 255, 0.09);
      --text: #e8edf4;
      --muted: #8b95a5;
      --accent: #7ed321;
      --bar-bg: rgba(26, 29, 36, 0.92);
      --btn-bg: #2a2f3a;
      --btn-hover: #363d4b;
      color-scheme: dark;
    }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      height: 100%;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .shell {
      display: flex;
      flex-direction: column;
      height: 100vh;
      height: 100dvh;
      padding: 14px 14px 0;
    }
    .paper-wrap {
      flex: 1;
      min-height: 0;
      max-width: 1120px;
      width: 100%;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      background: var(--paper);
      border: 1px solid var(--border);
      border-radius: 10px 10px 0 0;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);
      overflow: hidden;
    }
    #editor {
      flex: 1;
      width: 100%;
      height: 100%;
      padding: 22px 26px;
      border: none;
      outline: none;
      resize: none;
      background: transparent;
      color: var(--text);
      font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, "PingFang SC", "Microsoft YaHei", monospace;
      font-size: 15px;
      line-height: 1.72;
      tab-size: 2;
    }
    #editor::placeholder { color: var(--muted); opacity: 0.7; }
    #preview {
      flex: 1;
      width: 100%;
      overflow-y: auto;
      padding: 24px 28px;
      color: var(--text);
      font-size: 15px;
      line-height: 1.75;
      word-break: break-word;
    }
    #preview[hidden], #editor[hidden] { display: none; }
    #preview h1, #preview h2, #preview h3, #preview h4 { margin: 18px 0 8px; line-height: 1.35; font-weight: 700; }
    #preview h1 { font-size: 22px; padding-bottom: 6px; border-bottom: 1px solid var(--border); }
    #preview h2 { font-size: 18px; padding-left: 9px; border-left: 3px solid var(--accent); }
    #preview h3 { font-size: 16px; }
    #preview p { margin: 8px 0; }
    #preview blockquote { margin: 10px 0; padding: 8px 14px; border-left: 3px solid var(--accent); background: var(--btn-bg); border-radius: 0 6px 6px 0; color: var(--muted); }
    #preview ul, #preview ol { margin: 8px 0 8px 22px; }
    #preview li { margin: 3px 0; }
    #preview code { font-family: ui-monospace, Consolas, Menlo, monospace; font-size: 13px; background: var(--btn-bg); padding: 1px 5px; border-radius: 4px; }
    #preview pre { margin: 12px 0; padding: 12px 14px; border-radius: 8px; background: #1d2129; color: #f2f3f5; overflow-x: auto; font-size: 13px; line-height: 1.6; }
    #preview pre code { background: none; padding: 0; color: inherit; }
    #preview hr { border: none; border-top: 1px solid var(--border); margin: 16px 0; }
    #preview a { color: var(--accent); text-decoration: underline; }
    #preview table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13.5px; }
    #preview th, #preview td { border: 1px solid var(--border); padding: 7px 10px; text-align: left; }
    #preview th { background: var(--btn-bg); font-weight: 700; }
    .md-table-wrap { overflow-x: auto; }
    .btn.active { background: var(--accent); border-color: var(--accent); color: #fff; }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      max-width: 1120px;
      width: 100%;
      margin: 0 auto 12px;
      padding: 8px 12px;
      background: var(--bar-bg);
      border: 1px solid var(--border);
      border-top: none;
      border-radius: 0 0 10px 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .bar-left, .bar-right {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }
    .url-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--btn-bg);
      color: var(--text);
      font-family: ui-monospace, Consolas, monospace;
      font-size: 12px;
      cursor: pointer;
      max-width: 320px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .url-pill:hover { background: var(--btn-hover); }
    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--accent);
      flex-shrink: 0;
    }
    .status-dot.saving { background: #f59e0b; }
    .status-dot.err { background: #ef4444; }
    .btn {
      display: inline-flex;
      align-items: center;
      height: 27px;
      padding: 0 10px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--btn-bg);
      color: var(--text);
      font-size: 12px;
      font-weight: 500;
      text-decoration: none;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn:hover { background: var(--btn-hover); }
    .btn.danger:hover { color: #ef4444; border-color: rgba(239, 68, 68, 0.35); }
    .toast {
      position: fixed;
      left: 50%;
      bottom: 62px;
      transform: translate(-50%, 8px);
      padding: 7px 14px;
      border-radius: 999px;
      background: #1d2129;
      color: #fff;
      font-size: 12.5px;
      font-weight: 600;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.18s ease, transform 0.18s ease;
    }
    .toast.show { opacity: 1; transform: translate(-50%, 0); }
    @media (max-width: 640px) {
      .shell { padding: 0; }
      .paper-wrap { border-radius: 0; border-left: none; border-right: none; }
      .bar {
        border-radius: 0;
        margin-bottom: 0;
        border-left: none;
        border-right: none;
        padding: 8px 10px max(10px, env(safe-area-inset-bottom));
        gap: 6px;
      }
      #editor { padding: 14px 14px 20px; font-size: 16px; }
      .url-pill { height: 34px; max-width: 170px; font-size: 12px; }
      .btn { height: 34px; padding: 0 11px; font-size: 12.5px; }
      .toast { bottom: max(76px, calc(64px + env(safe-area-inset-bottom))); }
    }
  </style>
</head>
<body>
  <div class="shell">
    <div class="paper-wrap">
      <textarea id="editor" spellcheck="false" autofocus placeholder="在这里输入或粘贴内容，自动云端保存（同网址手机/电脑实时同步，支持 Markdown 预览与导出）...">${escapeHtml(text)}</textarea>
      <article id="preview" hidden></article>
    </div>
    <footer class="bar">
      <div class="bar-left">
        <button type="button" class="url-pill" id="copyUrlBtn" title="点击复制本页网址">/note/${escapeHtml(slug)}</button>
        <span style="display:inline-flex;align-items:center;gap:5px">
          <i class="status-dot" id="statusDot"></i>
          <span id="statusText">已保存</span>
        </span>
        <span id="charCount">0 字 · 1 行</span>
      </div>
      <div class="bar-right">
        <button type="button" class="btn" id="previewBtn" title="预览 / 编辑 (Ctrl+P)">预览</button>
        <button type="button" class="btn" id="exportMdBtn">导出 .md</button>
        <button type="button" class="btn" id="exportTxtBtn">导出 .txt</button>
        <button type="button" class="btn" id="copyTextBtn">复制全文</button>
        <a class="btn" href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener">纯文本</a>
        <a class="btn" href="/note/">新随机页</a>
        <button type="button" class="btn danger" id="clearBtn">清空</button>
        <button type="button" class="btn" id="themeBtn">主题</button>
        <a class="btn" href="/">首页</a>
      </div>
    </footer>
  </div>
  <div class="toast" id="toast"></div>
  <script>
    (function () {
      const INIT = ${initialJson};
      const editor = document.getElementById('editor');
      const statusDot = document.getElementById('statusDot');
      const statusText = document.getElementById('statusText');
      const charCount = document.getElementById('charCount');
      const toastEl = document.getElementById('toast');
      let saveTimer = null;
      let saving = false;
      let dirty = false;
      let lastSavedText = INIT.text || '';
      let lastUpdatedAt = INIT.updatedAt || 0;
      let toastTimer = null;

      function toast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
      }
      function updateCount() {
        const val = editor.value || '';
        const lines = val ? val.split(/\\r?\\n/).length : 1;
        charCount.textContent = val.length + ' 字 · ' + lines + ' 行';
      }

      function escMd(s) {
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      }
      function inlineMd(s) {
        let h = escMd(s);
        h = h.replace(/\`([^\`]+)\`/g, '<code>$1</code>');
        h = h.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');
        h = h.replace(/\\*([^*]+)\\*/g, '<em>$1</em>');
        h = h.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
        return h;
      }
      function renderMd(src) {
        const lines = String(src || '').replace(/\\r\\n/g, '\\n').split('\\n');
        const out = [];
        let i = 0;
        while (i < lines.length) {
          const line = lines[i];
          if (/^\`\`\`/.test(line.trim())) {
            const buf = [];
            i += 1;
            while (i < lines.length && !/^\`\`\`/.test(lines[i].trim())) { buf.push(lines[i]); i += 1; }
            i += 1;
            out.push('<pre><code>' + escMd(buf.join('\\n')) + '</code></pre>');
            continue;
          }
          if (!line.trim()) { i += 1; continue; }
          if (/^---+$/.test(line.trim())) { out.push('<hr />'); i += 1; continue; }
          const hm = line.match(/^(#{1,4})\\s+(.+)$/);
          if (hm) { const lvl = hm[1].length; out.push('<h' + lvl + '>' + inlineMd(hm[2]) + '</h' + lvl + '>'); i += 1; continue; }
          if (/^>\\s?/.test(line)) {
            const qb = [];
            while (i < lines.length && /^>\\s?/.test(lines[i])) { qb.push(inlineMd(lines[i].replace(/^>\\s?/, ''))); i += 1; }
            out.push('<blockquote>' + qb.join('<br>') + '</blockquote>');
            continue;
          }
          if (line.includes('|') && i + 1 < lines.length && /^\\s*\\|?[\\s:-]+\\|[\\s|:-]+\\s*$/.test(lines[i + 1])) {
            const splitRow = (r) => r.trim().replace(/^\\||\\|$/g, '').split('|').map((c) => c.trim());
            const th = splitRow(line).map((c) => '<th>' + inlineMd(c) + '</th>').join('');
            i += 2;
            const rows = [];
            while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
              rows.push('<tr>' + splitRow(lines[i]).map((c) => '<td>' + inlineMd(c) + '</td>').join('') + '</tr>');
              i += 1;
            }
            out.push('<div class="md-table-wrap"><table><thead><tr>' + th + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>');
            continue;
          }
          if (/^[-*]\\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^[-*]\\s+/.test(lines[i])) { items.push('<li>' + inlineMd(lines[i].replace(/^[-*]\\s+/, '')) + '</li>'); i += 1; }
            out.push('<ul>' + items.join('') + '</ul>');
            continue;
          }
          if (/^\\d+\\.\\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\\d+\\.\\s+/.test(lines[i])) { items.push('<li>' + inlineMd(lines[i].replace(/^\\d+\\.\\s+/, '')) + '</li>'); i += 1; }
            out.push('<ol>' + items.join('') + '</ol>');
            continue;
          }
          const pb = [];
          while (i < lines.length && lines[i].trim() && !/^(#{1,4}\\s|>|[-*]\\s|\\d+\\.\\s|\`\`\`|---+$)/.test(lines[i])) {
            pb.push(inlineMd(lines[i]));
            i += 1;
          }
          out.push('<p>' + pb.join('<br>') + '</p>');
        }
        return out.join('\\n') || '<p style="color:var(--muted)">（暂无内容）</p>';
      }

      const previewEl = document.getElementById('preview');
      const previewBtn = document.getElementById('previewBtn');
      let previewOn = false;
      function setPreview(on) {
        previewOn = !!on;
        if (previewOn) {
          previewEl.innerHTML = renderMd(editor.value);
          editor.setAttribute('hidden', '');
          previewEl.removeAttribute('hidden');
          previewBtn.textContent = '编辑';
          previewBtn.classList.add('active');
        } else {
          previewEl.setAttribute('hidden', '');
          editor.removeAttribute('hidden');
          previewBtn.textContent = '预览';
          previewBtn.classList.remove('active');
          editor.focus();
        }
      }
      previewBtn.addEventListener('click', () => setPreview(!previewOn));
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
          e.preventDefault();
          setPreview(!previewOn);
        }
      });

      function downloadFile(ext, mime) {
        const safeName = (INIT.slug || 'note').replace(/[^a-zA-Z0-9_\\-\\u4e00-\\u9fa5]+/g, '_') + '.' + ext;
        const blob = new Blob([editor.value || ''], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = safeName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast('已导出 ' + safeName);
      }
      document.getElementById('exportMdBtn').addEventListener('click', () => downloadFile('md', 'text/markdown;charset=utf-8'));
      document.getElementById('exportTxtBtn').addEventListener('click', () => downloadFile('txt', 'text/plain;charset=utf-8'));
      function setStatus(state, label) {
        statusDot.className = 'status-dot' + (state ? ' ' + state : '');
        statusText.textContent = label;
      }
      async function saveNow(force) {
        const val = editor.value;
        if (!force && val === lastSavedText) {
          dirty = false;
          setStatus('', '已保存');
          return;
        }
        if (saving) return;
        saving = true;
        setStatus('saving', '保存中...');
        try {
          const res = await fetch(location.pathname, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: val }),
          });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const data = await res.json();
          lastSavedText = val;
          lastUpdatedAt = data.updatedAt || Date.now();
          dirty = editor.value !== lastSavedText;
          setStatus(dirty ? 'saving' : '', dirty ? '待保存' : '已保存');
        } catch (err) {
          setStatus('err', '保存失败');
        } finally {
          saving = false;
          if (dirty && editor.value !== lastSavedText) {
            clearTimeout(saveTimer);
            saveTimer = setTimeout(() => saveNow(false), 600);
          }
        }
      }
      function scheduleSave() {
        dirty = true;
        setStatus('saving', '待保存...');
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => saveNow(false), 500);
      }

      editor.addEventListener('input', () => {
        updateCount();
        scheduleSave();
      });
      editor.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          clearTimeout(saveTimer);
          saveNow(true);
          toast('已手动保存');
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          const start = editor.selectionStart;
          const end = editor.selectionEnd;
          editor.value = editor.value.slice(0, start) + '  ' + editor.value.slice(end);
          editor.selectionStart = editor.selectionEnd = start + 2;
          updateCount();
          scheduleSave();
        }
      });

      function beaconSave() {
        if (editor.value !== lastSavedText && navigator.sendBeacon) {
          const blob = new Blob([JSON.stringify({ text: editor.value })], { type: 'application/json' });
          navigator.sendBeacon(location.pathname, blob);
        }
      }
      window.addEventListener('pagehide', beaconSave);
      window.addEventListener('beforeunload', beaconSave);

      // Idle sync poll every 5s so phone/PC stay in sync without clobbering active typing
      setInterval(async () => {
        if (dirty || saving || document.hidden) return;
        try {
          const res = await fetch(location.pathname + '?json=1', { cache: 'no-store' });
          if (!res.ok) return;
          const data = await res.json();
          if (data && (data.updatedAt || 0) > lastUpdatedAt && typeof data.text === 'string' && !dirty && !saving) {
            if (data.text !== editor.value) {
              const s = editor.selectionStart;
              const e = editor.selectionEnd;
              editor.value = data.text;
              lastSavedText = data.text;
              lastUpdatedAt = data.updatedAt || 0;
              try { editor.setSelectionRange(Math.min(s, data.text.length), Math.min(e, data.text.length)); } catch (_) {}
              updateCount();
              setStatus('', '已同步');
            } else {
              lastUpdatedAt = data.updatedAt || lastUpdatedAt;
            }
          }
        } catch (_) {}
      }, 5000);

      async function copyStr(str, okMsg) {
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(str);
          } else {
            const ta = document.createElement('textarea');
            ta.value = str;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          }
          toast(okMsg);
        } catch (_) {
          toast('复制失败');
        }
      }

      document.getElementById('copyUrlBtn').addEventListener('click', () => copyStr(INIT.fullUrl, '已复制网址：' + INIT.fullUrl));
      document.getElementById('copyTextBtn').addEventListener('click', () => copyStr(editor.value, '已复制全文'));
      document.getElementById('clearBtn').addEventListener('click', () => {
        if (!editor.value) return;
        if (!confirm('确定清空当前笔记内容吗？')) return;
        editor.value = '';
        updateCount();
        clearTimeout(saveTimer);
        saveNow(true);
        toast('已清空');
      });
      document.getElementById('themeBtn').addEventListener('click', () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        const m = document.getElementById('themeMeta');
        if (m) m.setAttribute('content', next === 'dark' ? '#17171a' : '#ebeef2');
        try { localStorage.setItem('pyxcn_theme', next); } catch (_) {}
      });

      updateCount();
    })();
  </script>
</body>
</html>`;
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const url = new URL(request.url);
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Allow': 'GET, POST, PUT, OPTIONS',
        'Access-Control-Allow-Origin': url.origin,
        'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }

  const slug = normalizeSlug(params && params.path);
  if (!slug) {
    return Response.redirect(new URL(`/note/${randomSlug(4)}`, url.origin).toString(), 302);
  }

  if (!env || !env.NOTE_KV) {
    return new Response('NOTE_KV binding missing', { status: 500 });
  }

  const key = KV_PREFIX + slug;

  if (method === 'GET' || method === 'HEAD') {
    const res = await env.NOTE_KV.getWithMetadata(key, 'text');
    const text = res && typeof res.value === 'string' ? res.value : '';
    const updatedAt = res && res.metadata && Number(res.metadata.updatedAt) ? Number(res.metadata.updatedAt) : 0;

    if (url.searchParams.get('json') === '1') {
      return jsonResponse({ ok: true, slug, text, updatedAt });
    }
    if (wantsPlainText(request, url)) {
      return new Response(method === 'HEAD' ? null : text, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    const html = renderHtml(slug, text, updatedAt, url.origin);
    return new Response(method === 'HEAD' ? null : html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (method === 'POST' || method === 'PUT') {
    const text = await readIncomingText(request);
    const bytes = new TextEncoder().encode(text).byteLength;
    if (bytes > MAX_TEXT_BYTES) {
      return jsonResponse({ ok: false, error: '内容超过 512 KB 上限', bytes }, 413);
    }
    const updatedAt = Date.now();
    if (text.length === 0) {
      await env.NOTE_KV.delete(key);
      return jsonResponse({ ok: true, slug, bytes: 0, updatedAt, deleted: true });
    }
    await env.NOTE_KV.put(key, text, { metadata: { updatedAt } });
    return jsonResponse({ ok: true, slug, bytes, updatedAt });
  }

  return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, POST, PUT, OPTIONS' } });
}
