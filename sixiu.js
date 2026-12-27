(() => {
  'use strict';

  const DATA = window.SIXIU_DATA;
  if (!DATA || !Array.isArray(DATA.questions)) return;

  const THEME_KEY = 'pyxcn_theme';
  const STORAGE_KEY = DATA.storageKey || 'pyxcn_sixiu_mastered_v1';

  const state = {
    view: 'overview', // 'overview' | 'question' | 'all' | 'quiz'
    qId: 1,
    query: '',
    hlQuery: '',
    hlIndex: -1,
    hideAnswers: false,
    allMode: 'summary', // 'summary' | 'full'
    allChapter: -1, // -1 = all
    mastered: loadMastered(),
    quizIds: [],
    quizIdx: 0,
    quizRevealed: false,
    quizResults: {}, // { [id]: 'good' | 'fuzzy' | 'bad' }
  };

  let toastTimer = null;
  const $ = (id) => document.getElementById(id);

  function esc(v) {
    return String(v ?? '')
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

  async function copyText(text, msg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast(msg || '已复制到剪贴板');
    } catch (_) {
      showToast('复制失败，请手动选中文本');
    }
  }

  function loadMastered() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.filter((n) => Number.isInteger(n)) : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveMastered() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.mastered]));
    } catch (_) { /* ignore */ }
  }

  function applyTheme(theme, persist = false) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    const meta = $('themeColorMeta');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#232326' : '#FFFFFF');
    if (persist) {
      try { localStorage.setItem(THEME_KEY, next); } catch (_) { /* ignore */ }
    }
  }

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
    showToast(next === 'dark' ? '已切换至夜间护眼模式' : '已切换至日间模式');
  }

  function getChapter(idx) {
    return DATA.chapters[idx] || DATA.chapters[0];
  }

  function getQuestion(id) {
    return DATA.questions.find((q) => q.id === id) || DATA.questions[0];
  }

  /* ============ Search Highlight Helper ============ */
  function highlightHtml(rawText, query) {
    const escaped = esc(rawText);
    const q = (query || '').trim();
    if (!q) return escaped;
    const tokens = q.split(/\s+/).filter(Boolean).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!tokens.length) return escaped;
    const re = new RegExp(`(${tokens.join('|')})`, 'gi');
    return escaped.replace(re, '<mark class="hl">$1</mark>');
  }

  function updateInpageMatches() {
    const marks = Array.from($('mainSheet').querySelectorAll('mark.hl'));
    const nav = $('inpageNav');
    const count = $('inpageCount');
    marks.forEach((m) => m.classList.remove('active-hl'));

    if (!state.hlQuery.trim() || !marks.length) {
      nav.classList.toggle('visible', Boolean(state.hlQuery.trim()));
      count.textContent = state.hlQuery.trim() ? '当前页 0 处' : '';
      state.hlIndex = -1;
      return;
    }

    if (state.hlIndex < 0 || state.hlIndex >= marks.length) state.hlIndex = 0;
    marks[state.hlIndex].classList.add('active-hl');
    nav.classList.add('visible');
    count.textContent = `页内 ${state.hlIndex + 1} / ${marks.length}`;
  }

  function stepHighlight(delta) {
    const marks = Array.from($('mainSheet').querySelectorAll('mark.hl'));
    if (!marks.length) return;
    state.hlIndex = (state.hlIndex + delta + marks.length) % marks.length;
    updateInpageMatches();
    marks[state.hlIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ============ Hash Routing ============ */
  function buildHash(view, qId, hl) {
    let h = '#overview';
    if (view === 'question') h = `#q=${qId}`;
    else if (view === 'all') h = '#all';
    else if (view === 'quiz') h = '#quiz';
    if (hl && hl.trim()) h += `&hl=${encodeURIComponent(hl.trim())}`;
    return h;
  }

  function navigate(view, qId = state.qId, hl = state.hlQuery) {
    state.view = view;
    if (view === 'question') state.qId = Math.max(1, Math.min(DATA.questions.length, Number(qId) || 1));
    state.hlQuery = hl || '';
    state.hlIndex = -1;
    const nextHash = buildHash(state.view, state.qId, state.hlQuery);
    if (location.hash !== nextHash) {
      history.pushState(null, '', nextHash);
    }
    const mobileToc = $('mobileToc');
    if (mobileToc) mobileToc.open = false;
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function parseHash() {
    const raw = location.hash.replace(/^#/, '');
    if (!raw) {
      state.view = 'overview';
      return;
    }
    const parts = raw.split('&');
    const hlPart = parts.find((p) => p.startsWith('hl='));
    if (hlPart) {
      try {
        const decoded = decodeURIComponent(hlPart.slice(3));
        state.hlQuery = decoded;
        state.query = decoded;
        const input = $('railSearchInput');
        if (input) input.value = decoded;
      } catch (_) { /* ignore */ }
    } else {
      state.hlQuery = '';
      state.query = '';
      const input = $('railSearchInput');
      if (input) input.value = '';
    }
    const main = parts[0];
    if (main === 'all') {
      state.view = 'all';
    } else if (main === 'quiz') {
      state.view = 'quiz';
    } else if (main.startsWith('q=')) {
      const n = Number(main.slice(2));
      if (n >= 1 && n <= DATA.questions.length) {
        state.view = 'question';
        state.qId = n;
      } else {
        state.view = 'overview';
      }
    } else {
      state.view = 'overview';
    }
  }

  /* ============ Sidebar TOC ============ */
  function buildTocMarkup() {
    const total = DATA.questions.length;
    const done = state.mastered.size;
    const pct = Math.round((done / total) * 100);

    const chaptersHtml = DATA.chapters.map((ch) => {
      const items = DATA.questions.filter((q) => q.chapterIndex === ch.id);
      return `
        <div class="toc-ch-title">${esc(ch.code)} · ${items.length} 题</div>
        <ul class="toc-list">
          ${items.map((q) => {
            const isActive = state.view === 'question' && state.qId === q.id;
            const isDone = state.mastered.has(q.id);
            return `
              <li>
                <button type="button" class="toc-item${isActive ? ' active' : ''}${isDone ? ' done' : ''}" data-go-q="${q.id}">
                  <span class="toc-dot">${isDone ? '✓' : q.id}</span>
                  <span class="toc-item-label">${esc(q.title)}</span>
                </button>
              </li>`;
          }).join('')}
        </ul>`;
    }).join('');

    return `
      <div class="prog-card">
        <div class="prog-row">
          <span>复习进度</span>
          <b>${done} / ${total} 题（${pct}%）</b>
        </div>
        <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
      </div>
      <button type="button" class="toc-special${state.view === 'overview' ? ' active' : ''}" data-go-view="overview">
        <span>核心考点速查总表</span>
        <span style="font-size:11px;opacity:0.75">${total} 行</span>
      </button>
      <button type="button" class="toc-special${state.view === 'all' ? ' active' : ''}" data-go-view="all">
        <span>全部知识点（一键复制）</span>
        <span style="font-size:11px;opacity:0.75">汇总</span>
      </button>
      ${chaptersHtml}`;
  }

  function bindTocEvents(container) {
    container.querySelectorAll('[data-go-q]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('question', Number(btn.getAttribute('data-go-q'))));
    });
    container.querySelectorAll('[data-go-view]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-go-view')));
    });
  }

  function renderSidebars() {
    const html = buildTocMarkup();
    const side = $('sideSticky');
    const mob = $('mobileTocBody');
    if (side) {
      side.innerHTML = html;
      bindTocEvents(side);
    }
    if (mob) {
      mob.innerHTML = html;
      bindTocEvents(mob);
    }
    $('topOverviewBtn').classList.toggle('active', state.view === 'overview');
    $('topAllBtn').classList.toggle('active', state.view === 'all');
    const mobLabel = $('mobileTocLabel');
    if (mobLabel) {
      mobLabel.textContent =
        state.view === 'overview'
          ? '核心考点速查总表'
          : state.view === 'all'
            ? '全部知识点汇总'
            : `第 ${state.qId} 题 / ${DATA.questions.length}`;
    }
  }

  /* ============ View 1: Single Question Page ============ */
  function formatQuestionPlain(q) {
    const ch = getChapter(q.chapterIndex);
    const ans = q.answers.map((a, i) => `${i + 1}. ${a}`).join('\n');
    return `【${ch.code} · 第 ${q.id} 题】${q.title}\n材料要点：${q.material}\n设问：${q.prompt}\n答案要点：\n${ans}${q.tip ? `\n提示：${q.tip}` : ''}`;
  }

  function formatAnswerOnly(q) {
    return q.answers.map((a, i) => `${i + 1}. ${a}`).join('\n');
  }

  function buildAllQaText(questions, format = 'plain') {
    const isMd = format === 'md';
    const tb = DATA.textbook;
    const header = isMd
      ? `# ${DATA.title}\n\n> 配套教材：${tb.title} · ${tb.publisher}（ISBN ${tb.isbn}）\n`
      : `${DATA.title}\n配套教材：${tb.title} · ${tb.publisher}（ISBN ${tb.isbn}）\n`;

    const grouped = new Map();
    questions.forEach((q) => {
      if (!grouped.has(q.chapterIndex)) grouped.set(q.chapterIndex, []);
      grouped.get(q.chapterIndex).push(q);
    });

    const parts = [header];
    for (const [chIdx, list] of grouped.entries()) {
      const ch = getChapter(chIdx);
      parts.push(isMd ? `## ${ch.name}\n` : `【${ch.name}】`);
      list.forEach((q) => {
        if (isMd) {
          parts.push(`### 第 ${q.id} 题：${q.title}`);
          parts.push(`- **材料要点**：${q.material}`);
          parts.push(`- **设问**：${q.prompt}`);
          parts.push(`- **答案要点**：`);
          q.answers.forEach((a, i) => parts.push(`  ${i + 1}. ${a}`));
          if (q.tip) parts.push(`- **提示**：${q.tip}`);
          parts.push('');
        } else {
          parts.push(`第 ${q.id} 题：${q.title}`);
          parts.push(`材料要点：${q.material}`);
          parts.push(`设问：${q.prompt}`);
          parts.push(`答案要点：`);
          q.answers.forEach((a, i) => parts.push(`  ${i + 1}. ${a}`));
          if (q.tip) parts.push(`提示：${q.tip}`);
          parts.push('');
        }
      });
    }
    return parts.join('\n').trim();
  }

  function getAssetUrl(relPath) {
    const base = window.SIXIU_ASSET_BASE || '../../';
    return `${base}${relPath}`;
  }

  function renderQuestionView() {
    const q = getQuestion(state.qId);
    const ch = getChapter(q.chapterIndex);
    const hl = state.hlQuery;
    const isDone = state.mastered.has(q.id);
    const isLast = q.id === DATA.questions.length;

    $('crumbCurrent').textContent = `思想政治 · 第 ${q.id} 题`;

    $('mainSheet').innerHTML = `
      <article class="q-card${state.hideAnswers ? ' hide-answers' : ''}" id="qCard">
        <div class="q-meta-row">
          <div class="q-badges">
            <span class="badge-pill badge-ch">${esc(ch.name)}</span>
            <span class="badge-pill badge-num">第 ${q.id} 题 / ${DATA.questions.length}</span>
            ${q.section ? `<span class="section-chip">${esc(q.section)}</span>` : ''}
          </div>
          <div class="q-tools">
            <button type="button" class="mini-btn${state.hideAnswers ? ' active' : ''}" id="qMaskBtn">
              ${state.hideAnswers ? '显示答案' : '遮挡自测'}
            </button>
            <button type="button" class="mini-btn" id="qCopyAnsBtn">仅复制答案</button>
            <button type="button" class="mini-btn" id="qCopyQaBtn">复制题目和答案</button>
          </div>
        </div>

        <h1 class="q-title">${highlightHtml(q.title, hl)}</h1>

        ${q.materialImage ? `
        <section class="q-block q-mat-photo-block" id="qMatPhotoBlock">
          <div class="q-mat-head">
            <h2 class="q-block-title material">完整材料原文（原图，点击放大）</h2>
            <button type="button" class="mini-btn" id="qToggleMatImgBtn">收起原图</button>
          </div>
          <div class="q-material-img-wrap" id="qMatImgWrap">
            <img class="q-material-img" id="qMatImg" loading="lazy" src="${esc(getAssetUrl(q.materialImage))}" alt="第 ${q.id} 题完整材料原图" title="点击放大查看完整材料原图" />
            ${state.hideAnswers ? '<p class="q-mat-mask-note">当前处于「遮挡自测」模式，原图包含答案已模糊处理；点击图片可放大查看。</p>' : ''}
          </div>
        </section>` : ''}

        <section class="q-block">
          <h2 class="q-block-title material">材料要点</h2>
          <div class="q-material-box">${highlightHtml(q.material, hl)}</div>
        </section>

        <section class="q-block">
          <h2 class="q-block-title prompt">设问</h2>
          <div class="q-prompt-box">${highlightHtml(q.prompt, hl)}</div>
        </section>

        <section class="q-block">
          <h2 class="q-block-title">答案要点</h2>
          <div class="answer-list">
            ${q.answers.map((a, idx) => `
              <div class="answer-item" data-reveal-item>
                <span class="answer-num">${idx + 1}</span>
                <div class="answer-text">${highlightHtml(a, hl)}</div>
              </div>`).join('')}
          </div>
          <p class="hide-hint">点击任意一条模糊的答案即可单独揭晓。</p>
          ${q.tip ? `<div class="q-tip"><b>提示：</b>${highlightHtml(q.tip, hl)}</div>` : ''}
        </section>

        <div class="kw-row" aria-label="核心关键词">
          ${q.keywords.map((kw) => `<button type="button" class="kw-chip" data-kw="${esc(kw)}"># ${esc(kw)}</button>`).join('')}
        </div>
      </article>

      <nav class="q-nav-bar" aria-label="上一题与下一题">
        <button type="button" class="nav-pill" id="prevQBtn" ${q.id <= 1 ? 'disabled' : ''}>← 上一题</button>
        <button type="button" class="nav-pill${isDone ? ' mastered' : ''}" id="toggleDoneBtn">
          ${isDone ? '✓ 已掌握（点击取消）' : '标记已掌握'}
        </button>
        <button type="button" class="nav-pill primary" id="nextQBtn">
          ${isLast ? '查看全部知识点 →' : '下一题 →'}
        </button>
      </nav>`;

    $('qCopyQaBtn').addEventListener('click', () => copyText(formatQuestionPlain(q), `已复制第 ${q.id} 题题目和答案`));
    $('qCopyAnsBtn').addEventListener('click', () => copyText(formatAnswerOnly(q), `已复制第 ${q.id} 题答案要点`));
    $('qMaskBtn').addEventListener('click', toggleMaskAnswers);
    $('prevQBtn').addEventListener('click', () => {
      if (q.id > 1) navigate('question', q.id - 1);
    });
    $('nextQBtn').addEventListener('click', () => {
      if (isLast) navigate('all');
      else navigate('question', q.id + 1);
    });
    $('toggleDoneBtn').addEventListener('click', () => {
      if (state.mastered.has(q.id)) {
        state.mastered.delete(q.id);
        showToast(`已取消第 ${q.id} 题标记`);
      } else {
        state.mastered.add(q.id);
        showToast(`第 ${q.id} 题已标记为掌握`);
      }
      saveMastered();
      renderSidebars();
      renderQuestionView();
      updateInpageMatches();
    });

    $('mainSheet').querySelectorAll('[data-reveal-item]').forEach((el) => {
      el.addEventListener('click', () => {
        if (state.hideAnswers) el.classList.toggle('revealed');
      });
    });
    $('mainSheet').querySelectorAll('[data-kw]').forEach((btn) => {
      btn.addEventListener('click', () => runSearch(btn.getAttribute('data-kw'), true));
    });

    const toggleMatBtn = $('qToggleMatImgBtn');
    const matWrap = $('qMatImgWrap');
    const matImg = $('qMatImg');
    if (toggleMatBtn && matWrap) {
      toggleMatBtn.addEventListener('click', () => {
        const hidden = matWrap.classList.toggle('is-collapsed');
        toggleMatBtn.textContent = hidden ? '展开原图' : '收起原图';
      });
    }
    if (matImg) {
      matImg.addEventListener('click', () => openMaterialLightbox(matImg.src, matImg.alt));
    }
  }

  function openMaterialLightbox(src, alt) {
    let lb = $('sixiuLightbox');
    if (!lb) {
      lb = document.createElement('div');
      lb.id = 'sixiuLightbox';
      lb.className = 'q-lightbox';
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-label', '原图放大预览');
      lb.innerHTML = '<button type="button" class="q-lightbox-close" aria-label="关闭">×</button><img id="sixiuLightboxImg" src="" alt="" />';
      document.body.appendChild(lb);
      lb.addEventListener('click', (e) => {
        if (e.target === lb || e.target.closest('.q-lightbox-close')) lb.classList.remove('open');
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && lb.classList.contains('open')) lb.classList.remove('open');
      });
    }
    const img = $('sixiuLightboxImg');
    if (img) { img.src = src; img.alt = alt || '材料原图'; }
    lb.classList.add('open');
  }

  /* ============ View 2: Overview Table ============ */
  function renderOverviewView() {
    const hl = state.hlQuery;
    $('crumbCurrent').textContent = '思想政治';

    const rowsHtml = DATA.questions.map((q) => {
      const ch = getChapter(q.chapterIndex);
      const isDone = state.mastered.has(q.id);
      return `
        <tr data-jump-q="${q.id}">
          <td style="white-space:nowrap">${esc(ch.code)}</td>
          <td style="white-space:nowrap"><span class="row-done-dot${isDone ? ' on' : ''}"></span><b>${q.id}</b></td>
          <td>${highlightHtml(q.caseShort, hl)}</td>
          <td>${highlightHtml(q.summaryPoint, hl)}</td>
        </tr>`;
    }).join('');

    const coverUrl = getAssetUrl(DATA.textbook.cover);
    $('mainSheet').innerHTML = `
      <section class="sheet-card">
        <div class="ov-hero">
          <img class="ov-book-cover" src="${esc(coverUrl)}" alt="${esc(DATA.textbook.title)}封面" />
          <div class="ov-hero-body">
            <h1 class="sheet-title">${esc(DATA.title)}</h1>
            <p class="ov-book-meta">
              配套教材：<b>${esc(DATA.textbook.title)}</b> · ${esc(DATA.textbook.publisher)} · ${esc(DATA.textbook.edition)} · ISBN <code>${esc(DATA.textbook.isbn)}</code>
            </p>
            <div class="q-tools" style="flex-wrap:wrap">
              <button type="button" class="copy-primary" id="ovStartBtn">从第 1 题开始 →</button>
              <button type="button" class="copy-secondary" id="ovQuizBtn">随机抽题自测</button>
              <button type="button" class="copy-secondary" id="ovCopyAllQaBtn">一键复制全部题目和答案</button>
              <button type="button" class="copy-secondary" id="ovAllBtn">全部知识点汇总</button>
            </div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="overview-table">
            <thead>
              <tr>
                <th>章节</th>
                <th>题号</th>
                <th>典型案例 / 材料</th>
                <th>核心考点与关键词</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </section>`;

    $('ovStartBtn').addEventListener('click', () => navigate('question', 1));
    $('ovQuizBtn').addEventListener('click', () => navigate('quiz'));
    $('ovCopyAllQaBtn').addEventListener('click', () => copyText(buildAllQaText(DATA.questions, 'plain'), `已复制全部 ${DATA.questions.length} 题题目和答案`));
    $('ovAllBtn').addEventListener('click', () => navigate('all'));
    $('mainSheet').querySelectorAll('[data-jump-q]').forEach((tr) => {
      tr.addEventListener('click', () => navigate('question', Number(tr.getAttribute('data-jump-q'))));
    });
  }

  /* ============ View 3: All Knowledge Points (Easy Copy) ============ */
  function getExportQuestions() {
    return state.allChapter === -1
      ? DATA.questions
      : DATA.questions.filter((q) => q.chapterIndex === state.allChapter);
  }

  function buildExportText(format) {
    const qs = getExportQuestions();
    const isFull = state.allMode === 'full';
    const isMd = format === 'md';
    const lines = [];

    if (isMd) {
      lines.push(`# ${DATA.title}${isFull ? '（完整答案版）' : '（精简考点版）'}`, '');
    } else {
      lines.push(`${DATA.title}${isFull ? '（完整答案版）' : '（精简考点版）'}`, '');
    }

    const grouped = new Map();
    qs.forEach((q) => {
      if (!grouped.has(q.chapterIndex)) grouped.set(q.chapterIndex, []);
      grouped.get(q.chapterIndex).push(q);
    });

    for (const [chIdx, list] of grouped.entries()) {
      const ch = getChapter(chIdx);
      lines.push(isMd ? `## ${ch.name}` : `【${ch.name}】`);
      if (isMd) lines.push('');
      list.forEach((q) => {
        if (!isFull) {
          lines.push(
            isMd
              ? `- **第 ${q.id} 题 · ${q.title}**：${q.summaryPoint}（${q.caseShort}）`
              : `${q.id}. ${q.title}：${q.summaryPoint}（${q.caseShort}）`
          );
        } else {
          lines.push(isMd ? `### 第 ${q.id} 题：${q.title}` : `第 ${q.id} 题：${q.title}`);
          lines.push(isMd ? `- **设问**：${q.prompt}` : `设问：${q.prompt}`);
          lines.push(isMd ? `- **答案要点**：` : `答案要点：`);
          q.answers.forEach((a, i) => {
            lines.push(isMd ? `  ${i + 1}. ${a}` : `  ${i + 1}. ${a}`);
          });
          lines.push('');
        }
      });
      lines.push('');
    }
    return lines.join('\n').trim();
  }

  function renderAllView() {
    const hl = state.hlQuery;
    $('crumbCurrent').textContent = '思想政治 · 全部知识点';
    const qs = getExportQuestions();

    const grouped = new Map();
    qs.forEach((q) => {
      if (!grouped.has(q.chapterIndex)) grouped.set(q.chapterIndex, []);
      grouped.get(q.chapterIndex).push(q);
    });

    const chaptersHtml = [...grouped.entries()].map(([chIdx, list]) => {
      const ch = getChapter(chIdx);
      return `
        <div class="all-chapter-block">
          <div class="all-ch-head">
            <h2>${esc(ch.name)}</h2>
            <button type="button" class="mini-btn" data-copy-ch="${chIdx}">复制本章</button>
          </div>
          ${list.map((q) => `
            <div class="all-q-card">
              <div class="all-q-head">
                <button type="button" class="all-q-title" data-jump-q="${q.id}">第 ${q.id} 题 · ${highlightHtml(q.title, hl)}</button>
                <button type="button" class="mini-btn" data-copy-one="${q.id}">复制题目和答案</button>
              </div>
              ${state.allMode === 'summary'
                ? `<div class="all-q-summary"><b>考点：</b>${highlightHtml(q.summaryPoint, hl)}<br><span style="color:var(--text-3)">案例：${highlightHtml(q.caseShort, hl)}</span></div>`
                : `<div class="all-q-summary" style="margin-bottom:4px"><b>材料要点：</b>${highlightHtml(q.material, hl)}</div>
                   <div class="all-q-summary" style="margin-bottom:4px"><b>设问：</b>${highlightHtml(q.prompt, hl)}</div>
                   <ol class="all-q-answers">${q.answers.map((a) => `<li>${highlightHtml(a, hl)}</li>`).join('')}</ol>`}
            </div>`).join('')}
        </div>`;
    }).join('');

    $('mainSheet').innerHTML = `
      <section class="sheet-card">
        <h1 class="sheet-title">全部知识点汇总（方便复制）</h1>
        <p class="sheet-sub">支持按章筛选，在「精简考点版」和「完整答案版」之间切换，一键复制纯文本或 Markdown。</p>

        <div class="all-toolbar">
          <div class="seg-tabs" role="tablist">
            <button type="button" class="seg-tab${state.allMode === 'summary' ? ' active' : ''}" data-all-mode="summary">精简考点版</button>
            <button type="button" class="seg-tab${state.allMode === 'full' ? ' active' : ''}" data-all-mode="full">完整答案版</button>
          </div>
          <div class="copy-btn-group">
            <button type="button" class="copy-primary" id="copyAllQaBtn">一键复制全部题目和答案</button>
            <button type="button" class="copy-secondary" id="copyAllSummaryBtn">复制精简考点</button>
            <button type="button" class="copy-secondary" id="copyAllMdBtn">复制 Markdown</button>
          </div>
        </div>

        <div class="ch-filter-row">
          <button type="button" class="ch-pill${state.allChapter === -1 ? ' active' : ''}" data-ch-filter="-1">全部章节</button>
          ${DATA.chapters.map((c) => `
            <button type="button" class="ch-pill${state.allChapter === c.id ? ' active' : ''}" data-ch-filter="${c.id}">${esc(c.code)}</button>`).join('')}
        </div>

        ${chaptersHtml}
      </section>`;

    $('copyAllQaBtn').addEventListener('click', () => copyText(buildAllQaText(getExportQuestions(), 'plain'), `已复制 ${getExportQuestions().length} 题题目和答案`));
    $('copyAllSummaryBtn').addEventListener('click', () => {
      const prev = state.allMode;
      state.allMode = 'summary';
      const txt = buildExportText('plain');
      state.allMode = prev;
      copyText(txt, '已复制精简考点汇总');
    });
    $('copyAllMdBtn').addEventListener('click', () => copyText(buildAllQaText(getExportQuestions(), 'md'), `已复制 ${getExportQuestions().length} 题（Markdown）`));

    $('mainSheet').querySelectorAll('[data-all-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.allMode = btn.getAttribute('data-all-mode');
        renderAllView();
        updateInpageMatches();
      });
    });
    $('mainSheet').querySelectorAll('[data-ch-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.allChapter = Number(btn.getAttribute('data-ch-filter'));
        renderAllView();
        updateInpageMatches();
      });
    });
    $('mainSheet').querySelectorAll('[data-jump-q]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('question', Number(btn.getAttribute('data-jump-q'))));
    });
    $('mainSheet').querySelectorAll('[data-copy-one]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = getQuestion(Number(btn.getAttribute('data-copy-one')));
        copyText(formatQuestionPlain(q), `已复制第 ${q.id} 题题目和答案`);
      });
    });
    $('mainSheet').querySelectorAll('[data-copy-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chIdx = Number(btn.getAttribute('data-copy-ch'));
        const list = DATA.questions.filter((q) => q.chapterIndex === chIdx);
        copyText(buildAllQaText(list, 'plain'), `已复制${getChapter(chIdx).code}全部题目和答案`);
      });
    });
  }

  /* ============ Right Rail Search ============ */
  function runSearch(rawQuery, focusInput = false) {
    state.query = rawQuery;
    state.hlQuery = rawQuery.trim();
    state.hlIndex = -1;
    const input = $('railSearchInput');
    if (input && input.value !== rawQuery) input.value = rawQuery;
    if (focusInput && input) input.focus();

    renderSearchResults();
    renderMainOnly();
    updateInpageMatches();
  }

  function renderSearchResults() {
    const q = state.query.trim().toLowerCase();
    const resEl = $('searchResults');
    const countEl = $('searchCount');
    if (!q) {
      resEl.classList.remove('visible');
      resEl.innerHTML = '';
      countEl.textContent = '/';
      return;
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    const matches = DATA.questions.filter((item) => {
      const ch = getChapter(item.chapterIndex);
      const hay = `${ch.name} 第${item.id}题 ${item.title} ${item.caseShort} ${item.summaryPoint} ${item.keywords.join(' ')} ${item.material} ${item.prompt} ${item.answers.join(' ')}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });

    countEl.textContent = `${matches.length} 题`;
    resEl.classList.add('visible');

    if (!matches.length) {
      resEl.innerHTML = `<div style="font-size:12px;color:var(--text-3);padding:8px 4px">没有找到匹配 “${esc(state.query)}” 的题目或知识点。</div>`;
      return;
    }

    resEl.innerHTML = matches.map((m) => `
      <button type="button" class="sr-item" data-sr-q="${m.id}">
        <span class="sr-title">第 ${m.id} 题 · ${highlightHtml(m.title, state.query)}</span>
        <span class="sr-snippet">${highlightHtml(m.summaryPoint, state.query)}</span>
      </button>`).join('');

    resEl.querySelectorAll('[data-sr-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate('question', Number(btn.getAttribute('data-sr-q')), state.query.trim());
      });
    });
  }

  /* ============ View 4: Random Quiz & Self-Assessment ============ */
  function shuffleArr(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function startQuiz(ids) {
    if (!ids.length) {
      showToast('没有符合条件的题目');
      return;
    }
    state.quizIds = shuffleArr(ids);
    state.quizIdx = 0;
    state.quizRevealed = false;
    state.quizResults = {};
    renderQuizView();
  }

  function renderQuizView() {
    $('crumbCurrent').textContent = '随机抽题自测';
    const allIds = DATA.questions.map((q) => q.id);
    const unmasteredIds = allIds.filter((id) => !state.mastered.has(id));

    if (!state.quizIds.length) {
      $('mainSheet').innerHTML = `
        <section class="sheet-card quiz-card">
          <h1 class="sheet-title">随机抽题自测</h1>
          <p class="ov-book-meta">默认遮挡答案，先想要点再点击揭晓；自评结果会同步更新「已掌握」进度。</p>
          <div class="quiz-mode-bar">
            <button type="button" class="copy-primary" id="qz5Btn">随机 5 题</button>
            <button type="button" class="copy-secondary" id="qz10Btn">随机 10 题</button>
            <button type="button" class="copy-secondary" id="qzUnBtn" ${unmasteredIds.length ? '' : 'disabled'}>仅测未掌握（${unmasteredIds.length} 题）</button>
            <button type="button" class="copy-secondary" id="qzAllBtn">全部 ${allIds.length} 题乱序</button>
          </div>
          <div class="quiz-sync-note">
            当前已掌握 <b>${state.mastered.size} / ${allIds.length}</b> 题。可通过右侧「导出进度 / 导入进度」短码在手机与电脑之间同步。
          </div>
        </section>`;
      $('qz5Btn').addEventListener('click', () => startQuiz(shuffleArr(allIds).slice(0, 5)));
      $('qz10Btn').addEventListener('click', () => startQuiz(shuffleArr(allIds).slice(0, 10)));
      $('qzUnBtn').addEventListener('click', () => startQuiz(unmasteredIds));
      $('qzAllBtn').addEventListener('click', () => startQuiz(allIds));
      return;
    }

    if (state.quizIdx >= state.quizIds.length) {
      const good = [];
      const weak = [];
      state.quizIds.forEach((id) => {
        if (state.quizResults[id] === 'good') good.push(id);
        else weak.push(id);
      });
      $('mainSheet').innerHTML = `
        <section class="sheet-card quiz-card">
          <h1 class="sheet-title">本轮自测完成</h1>
          <div class="quiz-summary">
            <div class="quiz-stat"><b>${state.quizIds.length}</b><span>本轮题数</span></div>
            <div class="quiz-stat ok"><b>${good.length}</b><span>已掌握</span></div>
            <div class="quiz-stat warn"><b>${weak.length}</b><span>需加强 / 薄弱</span></div>
          </div>
          ${weak.length ? `
            <h2 class="q-block-title" style="margin-top:16px">薄弱题清单（点击直达精读）</h2>
            <div class="weak-list">
              ${weak.map((id) => {
                const q = getQuestion(id);
                const label = state.quizResults[id] === 'fuzzy' ? '模糊' : '不会';
                return `<button type="button" class="weak-item" data-weak-q="${id}">
                  <span class="weak-tag ${esc(state.quizResults[id] || 'bad')}">${label}</span>
                  <span>第 ${id} 题 · ${esc(q.title)}</span>
                </button>`;
              }).join('')}
            </div>` : '<p class="ov-book-meta" style="margin-top:12px">全部掌握，考前保持节奏！</p>'}
          <div class="quiz-mode-bar" style="margin-top:18px">
            ${weak.length ? '<button type="button" class="copy-primary" id="qzRetryWeakBtn">只重测薄弱题</button>' : ''}
            <button type="button" class="copy-secondary" id="qzNewBtn">再来一轮</button>
            <button type="button" class="copy-secondary" id="qzBackBtn">返回总览</button>
          </div>
        </section>`;
      const retryWeak = $('qzRetryWeakBtn');
      if (retryWeak) retryWeak.addEventListener('click', () => startQuiz(weak));
      $('qzNewBtn').addEventListener('click', () => { state.quizIds = []; renderQuizView(); });
      $('qzBackBtn').addEventListener('click', () => navigate('overview'));
      $('mainSheet').querySelectorAll('[data-weak-q]').forEach((btn) => {
        btn.addEventListener('click', () => navigate('question', Number(btn.getAttribute('data-weak-q'))));
      });
      return;
    }

    const q = getQuestion(state.quizIds[state.quizIdx]);
    const ch = getChapter(q.chapterIndex);
    $('mainSheet').innerHTML = `
      <article class="q-card quiz-card">
        <div class="q-header-row">
          <div class="q-badges">
            <span class="badge-pill badge-ch">${esc(ch.name)}</span>
            <span class="badge-pill badge-num">自测 ${state.quizIdx + 1} / ${state.quizIds.length} · 原第 ${q.id} 题</span>
          </div>
          <button type="button" class="mini-btn" id="qzExitBtn">结束本轮</button>
        </div>
        <h1 class="q-title">${esc(q.title)}</h1>
        <section class="q-block">
          <h2 class="q-block-title material">材料要点</h2>
          <div class="q-material-box">${esc(q.material)}</div>
        </section>
        <section class="q-block">
          <h2 class="q-block-title prompt">设问</h2>
          <div class="q-prompt-box">${esc(q.prompt)}</div>
        </section>
        ${state.quizRevealed ? `
          <section class="q-block">
            <h2 class="q-block-title">答案要点</h2>
            <div class="answer-list">
              ${q.answers.map((a, idx) => `<div class="answer-item revealed"><span class="answer-num">${idx + 1}</span><div class="answer-text">${esc(a)}</div></div>`).join('')}
            </div>
            ${q.tip ? `<div class="q-tip"><b>提示：</b>${esc(q.tip)}</div>` : ''}
          </section>
          <div class="quiz-rate-row">
            <button type="button" class="rate-btn bad" data-rate="bad">不会 ✗</button>
            <button type="button" class="rate-btn fuzzy" data-rate="fuzzy">有点模糊 ~</button>
            <button type="button" class="rate-btn good" data-rate="good">已掌握 ✓</button>
          </div>` : `
          <div class="quiz-reveal-wrap">
            <button type="button" class="copy-primary" id="qzRevealBtn">揭晓答案</button>
          </div>`}
      </article>`;

    $('qzExitBtn').addEventListener('click', () => { state.quizIds = []; renderQuizView(); });
    const revBtn = $('qzRevealBtn');
    if (revBtn) revBtn.addEventListener('click', () => { state.quizRevealed = true; renderQuizView(); });
    $('mainSheet').querySelectorAll('[data-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rate = btn.getAttribute('data-rate');
        state.quizResults[q.id] = rate;
        if (rate === 'good') state.mastered.add(q.id);
        else if (rate === 'bad') state.mastered.delete(q.id);
        saveMastered();
        renderSidebars();
        state.quizIdx += 1;
        state.quizRevealed = false;
        renderQuizView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  function exportProgressCode() {
    const ids = [...state.mastered].sort((a, b) => a - b);
    const code = `SIXIU-V1:${ids.join(',')}`;
    copyText(code, `已复制进度短码（${ids.length} 题已掌握）`);
  }

  function importProgressCode() {
    const raw = window.prompt('粘贴之前导出的进度短码（格式如 SIXIU-V1:1,2,5）：');
    if (!raw) return;
    const m = raw.trim().match(/^SIXIU-V1:([0-9,\s]*)$/i);
    if (!m) {
      showToast('短码格式不正确');
      return;
    }
    const maxId = DATA.questions.length;
    const parsed = m[1]
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= maxId);
    state.mastered = new Set(parsed);
    saveMastered();
    renderAll();
    showToast(`已导入 ${state.mastered.size} 题掌握进度`);
  }

  function renderMainOnly() {
    if (state.view === 'overview') renderOverviewView();
    else if (state.view === 'all') renderAllView();
    else if (state.view === 'quiz') renderQuizView();
    else renderQuestionView();
  }

  function renderAll() {
    renderSidebars();
    renderMainOnly();
    renderSearchResults();
    updateInpageMatches();
  }

  function toggleMaskAnswers() {
    state.hideAnswers = !state.hideAnswers;
    const btn = $('railMaskBtn');
    if (btn) btn.textContent = `遮挡答案自测：${state.hideAnswers ? '开' : '关'}`;
    if (state.view === 'question') {
      renderQuestionView();
      updateInpageMatches();
    }
    showToast(state.hideAnswers ? '已开启遮挡自测（点击答案可单独揭晓）' : '已显示全部答案');
  }

  /* ============ Init ============ */
  function init() {
    applyTheme(document.documentElement.dataset.theme || 'light', false);
    parseHash();
    renderAll();

    // Hot keyword chips
    $('hotKws').innerHTML = DATA.hotKeywords.map((kw) => `<button type="button" class="hot-kw" data-hot="${esc(kw)}">${esc(kw)}</button>`).join('');
    $('hotKws').querySelectorAll('[data-hot]').forEach((btn) => {
      btn.addEventListener('click', () => runSearch(btn.getAttribute('data-hot'), false));
    });

    // Topbar buttons
    $('themeBtn').addEventListener('click', toggleTheme);
    $('topOverviewBtn').addEventListener('click', () => navigate('overview'));
    $('topAllBtn').addEventListener('click', () => navigate('all'));

    // Right rail tools
    $('railCopyAllQaBtn').addEventListener('click', () => copyText(buildAllQaText(DATA.questions, 'plain'), `已复制全部 ${DATA.questions.length} 题题目和答案`));
    const qzBtn = $('railQuizBtn');
    if (qzBtn) qzBtn.addEventListener('click', () => { state.quizIds = []; navigate('quiz'); });
    $('railAllBtn').addEventListener('click', () => navigate('all'));
    $('railMaskBtn').addEventListener('click', toggleMaskAnswers);
    const expBtn = $('railExportProgBtn');
    if (expBtn) expBtn.addEventListener('click', exportProgressCode);
    const impBtn = $('railImportProgBtn');
    if (impBtn) impBtn.addEventListener('click', importProgressCode);
    $('railResetBtn').addEventListener('click', () => {
      state.mastered.clear();
      saveMastered();
      renderAll();
      showToast('已重置复习进度');
    });

    // Search input & in-page highlight jump
    $('railSearchInput').addEventListener('input', (e) => runSearch(e.target.value, false));
    $('hlPrevBtn').addEventListener('click', () => stepHighlight(-1));
    $('hlNextBtn').addEventListener('click', () => stepHighlight(1));

    // Hash change
    window.addEventListener('hashchange', () => {
      parseHash();
      renderAll();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      const isTyping = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('railSearchInput').focus();
        return;
      }
      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        $('railSearchInput').focus();
        return;
      }
      if (e.key === 'Escape' && isTyping && t === $('railSearchInput')) {
        runSearch('', false);
        t.blur();
        return;
      }
      if (e.key.toLowerCase() === 't' && !isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
        toggleTheme();
        return;
      }
      if (!isTyping && state.view === 'question') {
        if (e.key === 'ArrowLeft' && state.qId > 1) navigate('question', state.qId - 1);
        if (e.key === 'ArrowRight' && state.qId < DATA.questions.length) navigate('question', state.qId + 1);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
