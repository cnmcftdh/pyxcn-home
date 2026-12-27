(() => {
  'use strict';

  const DATA = window.PYXCN_DATA;
  if (!DATA) return;

  function isEntryEnabled(id) {
    if (!id) return true;
    return !DATA.entries || DATA.entries[id] !== false;
  }

  const POSTS = (DATA.posts || []).filter((p) => isEntryEnabled(p.id));
  const SLIDES = (DATA.slides || []).filter((s) => isEntryEnabled(s.entryId || s.postId));
  const SIDEBAR_CARDS = (DATA.sidebarCards || []).filter((c) => isEntryEnabled(c.entryId));
  const UPDATES = (DATA.updates || []).filter((u) => isEntryEnabled(u.entryId || u.postId));

  const THEME_KEY = 'pyxcn_theme';
  const LIKED_KEY = 'pyxcn_liked_posts';
  const PAGE_STEP = 6;

  function getLikedSet() {
    try {
      const raw = JSON.parse(localStorage.getItem(LIKED_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveLikedSet(set) {
    try {
      localStorage.setItem(LIKED_KEY, JSON.stringify([...set]));
    } catch (_) {}
  }

  async function loadRealStats() {
    try {
      const res = await fetch('/api/stats', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.ok || !data.stats) return;
      let totalViews = 0;
      let totalLikes = 0;
      POSTS.forEach((p) => {
        const s = data.stats[p.id];
        if (s && typeof s === 'object') {
          p.views = Number.isFinite(s.views) && s.views >= 0 ? Math.floor(s.views) : 0;
          p.likes = Number.isFinite(s.likes) && s.likes >= 0 ? Math.floor(s.likes) : 0;
        } else {
          p.views = 0;
          p.likes = 0;
        }
        totalViews += p.views;
        totalLikes += p.likes;
      });
      const totalEl = $('siteTotalStats');
      if (totalEl) totalEl.textContent = `全站累计：${totalViews} 次阅读 · ${totalLikes} 次点赞`;
      renderFeed();
      renderSidebar();
    } catch (_) {}
  }

  function sendStatBeacon(payload) {
    const body = JSON.stringify(payload);
    try {
      if (navigator.sendBeacon) {
        const ok = navigator.sendBeacon('/api/stats', new Blob([body], { type: 'text/plain' }));
        if (ok) return;
      }
    } catch (_) {}
    try {
      fetch('/api/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }

  function trackView(id) {
    const post = POSTS.find((p) => p.id === id);
    if (!post) return;
    post.views = (post.views || 0) + 1;
    try {
      sessionStorage.setItem(`pyxcn_v_${id}`, String(Date.now()));
    } catch (_) {}
    sendStatBeacon({ id, action: 'view' });
  }

  async function toggleLike(id) {
    const post = POSTS.find((p) => p.id === id);
    if (!post) return;
    const likedSet = getLikedSet();
    const willLike = !likedSet.has(id);
    if (willLike) {
      likedSet.add(id);
      post.likes = (post.likes || 0) + 1;
    } else {
      likedSet.delete(id);
      post.likes = Math.max(0, (post.likes || 0) - 1);
    }
    saveLikedSet(likedSet);
    renderFeed();
    try {
      const res = await fetch('/api/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: willLike ? 'like' : 'unlike' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && Number.isFinite(data.likes)) {
          post.likes = Math.max(0, Math.floor(data.likes));
          renderFeed();
        }
      }
    } catch (_) {}
  }

  const state = {
    category: 'all',
    sort: 'default',
    query: '',
    visibleCount: PAGE_STEP,
    slideIndex: 0,
  };

  let slideTimer = null;
  let toastTimer = null;

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('visible'), 2200);
  }

  function getCategory(id) {
    return DATA.categories.find((c) => c.id === id) || DATA.categories[0];
  }

  /* ============ Mini Multi-Color Nav Icons (ghxi.com signature) ============ */
  function navIconSvg(icon) {
    switch (icon) {
      case 'plus':
        return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#7ED321"/><path d="M12 7v10M7 12h10" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>`;
      case 'book':
        return `<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3" fill="#F53F3F"/><path d="M8 8h8M8 12h6" stroke="#fff" stroke-width="2" stroke-linecap="round"/><rect x="4" y="16" width="16" height="5" rx="1" fill="#FF7D00" opacity="0.5"/></svg>`;
      case 'globe':
        return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#165DFF"/><ellipse cx="12" cy="12" rx="4.5" ry="9.5" fill="none" stroke="#fff" stroke-width="1.6"/><line x1="2.5" y1="12" x2="21.5" y2="12" stroke="#fff" stroke-width="1.6"/></svg>`;
      case 'layers':
        return `<svg viewBox="0 0 24 24"><polygon points="12 3 22 8.5 12 14 2 8.5" fill="#165DFF"/><polyline points="2 13 12 18.5 22 13" fill="none" stroke="#4080FF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="2 17.5 12 22 22 17.5" fill="none" stroke="#94BFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      case 'code':
        return `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3" fill="#722ED1"/><polyline points="9 9 6 12 9 15" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="15 9 18 12 15 15" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><line x1="13" y1="8" x2="11" y2="16" stroke="#D3ADF7" stroke-width="1.8" stroke-linecap="round"/></svg>`;
      default:
        return `<svg viewBox="0 0 24 24"><circle cx="12" cy="10" r="7" fill="#0FC6C2"/><rect x="9" y="17" width="6" height="4" rx="1.5" fill="#86909C"/><path d="M12 6v5" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
    }
  }

  /* ============ Watermarked Clean Light Thumbnail Generator (230x144) ============ */
  function thumbIconPath(icon, color) {
    switch (icon) {
      case 'book':
        return `<rect x="-24" y="-26" width="48" height="52" rx="8" fill="${color}"/>
                <rect x="-15" y="-15" width="30" height="5" rx="2.5" fill="#fff"/>
                <rect x="-15" y="-5" width="22" height="5" rx="2.5" fill="rgba(255,255,255,0.75)"/>
                <circle cx="11" cy="11" r="6" fill="#FFD666"/>`;
      case 'layers':
        return `<polygon points="0,-24 26,-10 0,4 -26,-10" fill="${color}"/>
                <polyline points="-26,2 0,16 26,2" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/>
                <polyline points="-26,14 0,27 26,14" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.4"/>`;
      case 'clock':
        return `<circle cx="0" cy="0" r="24" fill="${color}"/>
                <circle cx="0" cy="0" r="18" fill="#fff" opacity="0.18"/>
                <path d="M0,-12 V0 L9,7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'bulb':
        return `<circle cx="0" cy="-6" r="20" fill="${color}"/>
                <rect x="-9" y="13" width="18" height="10" rx="3" fill="#4E5969"/>
                <path d="M-7,-6 a7,7 0 0 1 14,0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;
      case 'code':
        return `<rect x="-26" y="-22" width="52" height="44" rx="9" fill="${color}"/>
                <polyline points="-10,-8 -18,0 -10,8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
                <polyline points="10,-8 18,0 10,8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="4" y1="-11" x2="-4" y2="11" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity="0.88"/>`;
      default:
        return `<rect x="-22" y="-26" width="44" height="52" rx="8" fill="${color}"/>
                <path d="M-12,-12 H12 M-12,-2 H12 M-12,8 H4" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
    }
  }

  function buildWatermarkThumb(style, id) {
    const color = style.color || '#7ED321';
    const bgTint = style.bgTint || '#F7F8FA';
    const patId = `wm_${id.replace(/[^a-z0-9]/gi, '_')}`;
    return `<svg viewBox="0 0 230 144" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <pattern id="${patId}" width="110" height="52" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
          <text x="4" y="18" fill="${color}" opacity="0.09" font-size="10" font-weight="700" font-family="sans-serif">pyxcn.dpdns.org</text>
          <text x="16" y="38" fill="#1D2129" opacity="0.06" font-size="9" font-weight="600" font-family="sans-serif">复习资料 · 纯净整理</text>
        </pattern>
      </defs>
      <rect width="230" height="144" fill="${bgTint}"/>
      <rect width="230" height="144" fill="url(#${patId})"/>
      <g transform="translate(115, 62)">
        <circle r="38" fill="#fff" opacity="0.82"/>
        ${thumbIconPath(style.icon, color)}
      </g>
      <rect x="65" y="108" width="100" height="22" rx="11" fill="#FFFFFF" opacity="0.95"/>
      <text x="115" y="123" text-anchor="middle" fill="${color}" font-size="11.5" font-weight="800" font-family="-apple-system,PingFang SC,sans-serif">${escapeHtml(style.label)} · ${escapeHtml(style.sub)}</text>
    </svg>`;
  }

  /* ============ Hero Slider Artwork (clean editorial cards) ============ */
  function buildSlideArt(motif) {
    if (motif === 'politics') {
      return `<svg viewBox="0 0 320 250" xmlns="http://www.w3.org/2000/svg">
        <rect x="44" y="42" width="140" height="168" rx="12" fill="#fff" stroke="#d1fae5" stroke-width="2"/>
        <rect x="62" y="64" width="60" height="10" rx="5" fill="#7ED321"/>
        <rect x="62" y="88" width="104" height="8" rx="4" fill="#e5e7eb"/>
        <rect x="62" y="104" width="88" height="8" rx="4" fill="#e5e7eb"/>
        <rect x="62" y="126" width="104" height="44" rx="8" fill="#f0fdf4" stroke="#bbf7d0"/>
        <rect x="132" y="66" width="150" height="118" rx="12" fill="#fff" stroke="#d1fae5" stroke-width="2"/>
        <circle cx="164" cy="98" r="16" fill="#F53F3F" opacity="0.14"/>
        <rect x="155" y="91" width="18" height="14" rx="3" fill="#F53F3F"/>
        <rect x="190" y="90" width="70" height="8" rx="4" fill="#1D2129" opacity="0.8"/>
        <rect x="190" y="104" width="52" height="6" rx="3" fill="#9ca3af"/>
        <rect x="150" y="130" width="114" height="32" rx="7" fill="#7ED321" opacity="0.18"/>
        <path d="M164 146 l6 6 l13 -13" fill="none" stroke="#16a34a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="196" y="142" width="54" height="8" rx="4" fill="#16a34a" opacity="0.55"/>
      </svg>`;
    }
    if (motif === 'framework') {
      return `<svg viewBox="0 0 320 250" xmlns="http://www.w3.org/2000/svg">
        <rect x="96" y="28" width="128" height="42" rx="10" fill="#165DFF"/>
        <rect x="118" y="45" width="84" height="8" rx="4" fill="#fff" opacity="0.9"/>
        <path d="M160 70 V102 M160 88 H74 V116 M160 88 H246 V116" fill="none" stroke="#93c5fd" stroke-width="3"/>
        <rect x="26" y="116" width="96" height="94" rx="10" fill="#fff" stroke="#dbeafe" stroke-width="2"/>
        <rect x="40" y="134" width="56" height="8" rx="4" fill="#165DFF" opacity="0.8"/>
        <rect x="40" y="152" width="68" height="6" rx="3" fill="#cbd5e1"/>
        <rect x="40" y="166" width="58" height="6" rx="3" fill="#cbd5e1"/>
        <rect x="40" y="180" width="44" height="6" rx="3" fill="#7ED321"/>
        <rect x="198" y="116" width="96" height="94" rx="10" fill="#fff" stroke="#dbeafe" stroke-width="2"/>
        <rect x="212" y="134" width="56" height="8" rx="4" fill="#722ED1" opacity="0.8"/>
        <rect x="212" y="152" width="68" height="6" rx="3" fill="#cbd5e1"/>
        <rect x="212" y="166" width="52" height="6" rx="3" fill="#cbd5e1"/>
        <rect x="212" y="180" width="48" height="6" rx="3" fill="#FF7D00"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 320 250" xmlns="http://www.w3.org/2000/svg">
      <rect x="52" y="36" width="216" height="176" rx="14" fill="#fff" stroke="#fed7aa" stroke-width="2"/>
      <rect x="52" y="36" width="216" height="32" rx="14" fill="#fff7ed"/>
      <circle cx="72" cy="52" r="5" fill="#fb7185"/><circle cx="88" cy="52" r="5" fill="#fbbf24"/><circle cx="104" cy="52" r="5" fill="#7ED321"/>
      <text x="74" y="108" fill="#FF7D00" font-size="22" font-weight="900" font-family="monospace"># .md</text>
      <rect x="74" y="124" width="168" height="8" rx="4" fill="#e5e7eb"/>
      <rect x="74" y="140" width="136" height="8" rx="4" fill="#e5e7eb"/>
      <rect x="74" y="162" width="168" height="30" rx="7" fill="#fff7ed" stroke="#fdba74"/>
      <rect x="88" y="173" width="90" height="8" rx="4" fill="#FF7D00" opacity="0.65"/>
    </svg>`;
  }

  /* ============ Lightweight Safe Markdown Renderer ============ */
  function formatInlineMd(text) {
    let html = escapeHtml(text);
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return html;
  }

  function renderMarkdown(md) {
    const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    const toc = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Fenced code block
      if (/^```/.test(line.trim())) {
        const codeLines = [];
        i += 1;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          codeLines.push(lines[i]);
          i += 1;
        }
        i += 1;
        out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        continue;
      }

      // Blank line
      if (!line.trim()) {
        i += 1;
        continue;
      }

      // Horizontal rule
      if (/^---+$/.test(line.trim())) {
        out.push('<hr />');
        i += 1;
        continue;
      }

      // Heading
      const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const lvl = hMatch[1].length;
        const rawTitle = hMatch[2].trim();
        if (lvl === 2) {
          const hid = `md-h2-${toc.length + 1}`;
          toc.push({ id: hid, label: rawTitle });
          out.push(`<h2 id="${hid}">${formatInlineMd(rawTitle)}</h2>`);
        } else {
          out.push(`<h${lvl}>${formatInlineMd(rawTitle)}</h${lvl}>`);
        }
        i += 1;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(line)) {
        const qLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          qLines.push(lines[i].replace(/^>\s?/, ''));
          i += 1;
        }
        out.push(`<blockquote>${qLines.map(formatInlineMd).join('<br>')}</blockquote>`);
        continue;
      }

      // Table
      if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]+\s*$/.test(lines[i + 1])) {
        const splitRow = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const headers = splitRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
          rows.push(splitRow(lines[i]));
          i += 1;
        }
        const thead = `<thead><tr>${headers.map((h) => `<th>${formatInlineMd(h)}</th>`).join('')}</tr></thead>`;
        const tbody = `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${formatInlineMd(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
        out.push(`<div class="md-table-wrap"><table>${thead}${tbody}</table></div>`);
        continue;
      }

      // Unordered list (supports indented nested ordered list items)
      if (/^[-*]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
          let itemHtml = formatInlineMd(lines[i].replace(/^[-*]\s+/, ''));
          i += 1;
          if (i < lines.length && /^\s+\d+\.\s+/.test(lines[i])) {
            const sub = [];
            while (i < lines.length && /^\s+\d+\.\s+/.test(lines[i])) {
              sub.push(`<li>${formatInlineMd(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
              i += 1;
            }
            itemHtml += `<ol>${sub.join('')}</ol>`;
          }
          items.push(`<li>${itemHtml}</li>`);
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
          items.push(`<li>${formatInlineMd(lines[i].replace(/^\d+\.\s+/, ''))}</li>`);
          i += 1;
        }
        out.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      // Paragraph
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s|>\s?|[-*]\s|\d+\.\s|```|---+$)/.test(lines[i].trim())
      ) {
        pLines.push(lines[i]);
        i += 1;
      }
      out.push(`<p>${pLines.map(formatInlineMd).join('<br>')}</p>`);
    }

    return { html: out.join('\n'), toc };
  }

  /* ============ Theme ============ */
  function applyTheme(theme, persist = false) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    const meta = $('themeColorMeta');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#262628' : '#FFFFFF');
    if (persist) {
      try { localStorage.setItem(THEME_KEY, next); } catch (_) { /* ignore */ }
    }
  }

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
    showToast(next === 'dark' ? '已切换至夜间护眼模式' : '已切换至日间模式');
  }

  /* ============ Render Navigation & Tabs ============ */
  function setCategory(catId, scroll = false) {
    state.category = catId;
    state.visibleCount = PAGE_STEP;
    renderNav();
    renderTabs();
    renderFeed();
    $('mobileDrawer').classList.remove('open');
    if (scroll) {
      $('feedSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderNav() {
    const topNav = $('topNav');
    const mobGrid = $('mobileNavGrid');
    if (topNav) {
      topNav.innerHTML = DATA.categories.map((c) => `
        <button type="button" class="gh-nav-item${state.category === c.id ? ' active' : ''}" data-nav="${c.id}">
          ${navIconSvg(c.icon)}
          <span>${escapeHtml(c.navName)}</span>
        </button>`).join('');
      topNav.querySelectorAll('[data-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-nav');
          setCategory(id, id !== 'all');
        });
      });
    }
    if (mobGrid) {
      const catHtml = DATA.categories.map((c) => `
        <button type="button" class="${state.category === c.id ? 'active' : ''}" data-mnav="${c.id}">
          ${escapeHtml(c.name)}
        </button>`).join('');
      const linksHtml = (DATA.mobileQuickLinks || [])
        .filter((l) => isEntryEnabled(l.entryId))
        .map((l) => `<a class="mobile-quick-link${l.cls ? ' ' + escapeHtml(l.cls) : ''}" href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
        .join('\n        ');
      const quickHtml = `
        <div class="mobile-quick-divider">快捷入口</div>
        ${linksHtml}
        <button type="button" class="mobile-quick-link" data-mnav-about="1">关于本站</button>`;
      mobGrid.innerHTML = catHtml + quickHtml;
      mobGrid.querySelectorAll('[data-mnav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          setCategory(btn.getAttribute('data-mnav'), true);
          $('mobileDrawer').classList.remove('open');
        });
      });
      const aboutM = mobGrid.querySelector('[data-mnav-about]');
      if (aboutM) {
        aboutM.addEventListener('click', () => {
          $('mobileDrawer').classList.remove('open');
          openAboutModal();
        });
      }
    }
  }

  function renderTabs() {
    const tabs = $('pillTabs');
    if (!tabs) return;
    tabs.innerHTML = DATA.categories.map((c) => `
      <button type="button" class="pill-tab${state.category === c.id ? ' active' : ''}" data-tab="${c.id}">
        ${escapeHtml(c.name)}
      </button>`).join('');
    tabs.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setCategory(btn.getAttribute('data-tab'), false));
    });
  }

  /* ============ Hero Slider ============ */
  function renderSlider() {
    const track = $('sliderTrack');
    const dots = $('sliderDots');
    if (!track || !dots) return;

    track.innerHTML = SLIDES.map((s, idx) => `
      <article class="slide theme-${s.theme}${idx === state.slideIndex ? ' active' : ''}" data-slide-id="${escapeHtml(s.postId)}">
        <div class="slide-text">
          <div class="slide-eyebrow">${escapeHtml(s.eyebrow)}</div>
          <h2 class="slide-title">${escapeHtml(s.title)}</h2>
          <div class="slide-highlight">${escapeHtml(s.highlight)}</div>
          <p class="slide-sub">${escapeHtml(s.subtitle)}</p>
          <div class="slide-cta-row">
            <span class="slide-btn">${escapeHtml(s.cta)} →</span>
            <span class="slide-price-pill">
              <strong>${escapeHtml(s.priceTag)}</strong>
              <span class="slide-price-sub">${escapeHtml(s.priceSub)}</span>
            </span>
          </div>
        </div>
        <div class="slide-art" aria-hidden="true">${buildSlideArt(s.motif)}</div>
      </article>`).join('');

    dots.innerHTML = SLIDES.map((_, idx) => `
      <button type="button" class="slider-dot${idx === state.slideIndex ? ' active' : ''}" data-dot="${idx}" aria-label="第 ${idx + 1} 张"></button>`).join('');

    track.querySelectorAll('[data-slide-id]').forEach((el) => {
      el.addEventListener('click', () => openPost(el.getAttribute('data-slide-id')));
    });
    dots.querySelectorAll('[data-dot]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        goSlide(Number(btn.getAttribute('data-dot')));
      });
    });
  }

  function goSlide(idx) {
    const total = SLIDES.length;
    if (!total) return;
    state.slideIndex = ((idx % total) + total) % total;
    document.querySelectorAll('.slide').forEach((el, i) => el.classList.toggle('active', i === state.slideIndex));
    document.querySelectorAll('.slider-dot').forEach((el, i) => el.classList.toggle('active', i === state.slideIndex));
  }

  function startSlider() {
    if (slideTimer) clearInterval(slideTimer);
    slideTimer = setInterval(() => goSlide(state.slideIndex + 1), 6000);
  }

  /* ============ Main 1-Column Horizontal Feed ============ */
  function getFilteredPosts() {
    const q = state.query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const list = POSTS.filter((p) => {
      if (state.category !== 'all' && p.category !== state.category) return false;
      if (tokens.length) {
        const hay = `${p.title} ${p.summary} ${(p.tags || []).join(' ')} ${p.markdown || ''}`.toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
    if (state.sort === 'views') {
      return list.sort((a, b) => (b.views || 0) - (a.views || 0) || b.date.localeCompare(a.date));
    }
    if (state.sort === 'likes') {
      return list.sort((a, b) => (b.likes || 0) - (a.likes || 0) || b.date.localeCompare(a.date));
    }
    return list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.date.localeCompare(a.date));
  }

  function renderFeed() {
    const listEl = $('postList');
    const indicator = $('filterIndicator');
    const filterText = $('filterText');
    const loadBtn = $('loadMoreBtn');
    if (!listEl) return;

    const all = getFilteredPosts();
    const showing = all.slice(0, state.visibleCount);

    const hasFilter = state.category !== 'all' || state.query.trim();
    if (indicator && filterText) {
      indicator.classList.toggle('visible', Boolean(hasFilter));
      if (hasFilter) {
        const parts = [];
        if (state.category !== 'all') parts.push(getCategory(state.category).name);
        if (state.query.trim()) parts.push(`“${state.query.trim()}”`);
        filterText.textContent = `${parts.join(' · ')}（${all.length} 条）`;
      }
    }

    if (!showing.length) {
      listEl.innerHTML = `<div class="empty-feed">暂时没有找到匹配 “${escapeHtml(state.query)}” 的资料，点击右上角「重置」查看全部。</div>`;
    } else {
      const likedSet = getLikedSet();
      listEl.innerHTML = showing.map((p) => {
        const cat = getCategory(p.category);
        const isLiked = likedSet.has(p.id);
        return `
          <article class="post-row" data-open-id="${escapeHtml(p.id)}">
            <div class="post-thumb${p.coverImage ? ' has-book' : ''}">${p.coverImage ? `<img class="book-thumb-img" src="${escapeHtml(p.coverImage)}" alt="${escapeHtml(p.title)}教材封面" />` : buildWatermarkThumb(p.thumbStyle, p.id)}</div>
            <div class="post-info">
              <div>
                <h3 class="post-title">
                  ${p.pinned ? '<span class="pin-badge">置顶</span>' : `<span class="cat-chip-inline" style="background:${cat.color}18;color:${cat.color}">${escapeHtml(cat.navName)}</span>`}
                  ${escapeHtml(p.title)}
                </h3>
                <p class="post-excerpt">${escapeHtml(p.summary)}</p>
              </div>
              <div class="post-meta-bar">
                <span>${escapeHtml(p.date)}</span>
                <div class="meta-stats">
                  <span class="meta-stat" title="真实阅读量">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                    ${p.views || 0}
                  </span>
                  <button type="button" class="meta-stat like-btn${isLiked ? ' is-liked' : ''}" data-like-id="${escapeHtml(p.id)}" title="${isLiked ? '取消点赞' : '点赞'}" aria-pressed="${isLiked ? 'true' : 'false'}">
                    <svg viewBox="0 0 24 24" fill="${isLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"></path><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                    ${p.likes || 0}
                  </button>
                </div>
              </div>
            </div>
          </article>`;
      }).join('');

      listEl.querySelectorAll('[data-open-id]').forEach((el) => {
        el.addEventListener('click', () => openPost(el.getAttribute('data-open-id')));
      });
      listEl.querySelectorAll('[data-like-id]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleLike(btn.getAttribute('data-like-id'));
        });
      });
    }

    if (loadBtn) {
      const remaining = all.length - showing.length;
      if (remaining > 0) {
        loadBtn.disabled = false;
        loadBtn.textContent = `↻ 加载更多（剩余 ${remaining} 条）`;
      } else {
        loadBtn.disabled = true;
        loadBtn.textContent = all.length ? '已显示全部资料' : '暂无更多';
      }
    }
  }

  /* ============ Sidebar Widgets ============ */
  function renderSidebar() {
    // 3 Promo Cards
    const promo = $('promoStack');
    if (promo) {
      promo.innerHTML = SIDEBAR_CARDS.map((c) => `
        <div class="promo-card" style="background:${c.bg}" data-act-type="${c.actionType}" data-act-val="${escapeHtml(c.actionValue)}">
          <span class="promo-tag">${escapeHtml(c.tag)}</span>
          <div class="promo-title">${escapeHtml(c.title)}</div>
          <div class="promo-sub">${escapeHtml(c.sub)}</div>
        </div>`).join('');
      promo.querySelectorAll('.promo-card').forEach((card) => {
        card.addEventListener('click', () => {
          const type = card.getAttribute('data-act-type');
          const val = card.getAttribute('data-act-val');
          if (type === 'category') setCategory(val, true);
          else if (type === 'post') openPost(val);
          else if (type === 'url') window.location.href = val;
          else if (type === 'theme') toggleTheme();
        });
      });
    }

    // Twin-Dot Updates (mirrors 最新评论)
    const updateList = $('updateList');
    if (updateList) {
      updateList.innerHTML = UPDATES.map((u) => {
        const ref = POSTS.find((p) => p.id === u.postId);
        return `
          <div class="update-item">
            <div class="update-meta">
              <span class="update-user">
                <span class="update-avatar" style="background:${u.avatarBg}">${escapeHtml(u.avatarText)}</span>
                ${escapeHtml(u.user)}
              </span>
              <span>${escapeHtml(u.date)}</span>
            </div>
            <div class="update-bubble">${escapeHtml(u.text)}</div>
            ${ref ? `<button type="button" class="update-ref" data-ref-id="${escapeHtml(ref.id)}">查看于 ${escapeHtml(ref.title)}</button>` : ''}
          </div>`;
      }).join('');
      updateList.querySelectorAll('[data-ref-id]').forEach((btn) => {
        btn.addEventListener('click', () => openPost(btn.getAttribute('data-ref-id')));
      });
    }

    // Twin-Dot Ranked Article List (mirrors 文章列表)
    const rankWidget = $('rankWidget');
    if (rankWidget) {
      const ranked = [...POSTS].sort((a, b) => b.views - a.views).slice(0, 5);
      const first = ranked[0];
      const rest = ranked.slice(1);
      const topHtml = first ? `
        <div class="rank-top-card${first.coverImage ? ' has-book' : ''}" data-rank-id="${escapeHtml(first.id)}">
          <span class="rank-badge r1">1</span>
          ${first.coverImage ? `<img class="book-thumb-img" src="${escapeHtml(first.coverImage)}" alt="${escapeHtml(first.title)}" />` : buildWatermarkThumb(first.thumbStyle, `rank_${first.id}`)}
          <div class="rank-top-overlay">
            <div class="rank-top-title">${escapeHtml(first.title)}</div>
          </div>
        </div>` : '';
      const restHtml = rest.map((p, idx) => {
        const n = idx + 2;
        const cat = getCategory(p.category);
        return `
          <div class="rank-row" data-rank-id="${escapeHtml(p.id)}">
            <div class="rank-thumb-wrap${p.coverImage ? ' has-book' : ''}">
              <span class="rank-badge${n <= 3 ? ` r${n}` : ''}">${n}</span>
              ${p.coverImage ? `<img class="book-thumb-img" src="${escapeHtml(p.coverImage)}" alt="${escapeHtml(p.title)}" />` : buildWatermarkThumb(p.thumbStyle, `rk_${p.id}`)}
            </div>
            <div class="rank-row-body">
              <div class="rank-row-title">${escapeHtml(p.title)}</div>
              <div class="rank-row-cat">${escapeHtml(cat.navName)} · ${p.views} 阅读</div>
            </div>
          </div>`;
      }).join('');
      rankWidget.innerHTML = `${topHtml}<div class="rank-rows">${restHtml}</div>`;
      rankWidget.querySelectorAll('[data-rank-id]').forEach((el) => {
        el.addEventListener('click', () => openPost(el.getAttribute('data-rank-id')));
      });
    }
  }

  /* ============ Markdown Article Reader Modal (or Standalone Page Jump) ============ */
  async function openPost(id, updateHash = true) {
    const post = POSTS.find((p) => p.id === id);
    if (!post) return;
    trackView(id);
    if (post.url) {
      window.location.href = post.url;
      return;
    }
    renderFeed();
    renderSidebar();
    const cat = getCategory(post.category);
    const modal = $('readerModal');
    const body = $('readerBody');
    const crumb = $('readerCrumb');
    if (!modal || !body) return;

    crumb.textContent = `首页 / ${cat.name} / ${post.title}`;

    const renderContent = (mdText) => {
      const { html, toc } = renderMarkdown(mdText);
      const tagsHtml = (post.tags || []).map((t) => `<span class="reader-tag"># ${escapeHtml(t)}</span>`).join('');
      const tocHtml = toc.length >= 2
        ? `<div class="reader-toc" aria-label="章节目录">
            <span class="toc-label">目录</span>
            ${toc.map((item) => {
              const shortLabel = item.label.split('：')[0];
              return `<button type="button" class="toc-pill" data-toc-id="${escapeHtml(item.id)}" title="${escapeHtml(item.label)}">${escapeHtml(shortLabel)}</button>`;
            }).join('')}
          </div>`
        : '';
      body.innerHTML = `
        <h1 class="reader-title" id="readerTitle">${escapeHtml(post.title)}</h1>
        <div class="reader-meta">
          ${post.pinned ? '<span class="pin-badge" style="margin:0">置顶</span>' : ''}
          <span class="cat-chip-inline" style="margin:0;background:${cat.color}18;color:${cat.color}">${escapeHtml(cat.name)}</span>
          <span>发布：${escapeHtml(post.date)}</span>
          <span>阅读：${post.views}</span>
        </div>
        ${tocHtml}
        <article class="md-body">${html}</article>
        <div class="reader-tags">${tagsHtml}</div>`;
      body.querySelectorAll('[data-toc-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = body.querySelector(`#${btn.getAttribute('data-toc-id')}`);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });
      body.scrollTop = 0;
    };

    renderContent(post.markdown || '> 正在加载 Markdown 资料...');
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';

    if (post.mdPath) {
      try {
        const res = await fetch(post.mdPath, { cache: 'no-store' });
        if (res.ok) {
          const text = await res.text();
          renderContent(text);
        }
      } catch (_) {
        /* fallback gracefully to inline markdown */
      }
    }

    if (updateHash && location.hash !== `#post/${post.id}`) {
      history.pushState(null, '', `#post/${post.id}`);
    }
  }

  function closeReader(updateHash = true) {
    const modal = $('readerModal');
    if (!modal || !modal.classList.contains('open')) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
    if (updateHash && location.hash.startsWith('#post/')) {
      history.pushState(null, '', location.pathname + location.search);
    }
  }

  function renderSiteSearch(rawQuery) {
    const container = $('siteSearchResults');
    if (!container) return;
    const q = (rawQuery || '').trim().toLowerCase();
    if (!q) {
      container.classList.remove('visible');
      container.innerHTML = '';
      return;
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    const postMatches = POSTS.filter((p) => {
      const hay = `${p.title} ${p.summary} ${(p.tags || []).join(' ')} ${p.markdown || ''}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });

    const sixiu = window.SIXIU_DATA;
    const qMatches = sixiu && Array.isArray(sixiu.questions)
      ? sixiu.questions.filter((item) => {
          const ch = (sixiu.chapters[item.chapterIndex] || {}).name || '';
          const hay = `${ch} 第${item.id}题 ${item.title} ${item.caseShort} ${item.summaryPoint} ${(item.keywords || []).join(' ')} ${item.material} ${item.prompt} ${(item.answers || []).join(' ')}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        })
      : [];

    container.classList.add('visible');
    if (!postMatches.length && !qMatches.length && !(Array.isArray(DATA.scriptsCatalog) && DATA.scriptsCatalog.some((s) => tokens.every((t) => `${s.name} ${s.version} ${s.author} ${s.summary} ${(s.keywords || []).join(' ')}`.toLowerCase().includes(t))))) {
      container.innerHTML = `<div class="ssr-empty">未找到与 “${escapeHtml(rawQuery)}” 匹配的脚本、文章、题目或知识点</div>`;
      return;
    }

    const parts = [];
    const scripts = Array.isArray(DATA.scriptsCatalog)
      ? DATA.scriptsCatalog.filter((s) => {
          const hay = `${s.name} ${s.version} ${s.author} ${s.summary} ${(s.keywords || []).join(' ')}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        })
      : [];
    if (scripts.length) {
      parts.push(`<div class="ssr-group-label">油猴脚本（${scripts.length}）</div>`);
      scripts.forEach((s) => {
        parts.push(`
          <div class="ssr-script-row">
            <a class="ssr-script-main" href="${escapeHtml(s.detailUrl)}">
              <span class="ssr-title">${escapeHtml(s.name)} <small style="color:var(--text-3);font-weight:500">${escapeHtml(s.version)}</small></span>
              <span class="ssr-sub">${escapeHtml(s.summary)}</span>
            </a>
            <a class="ssr-install-pill" href="${escapeHtml(s.installUrl)}">一键安装</a>
          </div>`);
      });
    }
    if (postMatches.length) {
      parts.push(`<div class="ssr-group-label">站内文章（${postMatches.length}）</div>`);
      postMatches.slice(0, 5).forEach((p) => {
        parts.push(`
          <button type="button" class="ssr-item" data-ssr-post="${escapeHtml(p.id)}">
            <span class="ssr-title">${escapeHtml(p.title)}</span>
            <span class="ssr-sub">${escapeHtml(p.summary)}</span>
          </button>`);
      });
    }
    if (qMatches.length) {
      parts.push(`<div class="ssr-group-label">思修法治 · 题目与知识点直达（${qMatches.length}）</div>`);
      qMatches.slice(0, 12).forEach((m) => {
        const href = `./public/politics/#q=${m.id}&hl=${encodeURIComponent(rawQuery.trim())}`;
        parts.push(`
          <a class="ssr-item" href="${href}">
            <span class="ssr-title">第 ${m.id} 题 · ${escapeHtml(m.title)}</span>
            <span class="ssr-sub">${escapeHtml(m.summaryPoint)} · ${escapeHtml(m.caseShort)}</span>
          </a>`);
      });
    }
    container.innerHTML = parts.join('');
    container.querySelectorAll('[data-ssr-post]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeSearch();
        openPost(btn.getAttribute('data-ssr-post'));
      });
    });
  }

  function openSearch() {
    const sm = $('searchModal');
    sm.classList.add('open');
    renderSiteSearch($('searchInput').value);
    setTimeout(() => $('searchInput').focus(), 20);
  }

  function closeSearch() {
    $('searchModal').classList.remove('open');
  }

  function syncHash() {
    const catMatch = location.hash.match(/^#cat=([a-z0-9_-]+)$/i);
    if (catMatch) {
      closeReader(false);
      setCategory(catMatch[1], true);
      return;
    }
    const m = location.hash.match(/^#post\/([a-z0-9_-]+)$/i);
    if (m) openPost(m[1], false);
    else closeReader(false);
  }

  function openAboutModal() {
    const modal = $('readerModal');
    const body = $('readerBody');
    const crumb = $('readerCrumb');
    if (!modal || !body) return;
    crumb.textContent = '首页 / 关于本站';
    body.innerHTML = `
      <h1 class="reader-title" id="readerTitle">关于 ${escapeHtml(DATA.site.name)}</h1>
      <div class="reader-meta">
        <span>${escapeHtml(DATA.site.domain)}</span>
        <span>零广告 · 零追踪 · 云端托管</span>
      </div>
      <article class="md-body">
        <p>${escapeHtml(DATA.site.about)}</p>
        <ul>
          ${isEntryEnabled('sixiu-material-analysis-29') ? '<li><strong>公共课复习</strong>：<a href="/public/politics/">思想道德与法治 · 材料分析题复习整理</a></li>' : ''}
          <li><strong>油猴脚本</strong>：<a href="/scripts/">脚本目录与一键安装</a></li>
          <li><strong>在线云记事本</strong>：<a href="/note/">免登录多端同步传字</a></li>
        </ul>
        <p>快捷键：<code>/</code> 搜索 · <code>T</code> 切换深浅色 · <code>Esc</code> 关闭弹窗</p>
      </article>`;
    body.scrollTop = 0;
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  /* ============ Init ============ */
  function init() {
    $('yearText').textContent = String(new Date().getFullYear());
    applyTheme(document.documentElement.dataset.theme || 'light', false);

    renderNav();
    renderTabs();
    renderSlider();
    renderFeed();
    renderSidebar();
    startSlider();
    loadRealStats();

    // Slider events (desktop hover + mobile touch swipe)
    const slider = $('heroSlider');
    slider.addEventListener('mouseenter', () => { if (slideTimer) clearInterval(slideTimer); });
    slider.addEventListener('mouseleave', startSlider);
    let swipeX = 0;
    let swipeY = 0;
    slider.addEventListener('touchstart', (e) => {
      const t = e.touches && e.touches[0];
      if (!t) return;
      swipeX = t.clientX;
      swipeY = t.clientY;
    }, { passive: true });
    slider.addEventListener('touchend', (e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - swipeX;
      const dy = t.clientY - swipeY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        goSlide(state.slideIndex + (dx < 0 ? 1 : -1));
        startSlider();
      }
    }, { passive: true });
    $('sliderPrev').addEventListener('click', () => goSlide(state.slideIndex - 1));
    $('sliderNext').addEventListener('click', () => goSlide(state.slideIndex + 1));

    // Sort buttons
    const sortBar = $('sortBar');
    if (sortBar) {
      sortBar.querySelectorAll('[data-sort]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.sort = btn.getAttribute('data-sort') || 'default';
          sortBar.querySelectorAll('[data-sort]').forEach((b) => b.classList.toggle('active', b === btn));
          renderFeed();
        });
      });
    }

    // Strip banner
    $('stripBanner').addEventListener('click', () => setCategory('all', true));
    $('stripBanner').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setCategory('all', true);
      }
    });

    // Header actions
    $('logoBtn').addEventListener('click', () => {
      state.query = '';
      $('searchInput').value = '';
      setCategory('all', false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    $('themeBtn').addEventListener('click', toggleTheme);
    $('aboutBtn').addEventListener('click', openAboutModal);
    $('footerAboutBtn').addEventListener('click', openAboutModal);
    $('mobileMenuBtn').addEventListener('click', () => $('mobileDrawer').classList.toggle('open'));

    // Sidebar cloud notepad quick jump
    const noteForm = $('noteQuickForm');
    if (noteForm) {
      noteForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const raw = ($('noteSlugInput').value || '').trim().replace(/^\/+/, '');
        if (!raw) {
          window.location.href = '/note/';
          return;
        }
        const safePath = raw.split('/').map((seg) => encodeURIComponent(seg.trim())).filter(Boolean).join('/');
        window.location.href = `/note/${safePath}`;
      });
    }

    // Search
    $('openSearchBtn').addEventListener('click', openSearch);
    $('searchModal').addEventListener('click', (e) => {
      if (e.target === $('searchModal')) closeSearch();
    });
    $('searchInput').addEventListener('input', (e) => {
      state.query = e.target.value;
      state.visibleCount = PAGE_STEP;
      renderFeed();
      renderSiteSearch(e.target.value);
    });
    $('searchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        closeSearch();
        $('feedSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    // Reset filter & load more
    $('resetFilterBtn').addEventListener('click', () => {
      state.category = 'all';
      state.query = '';
      state.visibleCount = PAGE_STEP;
      $('searchInput').value = '';
      renderSiteSearch('');
      renderNav();
      renderTabs();
      renderFeed();
    });
    $('loadMoreBtn').addEventListener('click', () => {
      state.visibleCount += PAGE_STEP;
      renderFeed();
    });

    // Footer links
    document.querySelectorAll('[data-foot-cat]').forEach((btn) => {
      btn.addEventListener('click', () => setCategory(btn.getAttribute('data-foot-cat'), true));
    });

    // Reader modal
    $('readerCloseBtn').addEventListener('click', () => closeReader(true));
    $('readerModal').addEventListener('click', (e) => {
      if (e.target === $('readerModal')) closeReader(true);
    });
    window.addEventListener('hashchange', syncHash);
    syncHash();

    // Back to top
    const topBtn = $('backTopBtn');
    window.addEventListener('scroll', () => {
      topBtn.classList.toggle('visible', window.scrollY > 280);
    }, { passive: true });
    topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      const isTyping = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (e.key === 'Escape') {
        if ($('readerModal').classList.contains('open')) { closeReader(true); return; }
        if ($('searchModal').classList.contains('open')) { closeSearch(); return; }
        if ($('mobileDrawer').classList.contains('open')) { $('mobileDrawer').classList.remove('open'); return; }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key.toLowerCase() === 't' && !isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
        toggleTheme();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
