(() => {
  'use strict';

  const DATA = window.SIXIU_DATA;
  if (!DATA || !Array.isArray(DATA.questions)) return;
  const MCQ = window.SIXIU_MCQ_DATA || null;

  const THEME_KEY = 'pyxcn_theme';
  const STORAGE_KEY = DATA.storageKey || 'pyxcn_sixiu_mastered_v1';
  const MCQ_WRONG_KEY = (MCQ && MCQ.storageWrongKey) || 'pyxcn_sixiu_mcq_wrong_v1';
  const MCQ_STATE_KEY = 'pyxcn_sixiu_mcq_state_v1';
  const MCQ_AUTONEXT_KEY = 'pyxcn_sixiu_mcq_autonext_v1';
  const SYNC_CODE_KEY = 'pyxcn_sixiu_sync_code_v1';
  const SYNC_CODE_RE = /^[A-Z0-9_-]{4,32}$/;
  let mcqAutoTimer = null;
  let syncPushTimer = null;

  function loadSyncCode() {
    try {
      const v = String(localStorage.getItem(SYNC_CODE_KEY) || '').trim().toUpperCase();
      return SYNC_CODE_RE.test(v) ? v : '';
    } catch (_) {
      return '';
    }
  }

  function saveSyncCode(code) {
    try {
      if (code) localStorage.setItem(SYNC_CODE_KEY, code);
      else localStorage.removeItem(SYNC_CODE_KEY);
    } catch (_) { /* ignore */ }
  }

  function loadMcqState() {
    try {
      const raw = localStorage.getItem(MCQ_STATE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return null;
      const picked = {};
      if (obj.picked && typeof obj.picked === 'object' && !Array.isArray(obj.picked)) {
        const validIds = MCQ ? new Set(MCQ.questions.map((q) => String(q.id))) : null;
        for (const [k, v] of Object.entries(obj.picked)) {
          if (typeof v !== 'string' || !v.trim()) continue;
          if (!validIds || validIds.has(k)) picked[k] = v.trim();
        }
      }
      const allowedTypes = new Set(['all', '单选题', '多选题', '判断题']);
      const chapter = Number.isInteger(obj.chapter) && obj.chapter >= -2 && obj.chapter <= 6 ? obj.chapter : -1;
      const type = allowedTypes.has(obj.type) ? obj.type : 'all';
      const shuffle = Boolean(obj.shuffle);
      const idx = Number.isInteger(obj.idx) && obj.idx >= 0 ? obj.idx : 0;
      const validIdsNum = MCQ ? new Set(MCQ.questions.map((q) => q.id)) : null;
      const order = Array.isArray(obj.order)
        ? obj.order.filter((id) => Number.isInteger(id) && (!validIdsNum || validIdsNum.has(id)))
        : [];
      const updatedAt = Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0;
      return { picked, chapter, type, shuffle, idx, order, updatedAt };
    } catch (_) {
      return null;
    }
  }

  function saveMcqState(triggerSync = true) {
    state.localUpdatedAt = Date.now();
    try {
      localStorage.setItem(MCQ_STATE_KEY, JSON.stringify({
        picked: state.mcqPicked,
        chapter: state.mcqChapter,
        type: state.mcqType,
        shuffle: state.mcqShuffle,
        idx: state.mcqIdx,
        order: state.mcqOrder,
        updatedAt: state.localUpdatedAt,
      }));
    } catch (_) { /* ignore */ }
    if (triggerSync) scheduleCloudPush();
  }

  function exportSyncPayload() {
    return {
      updatedAt: state.localUpdatedAt || Date.now(),
      mastered: [...state.mastered],
      mcqPicked: state.mcqPicked,
      mcqWrong: [...state.mcqWrong],
      mcqChapter: state.mcqChapter,
      mcqType: state.mcqType,
      mcqShuffle: state.mcqShuffle,
      mcqIdx: state.mcqIdx,
    };
  }

  function formatSyncTime(ts) {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch (_) {
      return '';
    }
  }

  function getSyncStatusText() {
    if (!state.syncCode) return '未开启';
    if (state.syncStatus === 'syncing') return '同步中…';
    if (state.syncStatus === 'err') return '同步失败';
    if (state.syncStatus === 'ok') {
      const t = formatSyncTime(state.syncLastAt);
      return t ? `已云同步 ${t}` : '已云同步';
    }
    return '已绑定';
  }

  function buildSyncStripHtml(compactIdPrefix) {
    const inpId = `${compactIdPrefix}SyncInput`;
    if (!state.syncCode) {
      return `
        <div class="sync-strip" data-sync-box>
          <span class="sync-label">多设备同步</span>
          <input type="text" id="${inpId}" class="sync-input" maxlength="32" placeholder="输入4-32位同步码（如 PYX2026）" autocomplete="off" />
          <div class="sync-btns">
            <button type="button" class="mini-btn" data-sync-bind="${inpId}">绑定</button>
            <button type="button" class="mini-btn" data-sync-gen>随机码</button>
          </div>
        </div>`;
    }
    const dotCls = state.syncStatus === 'ok' ? 'ok' : state.syncStatus === 'err' ? 'err' : state.syncStatus === 'syncing' ? 'busy' : '';
    return `
      <div class="sync-strip is-bound" data-sync-box>
        <span class="sync-status-line">
          <i class="sync-dot ${dotCls}" aria-hidden="true"></i>
          <b>${esc(state.syncCode)}</b>
          <span class="sync-meta">${esc(getSyncStatusText())}</span>
        </span>
        <div class="sync-btns">
          <button type="button" class="mini-btn" data-sync-now>立即同步</button>
          <button type="button" class="mini-btn" data-sync-unbind>解绑</button>
        </div>
      </div>`;
  }

  function renderRailSyncBox() {
    const el = $('railSyncArea');
    if (!el) return;
    el.innerHTML = buildSyncStripHtml('rail');
    bindSyncEvents(el);
  }

  function applyCloudPayload(remote, preferRemoteCursor = false) {
    if (!remote || typeof remote !== 'object') return;
    const remoteTs = Number(remote.updatedAt) || 0;
    const localTs = Number(state.localUpdatedAt) || 0;
    const remoteNewer = remoteTs > localTs;

    // Union mastered material-analysis questions
    if (Array.isArray(remote.mastered)) {
      remote.mastered.forEach((n) => {
        if (Number.isInteger(n)) state.mastered.add(n);
      });
    }

    // Merge mcqPicked (newer side wins on conflict)
    const remotePicked = (remote.mcqPicked && typeof remote.mcqPicked === 'object') ? remote.mcqPicked : {};
    const validIds = MCQ ? new Set(MCQ.questions.map((q) => String(q.id))) : null;
    const mergedPicked = remoteNewer
      ? { ...state.mcqPicked, ...remotePicked }
      : { ...remotePicked, ...state.mcqPicked };
    const cleanPicked = {};
    for (const [k, v] of Object.entries(mergedPicked)) {
      if (typeof v === 'string' && v.trim() && (!validIds || validIds.has(k))) {
        cleanPicked[k] = v.trim();
      }
    }
    state.mcqPicked = cleanPicked;

    // Merge mcqWrong: keep remote wrong unless now answered correctly locally
    const mergedWrong = new Set(state.mcqWrong);
    if (Array.isArray(remote.mcqWrong)) {
      remote.mcqWrong.forEach((id) => {
        if (Number.isInteger(id)) mergedWrong.add(id);
      });
    }
    if (MCQ) {
      MCQ.questions.forEach((q) => {
        const p = state.mcqPicked[String(q.id)];
        if (p) {
          if (p === q.answer) mergedWrong.delete(q.id);
          else mergedWrong.add(q.id);
        }
      });
    }
    state.mcqWrong = mergedWrong;

    // Cursor restore from remote when requested or newer
    if (preferRemoteCursor || remoteNewer) {
      if (Number.isInteger(remote.mcqChapter) && remote.mcqChapter >= -2 && remote.mcqChapter <= 6) {
        state.mcqChapter = remote.mcqChapter;
      }
      if (['all', '单选题', '多选题', '判断题'].includes(remote.mcqType)) {
        state.mcqType = remote.mcqType;
      }
      if (typeof remote.mcqShuffle === 'boolean') {
        state.mcqShuffle = remote.mcqShuffle;
      }
      if (Number.isInteger(remote.mcqIdx) && remote.mcqIdx >= 0) {
        state.mcqIdx = remote.mcqIdx;
      }
      state.mcqOrder = [];
    }

    state.localUpdatedAt = Math.max(localTs, remoteTs, Date.now());
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.mastered])); } catch (_) {}
    try { localStorage.setItem(MCQ_WRONG_KEY, JSON.stringify([...state.mcqWrong])); } catch (_) {}
    saveMcqState(false);
  }

  async function pushToCloud(silent = true) {
    if (!state.syncCode || typeof fetch !== 'function') return false;
    state.syncStatus = 'syncing';
    renderRailSyncBox();
    try {
      const res = await fetch('/api/sixiu-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sync-Code': state.syncCode,
        },
        body: JSON.stringify({ code: state.syncCode, data: exportSyncPayload() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'push failed');
      state.syncStatus = 'ok';
      state.syncLastAt = json.updatedAt || Date.now();
      state.localUpdatedAt = state.syncLastAt;
      renderRailSyncBox();
      if (!silent) showToast('进度已同步到云端');
      return true;
    } catch (_) {
      state.syncStatus = 'err';
      renderRailSyncBox();
      if (!silent) showToast('云端同步失败，进度已保存在本机');
      return false;
    }
  }

  function scheduleCloudPush() {
    if (!state.syncCode) return;
    if (syncPushTimer) clearTimeout(syncPushTimer);
    syncPushTimer = setTimeout(() => {
      syncPushTimer = null;
      pushToCloud(true);
    }, 1200);
  }

  async function pullFromCloud(code, silent = false, preferRemoteCursor = false) {
    const clean = String(code || '').trim().toUpperCase();
    if (!SYNC_CODE_RE.test(clean) || typeof fetch !== 'function') {
      if (!silent) showToast('同步码需为 4–32 位字母、数字、下划线或连字符');
      return false;
    }
    state.syncStatus = 'syncing';
    renderRailSyncBox();
    try {
      const res = await fetch(`/api/sixiu-sync?code=${encodeURIComponent(clean)}`, {
        headers: { 'X-Sync-Code': clean, 'Cache-Control': 'no-cache' },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'pull failed');
      if (json.exists && json.data) {
        applyCloudPayload(json.data, preferRemoteCursor);
        state.syncStatus = 'ok';
        state.syncLastAt = Date.now();
        renderAll();
        renderRailSyncBox();
        if (!silent) showToast(`已同步进度（已做 ${Object.keys(state.mcqPicked).length} 题 · 已掌握 ${state.mastered.size} 题）`);
        // Push back merged union if local had additional answers
        const rCount = Object.keys((json.data && json.data.mcqPicked) || {}).length;
        const lCount = Object.keys(state.mcqPicked).length;
        const rMast = Array.isArray(json.data.mastered) ? json.data.mastered.length : 0;
        if (lCount > rCount || state.mastered.size > rMast) {
          scheduleCloudPush();
        }
      } else {
        // New sync code: push local progress up to initialize
        await pushToCloud(true);
        renderAll();
        if (!silent) showToast(`已绑定新同步码 ${clean}，当前进度已上传`);
      }
      return true;
    } catch (_) {
      state.syncStatus = 'err';
      renderRailSyncBox();
      if (!silent) showToast('连接云同步失败，请检查网络');
      return false;
    }
  }

  function generateSyncCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = 'PX';
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function bindSyncEvents(container) {
    if (!container) return;
    const bindBtn = container.querySelector('[data-sync-bind]');
    if (bindBtn) {
      bindBtn.addEventListener('click', () => {
        const inp = $(bindBtn.getAttribute('data-sync-bind'));
        const code = inp ? inp.value.trim().toUpperCase() : '';
        if (!SYNC_CODE_RE.test(code)) {
          showToast('同步码需为 4–32 位字母、数字、下划线或连字符');
          return;
        }
        state.syncCode = code;
        saveSyncCode(code);
        pullFromCloud(code, false, true);
      });
    }
    const genBtn = container.querySelector('[data-sync-gen]');
    if (genBtn) {
      genBtn.addEventListener('click', () => {
        const code = generateSyncCode();
        state.syncCode = code;
        saveSyncCode(code);
        copyText(code, `已生成并绑定同步码 ${code}（已复制，其他设备输入即可同步）`);
        pushToCloud(true).then(() => {
          if (state.view === 'mcq') renderMcqView();
        });
      });
    }
    const nowBtn = container.querySelector('[data-sync-now]');
    if (nowBtn) {
      nowBtn.addEventListener('click', () => pullFromCloud(state.syncCode, false, false));
    }
    const unbindBtn = container.querySelector('[data-sync-unbind]');
    if (unbindBtn) {
      unbindBtn.addEventListener('click', () => {
        if (syncPushTimer) { clearTimeout(syncPushTimer); syncPushTimer = null; }
        state.syncCode = '';
        state.syncStatus = 'idle';
        state.syncLastAt = 0;
        saveSyncCode('');
        renderRailSyncBox();
        if (state.view === 'mcq') renderMcqView();
        showToast('已解绑云同步（本机进度已保留）');
      });
    }
  }

  function clearMcqAutoTimer() {
    if (mcqAutoTimer) {
      clearTimeout(mcqAutoTimer);
      mcqAutoTimer = null;
    }
  }

  function loadMcqAutoNext() {
    try {
      const v = localStorage.getItem(MCQ_AUTONEXT_KEY);
      return v === '0' ? false : true;
    } catch (_) {
      return true;
    }
  }

  function saveMcqAutoNext() {
    try {
      localStorage.setItem(MCQ_AUTONEXT_KEY, state.mcqAutoNext ? '1' : '0');
    } catch (_) { /* ignore */ }
  }

  function scheduleMcqAutoNext(qId) {
    clearMcqAutoTimer();
    if (!state.mcqAutoNext || state.view !== 'mcq' || state.mcqMode !== 'practice') return;
    if (state.mcqIdx >= state.mcqOrder.length - 1) return;
    mcqAutoTimer = setTimeout(() => {
      mcqAutoTimer = null;
      if (
        state.view === 'mcq' &&
        state.mcqMode === 'practice' &&
        state.mcqOrder[state.mcqIdx] === qId &&
        state.mcqIdx < state.mcqOrder.length - 1
      ) {
        state.mcqIdx += 1;
        state.mcqMultiDraft = new Set();
        saveMcqState(true);
        renderMcqView();
      }
    }, 450);
  }

  function loadMcqWrong() {
    try {
      const raw = localStorage.getItem(MCQ_WRONG_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.filter((n) => Number.isInteger(n)) : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveMcqWrong() {
    try {
      localStorage.setItem(MCQ_WRONG_KEY, JSON.stringify([...state.mcqWrong]));
    } catch (_) { /* ignore */ }
    scheduleCloudPush();
  }

  const state = {
    view: 'overview', // 'overview' | 'question' | 'all' | 'quiz' | 'practice' | 'mcq'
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
    practiceScope: 'all', // 'all' | 'unmastered' | 'wrong' | 'ch:0'..'ch:6'
    practiceQ: null,
    practiceOptions: [],
    practiceSelected: new Set(),
    practiceSubmitted: false,
    practiceOutcome: null,
    practiceStats: { total: 0, perfect: 0, partial: 0, wrong: 0, weakIds: new Set() },
    mcqMode: 'practice', // 'practice' | 'browse'
    mcqChapter: -1, // -1 all, 0..6 chapter, -2 wrong only
    mcqType: 'all', // 'all' | '单选题' | '多选题' | '判断题'
    mcqShuffle: false,
    mcqOrder: [],
    mcqIdx: 0,
    mcqPicked: {}, // { [qId]: 'A' | 'ACD' | '对' | ... }
    mcqMultiDraft: new Set(),
    mcqWrong: new Set(),
    mcqHideAns: false,
    mcqBrowsePage: 1,
    mcqAutoNext: true,
    mcqSearch: '',
    localUpdatedAt: 0,
    syncCode: '',
    syncStatus: 'idle',
    syncLastAt: 0,
  };
  state.mcqWrong = loadMcqWrong();
  state.mcqAutoNext = loadMcqAutoNext();
  state.syncCode = loadSyncCode();
  const savedMcq = loadMcqState();
  if (savedMcq) {
    state.mcqPicked = savedMcq.picked;
    state.mcqChapter = savedMcq.chapter;
    state.mcqType = savedMcq.type;
    state.mcqShuffle = savedMcq.shuffle;
    state.mcqIdx = savedMcq.idx;
    state.mcqOrder = savedMcq.order;
    state.localUpdatedAt = savedMcq.updatedAt;
  }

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
    scheduleCloudPush();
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
    else if (view === 'practice') h = '#practice';
    else if (view === 'mcq') h = '#mcq';
    if (hl && hl.trim()) h += `&hl=${encodeURIComponent(hl.trim())}`;
    return h;
  }

  function navigate(view, qId = state.qId, hl = state.hlQuery) {
    clearMcqAutoTimer();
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
    } else if (main === 'practice') {
      state.view = 'practice';
    } else if (main === 'mcq') {
      state.view = 'mcq';
      const chPart = parts.find((p) => p.startsWith('ch='));
      const idPart = parts.find((p) => p.startsWith('id='));
      if (chPart) {
        const chNum = Number(chPart.slice(3));
        if (Number.isInteger(chNum) && chNum >= -2 && chNum <= 6) {
          state.mcqChapter = chNum;
          state.mcqType = 'all';
          state.mcqSearch = '';
          state.mcqOrder = [];
        }
      }
      if (idPart && MCQ) {
        const mid = Number(idPart.slice(3));
        if (Number.isInteger(mid) && mid >= 1 && mid <= MCQ.questions.length) {
          state.mcqChapter = -1;
          state.mcqType = 'all';
          state.mcqSearch = '';
          state.mcqMode = 'practice';
          state.mcqOrder = MCQ.questions.map((q) => q.id);
          const pos = state.mcqOrder.indexOf(mid);
          if (pos >= 0) state.mcqIdx = pos;
        }
      }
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
      const chMcqs = MCQ ? MCQ.questions.filter((q) => q.chapterIndex === ch.id) : [];
      const chMcqDone = chMcqs.filter((q) => state.mcqPicked[q.id]).length;
      const isChMcqActive = state.view === 'mcq' && state.mcqChapter === ch.id;
      return `
        <div class="toc-ch-title">${esc(ch.code)} · 材料 ${items.length}${chMcqs.length ? ` / 选择 ${chMcqs.length}` : ''}</div>
        <ul class="toc-list">
          ${chMcqs.length ? `
            <li>
              <button type="button" class="toc-item toc-mcq-item${isChMcqActive ? ' active' : ''}" data-go-mcq-ch="${ch.id}">
                <span class="toc-dot toc-dot-mcq">选</span>
                <span class="toc-item-label">本单元选择题（${chMcqDone}/${chMcqs.length} 题）</span>
              </button>
            </li>` : ''}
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
      <button type="button" class="toc-special${state.view === 'practice' ? ' active' : ''}" data-go-view="practice">
        <span>抽题多选练习</span>
        <span style="font-size:11px;opacity:0.75">多选</span>
      </button>
      <button type="button" class="toc-special${state.view === 'mcq' && state.mcqChapter === -1 ? ' active' : ''}" data-go-mcq-all>
        <span>全单元选择题汇总（${MCQ ? MCQ.questions.length : 603} 题）</span>
        <span style="font-size:11px;opacity:0.75">汇总</span>
      </button>
      ${chaptersHtml}`;
  }

  function jumpToMcqQuestion(mcqId, hl = '') {
    const q = getMcqById(mcqId);
    if (!q || !MCQ) return;
    clearMcqAutoTimer();
    state.mcqChapter = -1;
    state.mcqType = 'all';
    state.mcqSearch = '';
    state.mcqMode = 'practice';
    state.mcqShuffle = false;
    state.mcqOrder = MCQ.questions.map((item) => item.id);
    const pos = state.mcqOrder.indexOf(q.id);
    state.mcqIdx = pos >= 0 ? pos : 0;
    state.mcqMultiDraft = new Set();
    saveMcqState(true);
    navigate('mcq', state.qId, hl);
  }

  function bindTocEvents(container) {
    container.querySelectorAll('[data-go-q]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('question', Number(btn.getAttribute('data-go-q'))));
    });
    container.querySelectorAll('[data-go-view]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-go-view')));
    });
    container.querySelectorAll('[data-go-mcq-all]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mcqChapter = -1;
        state.mcqType = 'all';
        state.mcqSearch = '';
        resetMcqSession(true, false);
        navigate('mcq');
      });
    });
    container.querySelectorAll('[data-go-mcq-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mcqChapter = Number(btn.getAttribute('data-go-mcq-ch'));
        state.mcqType = 'all';
        state.mcqSearch = '';
        resetMcqSession(true, false);
        navigate('mcq');
      });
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
    const topPractice = $('topPracticeBtn');
    if (topPractice) topPractice.classList.toggle('active', state.view === 'practice');
    const topMcq = $('topMcqBtn');
    if (topMcq) topMcq.classList.toggle('active', state.view === 'mcq');
    const mobLabel = $('mobileTocLabel');
    if (mobLabel) {
      mobLabel.textContent =
        state.view === 'overview'
          ? '核心考点速查总表'
          : state.view === 'all'
            ? '全部知识点汇总'
            : state.view === 'practice'
              ? '抽题多选练习'
              : state.view === 'mcq'
                ? `全单元客观题库（${MCQ ? MCQ.questions.length : 603} 题）`
                : state.view === 'quiz'
                  ? '随机抽题自测'
                  : `第 ${state.qId} 题 / ${DATA.questions.length}`;
    }
  }

  /* ============ View 1: Single Question Page ============ */
  function formatQuestionPlain(q) {
    const ch = getChapter(q.chapterIndex);
    const ans = q.answers.map((a, i) => `${i + 1}. ${a}`).join('\n');
    return `【${ch.code} · 第 ${q.id} 题】${q.title}\n材料原文：\n${q.material}\n设问：${q.prompt}\n答案要点：\n${ans}${q.tip ? `\n提示：${q.tip}` : ''}`;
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
          parts.push(`- **材料原文**：${q.material.replace(/\n/g, '\n  ')}`);
          parts.push(`- **设问**：${q.prompt}`);
          parts.push(`- **答案要点**：`);
          q.answers.forEach((a, i) => parts.push(`  ${i + 1}. ${a}`));
          if (q.tip) parts.push(`- **提示**：${q.tip}`);
          parts.push('');
        } else {
          parts.push(`第 ${q.id} 题：${q.title}`);
          parts.push(`材料原文：\n${q.material}`);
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

        <section class="q-block">
          <h2 class="q-block-title material">材料原文</h2>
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
              <button type="button" class="copy-secondary" id="ovPracticeBtn">抽题多选练习</button>
              <button type="button" class="copy-secondary" id="ovMcqBtn">全单元选择题库（${MCQ ? MCQ.questions.length : 603} 题）</button>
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
    $('ovPracticeBtn').addEventListener('click', () => navigate('practice'));
    const ovMcq = $('ovMcqBtn');
    if (ovMcq) ovMcq.addEventListener('click', () => navigate('mcq'));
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
                : `<div class="all-q-summary" style="margin-bottom:4px"><b>材料原文：</b>${highlightHtml(q.material, hl)}</div>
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

    const mcqMatches = MCQ
      ? MCQ.questions.filter((item) => {
          const ch = getMcqChapterObj(item.chapterIndex);
          const opts = item.options.map((o) => `${o.label} ${o.text}`).join(' ');
          const hay = `${ch.name} 第${item.id}题 ${item.type} ${item.topic} ${item.stem} ${opts} ${item.answer}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        })
      : [];

    const totalHits = matches.length + mcqMatches.length;
    countEl.textContent = `${totalHits} 题`;
    resEl.classList.add('visible');

    if (!totalHits) {
      resEl.innerHTML = `<div style="font-size:12px;color:var(--text-3);padding:8px 4px">没有找到匹配 “${esc(state.query)}” 的题目或知识点。</div>`;
      return;
    }

    const parts = [];
    if (matches.length) {
      parts.push(`<div class="sr-group-head">材料分析题（${matches.length}）</div>`);
      parts.push(matches.map((m) => `
        <button type="button" class="sr-item" data-sr-q="${m.id}">
          <span class="sr-title">第 ${m.id} 题 · ${highlightHtml(m.title, state.query)}</span>
          <span class="sr-snippet">${highlightHtml(m.summaryPoint, state.query)}</span>
        </button>`).join(''));
    }
    if (mcqMatches.length) {
      parts.push(`<div class="sr-group-head">选择题题库（${mcqMatches.length}）</div>`);
      const shown = mcqMatches.slice(0, 40);
      parts.push(shown.map((m) => {
        const ch = getMcqChapterObj(m.chapterIndex);
        return `
          <button type="button" class="sr-item" data-sr-mcq="${m.id}">
            <span class="sr-title">[${esc(m.type)} · ${esc(ch.code)}] 第 ${m.id} 题 · 答案 ${esc(m.answer)}</span>
            <span class="sr-snippet">${highlightHtml(m.stem, state.query)}</span>
          </button>`;
      }).join(''));
      if (mcqMatches.length > 40) {
        parts.push(`<div style="font-size:11.5px;color:var(--text-3);padding:4px 6px">仅显示前 40 条，可输入更具体关键词缩小范围。</div>`);
      }
    }

    resEl.innerHTML = parts.join('');

    resEl.querySelectorAll('[data-sr-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate('question', Number(btn.getAttribute('data-sr-q')), state.query.trim());
      });
    });
    resEl.querySelectorAll('[data-sr-mcq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        jumpToMcqQuestion(Number(btn.getAttribute('data-sr-mcq')), state.query.trim());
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
          <h2 class="q-block-title material">材料原文</h2>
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

  /* ============ View 5: Multi-Select Random Practice ============ */
  function normalizeOptText(s) {
    return String(s || '')
      .replace(/[\s，。、；：！？“”‘’（）()《》【】\[\],.;:!?'"]/g, '')
      .toLowerCase();
  }

  function isCollidingOption(candNorm, existingNorms) {
    if (!candNorm) return true;
    for (const ex of existingNorms) {
      if (candNorm === ex) return true;
      if (candNorm.length > 12 && ex.length > 12 && candNorm.slice(0, 12) === ex.slice(0, 12)) {
        return true;
      }
    }
    return false;
  }

  function getPracticePool(scope) {
    const all = DATA.questions;
    if (!scope || scope === 'all') return all;
    if (scope === 'unmastered') return all.filter((q) => !state.mastered.has(q.id));
    if (scope === 'wrong') return all.filter((q) => state.practiceStats.weakIds.has(q.id));
    if (scope.startsWith('ch:')) {
      const chIdx = Number(scope.slice(3));
      return all.filter((q) => q.chapterIndex === chIdx);
    }
    return all;
  }

  function drawPracticeQuestion(specificQId = null) {
    let q = null;
    if (specificQId != null) {
      q = getQuestion(specificQId);
    } else {
      const pool = getPracticePool(state.practiceScope);
      if (!pool.length) {
        state.practiceQ = null;
        state.practiceOptions = [];
        state.practiceSelected = new Set();
        state.practiceSubmitted = false;
        state.practiceOutcome = null;
        return null;
      }
      const prevId = state.practiceQ ? state.practiceQ.id : null;
      const candidates = pool.length > 1 && prevId != null ? pool.filter((item) => item.id !== prevId) : pool;
      q = candidates[Math.floor(Math.random() * candidates.length)];
    }

    const correctNorms = [];
    const correctOpts = q.answers.map((text) => {
      correctNorms.push(normalizeOptText(text));
      return {
        text,
        isCorrect: true,
        sourceQId: q.id,
        sourceTitle: q.title,
      };
    });

    const sameChPool = [];
    const otherChPool = [];
    DATA.questions.forEach((other) => {
      if (other.id === q.id) return;
      const bucket = other.chapterIndex === q.chapterIndex ? sameChPool : otherChPool;
      other.answers.forEach((text) => {
        bucket.push({
          text,
          isCorrect: false,
          sourceQId: other.id,
          sourceTitle: other.title,
        });
      });
    });

    const targetDistractors = Math.min(3, Math.max(2, q.answers.length >= 4 ? 3 : 2));
    const chosenDistractors = [];
    const usedNorms = [...correctNorms];

    for (const cand of [...shuffleArr(sameChPool), ...shuffleArr(otherChPool)]) {
      if (chosenDistractors.length >= targetDistractors) break;
      const n = normalizeOptText(cand.text);
      if (isCollidingOption(n, usedNorms)) continue;
      usedNorms.push(n);
      chosenDistractors.push(cand);
    }

    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    state.practiceQ = q;
    state.practiceOptions = shuffleArr([...correctOpts, ...chosenDistractors]).map((opt, idx) => ({
      ...opt,
      idx,
      label: letters[idx] || String(idx + 1),
    }));
    state.practiceSelected = new Set();
    state.practiceSubmitted = false;
    state.practiceOutcome = null;
    return q;
  }

  function gradePracticeSelection() {
    if (!state.practiceQ || state.practiceSubmitted) return false;
    if (!state.practiceSelected.size) {
      showToast('请至少勾选 1 个选项');
      return false;
    }
    let hit = 0;
    let missed = 0;
    let wrongPicked = 0;
    let totalCorrect = 0;
    state.practiceOptions.forEach((opt, idx) => {
      const picked = state.practiceSelected.has(idx);
      if (opt.isCorrect) {
        totalCorrect += 1;
        if (picked) hit += 1;
        else missed += 1;
      } else if (picked) {
        wrongPicked += 1;
      }
    });

    let status = 'wrong';
    if (wrongPicked === 0 && missed === 0) status = 'perfect';
    else if (wrongPicked === 0 && missed > 0) status = 'partial';

    state.practiceSubmitted = true;
    state.practiceOutcome = { status, hit, missed, wrongPicked, totalCorrect };
    state.practiceStats.total += 1;
    if (status === 'perfect') {
      state.practiceStats.perfect += 1;
      state.practiceStats.weakIds.delete(state.practiceQ.id);
    } else if (status === 'partial') {
      state.practiceStats.partial += 1;
      state.practiceStats.weakIds.add(state.practiceQ.id);
    } else {
      state.practiceStats.wrong += 1;
      state.practiceStats.weakIds.add(state.practiceQ.id);
    }
    return true;
  }

  function renderPracticeView() {
    $('crumbCurrent').textContent = '思想政治 · 抽题多选练习';
    const pool = getPracticePool(state.practiceScope);
    if (!state.practiceQ && pool.length) {
      drawPracticeQuestion();
    }

    const stats = state.practiceStats;
    const unmasteredCount = DATA.questions.filter((q) => !state.mastered.has(q.id)).length;
    const scopeOptions = [
      `<option value="all"${state.practiceScope === 'all' ? ' selected' : ''}>全部题目（${DATA.questions.length} 题）</option>`,
      `<option value="unmastered"${state.practiceScope === 'unmastered' ? ' selected' : ''}>仅未掌握（${unmasteredCount} 题）</option>`,
      `<option value="wrong"${state.practiceScope === 'wrong' ? ' selected' : ''}>仅错题/选不全（${stats.weakIds.size} 题）</option>`,
      ...DATA.chapters.map((ch) => {
        const cnt = DATA.questions.filter((q) => q.chapterIndex === ch.id).length;
        const val = `ch:${ch.id}`;
        return `<option value="${val}"${state.practiceScope === val ? ' selected' : ''}>${esc(ch.code)}（${cnt} 题）</option>`;
      }),
    ].join('');

    const barHtml = `
      <div class="prac-bar">
        <div class="prac-scope-wrap">
          <label for="pracScopeSelect" class="prac-scope-label">范围</label>
          <select id="pracScopeSelect" class="prac-select" aria-label="抽题范围">${scopeOptions}</select>
        </div>
        <div class="prac-stats" aria-live="polite">
          <span>已练 <b>${stats.total}</b></span>
          <span class="st-ok">全对 <b>${stats.perfect}</b></span>
          <span class="st-part">选不全 <b>${stats.partial}</b></span>
          <span class="st-err">有错 <b>${stats.wrong}</b></span>
        </div>
        <button type="button" class="mini-btn" id="pracSkipBtn">换一题</button>
      </div>`;

    if (!state.practiceQ || !pool.length) {
      const emptyMsg = state.practiceScope === 'wrong'
        ? '目前还没有错题或选不全记录，先切换回「全部题目」开练吧。'
        : state.practiceScope === 'unmastered'
          ? '太棒了，所有题目均已标记为已掌握！可切换回「全部题目」继续巩固。'
          : '当前筛选范围内没有题目，请切换其他范围。';
      $('mainSheet').innerHTML = `
        <section class="sheet-card prac-card">
          ${barHtml}
          <div class="prac-empty">
            <h1 class="sheet-title">抽题多选练习</h1>
            <p class="ov-book-meta">${emptyMsg}</p>
            <button type="button" class="copy-primary" id="pracResetScopeBtn">切换到全部题目</button>
          </div>
        </section>`;
      $('pracScopeSelect').addEventListener('change', (e) => {
        state.practiceScope = e.target.value;
        drawPracticeQuestion();
        renderPracticeView();
      });
      $('pracSkipBtn').addEventListener('click', () => {
        drawPracticeQuestion();
        renderPracticeView();
      });
      $('pracResetScopeBtn').addEventListener('click', () => {
        state.practiceScope = 'all';
        drawPracticeQuestion();
        renderPracticeView();
      });
      return;
    }

    const q = state.practiceQ;
    const ch = getChapter(q.chapterIndex);
    const out = state.practiceOutcome;
    const isMastered = state.mastered.has(q.id);

    let bannerHtml = '';
    if (state.practiceSubmitted && out) {
      if (out.status === 'perfect') {
        bannerHtml = `<div class="prac-banner perfect" role="status"><b>全对！</b>共选对 ${out.hit} / ${out.totalCorrect} 项</div>`;
      } else if (out.status === 'partial') {
        bannerHtml = `<div class="prac-banner partial" role="status"><b>选不全：</b>选对 ${out.hit} / ${out.totalCorrect} 项，漏选 ${out.missed} 项，无错选</div>`;
      } else {
        bannerHtml = `<div class="prac-banner wrong" role="status"><b>有错：</b>错选 ${out.wrongPicked} 项，漏选 ${out.missed} 项，选对 ${out.hit} / ${out.totalCorrect} 项</div>`;
      }
    }

    const optsHtml = state.practiceOptions.map((opt, idx) => {
      const picked = state.practiceSelected.has(idx);
      const cls = ['prac-opt'];
      let tagHtml = '';
      if (!state.practiceSubmitted) {
        if (picked) cls.push('selected');
      } else if (opt.isCorrect && picked) {
        cls.push('st-hit');
        tagHtml = '<span class="prac-opt-tag hit">✓ 选对</span>';
      } else if (opt.isCorrect && !picked) {
        cls.push('st-miss');
        tagHtml = '<span class="prac-opt-tag miss">○ 漏选 · 正确答案</span>';
      } else if (!opt.isCorrect && picked) {
        cls.push('st-wrong');
        tagHtml = `<span class="prac-opt-tag wrong">✗ 错选 · 来自第 ${opt.sourceQId} 题</span>`;
      } else {
        cls.push('st-dim');
        tagHtml = `<span class="prac-opt-tag dim">干扰项 · 第 ${opt.sourceQId} 题</span>`;
      }
      return `
        <button type="button" class="${cls.join(' ')}" data-prac-opt="${idx}" role="checkbox" aria-checked="${picked ? 'true' : 'false'}"${state.practiceSubmitted ? ' disabled' : ''}>
          <span class="prac-opt-check" aria-hidden="true">${picked ? '✓' : ''}</span>
          <span class="prac-opt-letter">${esc(opt.label)}</span>
          <span class="prac-opt-body">
            <span class="prac-opt-text">${esc(opt.text)}</span>
            ${tagHtml}
          </span>
        </button>`;
    }).join('');

    $('mainSheet').innerHTML = `
      <article class="q-card prac-card">
        ${barHtml}
        <div class="q-meta-row">
          <div class="q-badges">
            <span class="badge-pill badge-ch">${esc(ch.name)}</span>
            <span class="badge-pill badge-num">原第 ${q.id} 题 / ${DATA.questions.length}</span>
            <span class="section-chip">多选抽题</span>
          </div>
          <span class="prac-picked-count">${state.practiceSubmitted ? `共 ${state.practiceOptions.length} 个选项` : `已选 ${state.practiceSelected.size} 项`}</span>
        </div>

        <h1 class="q-title">${esc(q.title)}</h1>

        <section class="q-block">
          <h2 class="q-block-title material">材料原文</h2>
          <div class="q-material-box">${esc(q.material)}</div>
        </section>

        <section class="q-block">
          <h2 class="q-block-title prompt">设问</h2>
          <div class="q-prompt-box">${esc(q.prompt)}</div>
        </section>

        <section class="q-block">
          <div class="prac-opt-head">
            <h2 class="q-block-title">请选择所有正确答案</h2>
            <span class="prac-opt-hint">含干扰项，提交后按「全对 / 选不全 / 有错」判定</span>
          </div>
          <div class="prac-opt-list">${optsHtml}</div>
        </section>

        ${bannerHtml}

        ${state.practiceSubmitted ? `
          <section class="q-block prac-answer-section">
            <h2 class="q-block-title">完整参考答案（分点原文）</h2>
            <div class="answer-list">
              ${q.answers.map((a, idx) => `<div class="answer-item revealed"><span class="answer-num">${idx + 1}</span><div class="answer-text">${esc(a)}</div></div>`).join('')}
            </div>
            ${q.tip ? `<div class="q-tip"><b>提示：</b>${esc(q.tip)}</div>` : ''}
          </section>
          <div class="prac-action-row">
            <button type="button" class="copy-primary" id="pracNextBtn">下一题（随机抽题）</button>
            ${out && out.status === 'perfect' && !isMastered ? '<button type="button" class="copy-secondary" id="pracMasterBtn">标记本题已掌握</button>' : ''}
            <button type="button" class="copy-secondary" id="pracRedoBtn">重做本题</button>
            <button type="button" class="copy-secondary" id="pracDetailBtn">查看本题精读</button>
          </div>
        ` : `
          <div class="prac-action-row">
            <button type="button" class="copy-primary" id="pracSubmitBtn">提交答案</button>
            <button type="button" class="copy-secondary" id="pracClearBtn">重选</button>
          </div>
        `}
      </article>`;

    $('pracScopeSelect').addEventListener('change', (e) => {
      state.practiceScope = e.target.value;
      drawPracticeQuestion();
      renderPracticeView();
    });
    $('pracSkipBtn').addEventListener('click', () => {
      drawPracticeQuestion();
      renderPracticeView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    if (!state.practiceSubmitted) {
      $('mainSheet').querySelectorAll('[data-prac-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-prac-opt'));
          if (state.practiceSelected.has(idx)) state.practiceSelected.delete(idx);
          else state.practiceSelected.add(idx);
          btn.classList.toggle('selected', state.practiceSelected.has(idx));
          btn.setAttribute('aria-checked', state.practiceSelected.has(idx) ? 'true' : 'false');
          const chk = btn.querySelector('.prac-opt-check');
          if (chk) chk.textContent = state.practiceSelected.has(idx) ? '✓' : '';
          const cnt = $('mainSheet').querySelector('.prac-picked-count');
          if (cnt) cnt.textContent = `已选 ${state.practiceSelected.size} 项`;
        });
      });
      $('pracSubmitBtn').addEventListener('click', () => {
        if (gradePracticeSelection()) renderPracticeView();
      });
      $('pracClearBtn').addEventListener('click', () => {
        state.practiceSelected.clear();
        renderPracticeView();
      });
    } else {
      $('pracNextBtn').addEventListener('click', () => {
        drawPracticeQuestion();
        renderPracticeView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      const mBtn = $('pracMasterBtn');
      if (mBtn) {
        mBtn.addEventListener('click', () => {
          state.mastered.add(q.id);
          saveMastered();
          renderSidebars();
          showToast(`已将第 ${q.id} 题标记为已掌握`);
          renderPracticeView();
        });
      }
      $('pracRedoBtn').addEventListener('click', () => {
        state.practiceSelected = new Set();
        state.practiceSubmitted = false;
        state.practiceOutcome = null;
        renderPracticeView();
      });
      $('pracDetailBtn').addEventListener('click', () => navigate('question', q.id));
    }
  }

  /* ============ View 6: All-Unit Objective Bank (Single, Multi, True/False) ============ */
  function getMcqChapterObj(chIdx) {
    if (!MCQ) return { id: chIdx, code: '章节', name: '章节' };
    return MCQ.chapters.find((c) => c.id === chIdx) || MCQ.chapters[0];
  }

  function getMcqById(id) {
    if (!MCQ) return null;
    return MCQ.questions.find((q) => q.id === id) || null;
  }

  function getMcqBasePool() {
    if (!MCQ) return [];
    if (state.mcqChapter === -1) return MCQ.questions;
    if (state.mcqChapter === -2) return MCQ.questions.filter((q) => state.mcqWrong.has(q.id));
    return MCQ.questions.filter((q) => q.chapterIndex === state.mcqChapter);
  }

  function getMcqFilteredQuestions() {
    let base = getMcqBasePool();
    if (state.mcqType && state.mcqType !== 'all') {
      base = base.filter((q) => q.type === state.mcqType);
    }
    const kw = (state.mcqSearch || '').trim().toLowerCase();
    if (!kw) return base;
    const tokens = kw.split(/\s+/).filter(Boolean);
    return base.filter((q) => {
      const ch = getMcqChapterObj(q.chapterIndex);
      const opts = q.options.map((o) => `${o.label} ${o.text}`).join(' ');
      const hay = `${ch.name} 第${q.id}题 ${q.type} ${q.topic} ${q.stem} ${opts} ${q.answer}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }

  function resetMcqSession(keepMode = true, clearPickedCurrent = false) {
    clearMcqAutoTimer();
    if (clearPickedCurrent && state.mcqOrder.length) {
      state.mcqOrder.forEach((id) => { delete state.mcqPicked[id]; });
    }
    const list = getMcqFilteredQuestions();
    const ids = list.map((q) => q.id);
    state.mcqOrder = state.mcqShuffle ? shuffleArr(ids) : ids;
    if (clearPickedCurrent) {
      state.mcqIdx = 0;
    } else {
      const nextTodo = state.mcqOrder.findIndex((id) => !state.mcqPicked[id]);
      state.mcqIdx = nextTodo >= 0 ? nextTodo : 0;
    }
    state.mcqMultiDraft = new Set();
    state.mcqBrowsePage = 1;
    if (!keepMode) state.mcqMode = 'practice';
    saveMcqState(clearPickedCurrent);
  }

  function isMcqOptionCorrect(q, label) {
    if (q.type === '多选题') return String(q.answer || '').includes(label);
    return label === q.answer;
  }

  function gradeMcqMultiStatus(q, pickedStr) {
    if (pickedStr === q.answer) return 'ok';
    const pickedChars = [...String(pickedStr || '')];
    const allInAns = pickedChars.length > 0 && pickedChars.every((ch) => String(q.answer || '').includes(ch));
    return allInAns ? 'partial' : 'err';
  }

  function buildMcqExportText(format) {
    const qs = getMcqFilteredQuestions();
    const isMd = format === 'md';
    const scopeLabel = state.mcqChapter === -1
      ? '全部章节'
      : state.mcqChapter === -2
        ? '错题本'
        : getMcqChapterObj(state.mcqChapter).name;
    const typeLabel = state.mcqType === 'all' ? '全部题型' : state.mcqType;
    const lines = [];
    if (isMd) {
      lines.push(`# ${(MCQ && MCQ.title) || '全单元客观题库'}（${scopeLabel} · ${typeLabel} · ${qs.length} 题）`, '');
    } else {
      lines.push(`${(MCQ && MCQ.title) || '全单元客观题库'}（${scopeLabel} · ${typeLabel} · ${qs.length} 题）`, '');
    }
    const grouped = new Map();
    qs.forEach((q) => {
      if (!grouped.has(q.chapterIndex)) grouped.set(q.chapterIndex, []);
      grouped.get(q.chapterIndex).push(q);
    });
    for (const [chIdx, list] of grouped.entries()) {
      const ch = getMcqChapterObj(chIdx);
      lines.push(isMd ? `## ${ch.name}` : `【${ch.name}】`);
      if (isMd) lines.push('');
      list.forEach((q) => {
        if (isMd) {
          lines.push(`**${q.id}. [${q.type} · ${q.topic}]** ${q.stem}`);
          q.options.forEach((o) => lines.push(`- ${o.label}. ${o.text}`));
          lines.push(`> **答案：${q.answer}**${q.note ? `（${q.note}）` : ''}`, '');
        } else {
          lines.push(`${q.id}. [${q.type} · ${q.topic}] ${q.stem}`);
          q.options.forEach((o) => lines.push(`   ${o.label}. ${o.text}`));
          lines.push(`   答案：${q.answer}${q.note ? `（${q.note}）` : ''}`, '');
        }
      });
    }
    return lines.join('\n').trim();
  }

  const MCQ_TOPIC_EXPLAIN = {
    '课程定位': '《思想道德与法治》是面向大学生的思想政治理论公共必修课，旨在提升思想道德素质与法治素养。',
    '历史使命': '新时代青年要自觉肩负建设中国特色社会主义、实现中华民族伟大复兴的历史使命，在奋斗中成就精彩人生。',
    '大学学习': '大学学习具有内容专业性与综合性、方式自主性、途径多样性和方法创新性等特点。',
    '时代新人': '党的十九大提出培养担当民族复兴大任的时代新人；时代新人应立大志、明大德、成大才、担大任。',
    '绪论要点': '中国特色社会主义进入新时代，思想道德素质和法治素养是新时代大学生必备的基本素质。',
    '人生矛盾': '面对得失、苦乐、顺逆、生死、荣辱等人生矛盾，要以积极进取的态度作出正确选择。',
    '人生价值': '人生价值包括自我价值与社会价值，评价人生价值的根本尺度是看个人对社会和人民的责任与贡献。',
    '人的本质': '马克思指出，人的本质不是单个人所固有的抽象物，在其现实性上是一切社会关系的总和。',
    '人生观与世界观': '世界观决定人生观，人生观又反作用于世界观；科学的世界观是形成正确人生观的基础。',
    '人生态度': '人生态度是人们通过生活实践形成的对人生问题相对稳定的心理倾向和精神状态，应认真、务实、乐观、进取。',
    '人生观要点': '正确的人生观以服务人民、奉献社会为人生目的，反对拜金主义、享乐主义和极端个人主义。',
    '人生目的': '人生目的回答“人为什么活着”，在人生观三个方面（目的、态度、价值）中居于核心地位。',
    '理想信念': '理想是人们对未来美好目标的向往和追求，信念是认知、情感和意志的有机统一体，二者相互依存。',
    '信念的内涵': '信念具有执着性、支撑性和多样性，是人们在认识基础上对某种思想或事物的坚定信奉与追求。',
    '共同理想与远大理想': '中国特色社会主义共同理想与共产主义远大理想是阶段性目标与最终目标的统一。',
    '马克思主义信仰': '马克思主义是我们立党立国、兴党兴国的根本指导思想，具有科学性、革命性、实践性和人民性。',
    '理想信念要点': '理想的实现需要坚持理想与现实的统一、个人理想与社会理想的统一，在艰苦奋斗中化理想为现实。',
    '爱国主义': '新时代爱国主义必须坚持爱国爱党爱社会主义相统一，维护祖国统一和民族团结，尊重传承中华历史文化。',
    '中国精神': '中国精神是兴国强国之魂，由以爱国主义为核心的民族精神和以改革创新为核心的时代精神共同构成。',
    '青年担当': '青年要把爱国情、强国志、报国行自觉融入强国建设和民族复兴伟业，实干进取、勇担重任。',
    '民族精神': '中华民族形成了以爱国主义为核心的伟大创造、伟大奋斗、伟大团结、伟大梦想精神。',
    '中国精神要点': '弘扬中国精神要立足民族又面向世界，继承中华优秀传统文化与红色革命精神并不断创新发展。',
    '时代精神': '改革开放以来形成的以改革创新为核心的时代精神，是当代中国最鲜明的精神标识。',
    '核心价值观践行': '青年践行社会主义核心价值观要做到勤学、修德、明辨、笃实，把价值观内化于心、外化于行。',
    '核心价值观内涵': '富强民主文明和谐（国家）、自由平等公正法治（社会）、爱国敬业诚信友善（公民）分别回答建设什么样国家、社会和培育什么样公民的问题。',
    '核心价值观要点': '社会主义核心价值观集中体现了社会主义核心价值体系的根本性质和基本特征，具有先进性、人民性、真实性。',
    '价值观与价值准则': '价值观是人们对价值的总的看法和根本观点；核心价值观是一个民族赖以维系的精神纽带。',
    '社会主义核心价值观': '培育和践行社会主义核心价值观是凝魂聚气、强基固本的基础工程，要做到落细、落小、落实。',
    '道德起源': '马克思主义道德观认为：劳动是道德起源的首要前提，社会关系是客观条件，人的自我意识是主观条件。',
    '道德修养': '道德修养重在知行合一，常用方法包括学思并重、省察克治、慎独自律、积善成德等。',
    '社会公德': '社会公德涵盖文明礼貌、助人为乐、爱护公物、保护环境、遵纪守法，是维护公共生活秩序的基本准则。',
    '职业道德与择业观': '职业道德核心要求包括爱岗敬业、诚实守信、办事公道、热情服务、奉献社会；择业应兼顾个人志趣与社会需要。',
    '家庭美德': '家庭美德注重尊老爱幼、男女平等、夫妻和睦、勤俭持家、邻里互助；家庭教育中最重要的是品德教育。',
    '道德规范要点': '社会公德、职业道德、家庭美德和个人品德构成新时代道德建设的四大着力点。',
    '道德传统与原则': '社会主义道德建设以为人民服务为核心、以集体主义为原则，要批判继承中华传统美德、弘扬中国革命道德。',
    '个人品德': '个人品德是通过道德教育和自觉修养形成的稳定心理状态和行为习惯，是社会道德状况的基础。',
    '习近平法治思想': '习近平法治思想是全面依法治国的根本遵循和行动指南，核心要义集中体现为“十一个坚持”。',
    '宪法与法律': '宪法是国家的根本法，具有最高法律效力，是治国安邦的总章程和全面依法治国的总依据。',
    '法治体系与运行': '全面依法治国要推进科学立法、严格执法、公正司法、全民守法，建设完备高效的中国特色社会主义法治体系。',
    '法治素养要点': '提升法治素养需要尊法学法守法用法，维护宪法法律权威，自觉依法行使权利、履行义务。',
    '权利与义务': '法律权利与法律义务是相互依存、相互统一的关系，没有无义务的权利，也没有无权利的义务。',
    '法治思维': '法治思维包含法律至上、权力制约、公平正义、权利保障和程序正当五项基本内容。',
  };

  function findRelatedMaterialQ(mcqQ) {
    if (!DATA || !Array.isArray(DATA.questions)) return null;
    const text = `${mcqQ.topic || ''} ${mcqQ.stem || ''}`;
    let best = null;
    let bestScore = 0;
    for (const mq of DATA.questions) {
      let score = mq.chapterIndex === mcqQ.chapterIndex ? 2 : 0;
      const kws = Array.isArray(mq.keywords) ? mq.keywords : [];
      for (const kw of kws) {
        if (kw && kw.length >= 2 && text.includes(kw)) score += 3;
      }
      if (score > bestScore) {
        bestScore = score;
        best = mq;
      }
    }
    return bestScore >= 2 ? best : null;
  }

  function buildMcqExplainHtml(q, picked, ch) {
    const isMulti = q.type === '多选题';
    const isTf = q.type === '判断题';
    let correctText = '';
    if (isTf) {
      correctText = `<div>${q.answer === '对' ? '正确（对）' : '错误（错）'}</div>`;
    } else {
      const rightOpts = q.options.filter((o) => isMcqOptionCorrect(q, o.label));
      correctText = rightOpts.map((o) => `<div><b>${esc(o.label)}.</b> ${esc(o.text)}</div>`).join('');
    }

    let diffHtml = '';
    let isPurePartial = false;
    if (isMulti) {
      const ansArr = [...String(q.answer || '')];
      const pickArr = [...String(picked || '')];
      const missed = ansArr.filter((c) => !pickArr.includes(c));
      const extra = pickArr.filter((c) => !ansArr.includes(c));
      const parts = [];
      if (missed.length) parts.push(`<span>漏选：<b>${esc(missed.join('、'))}</b></span>`);
      if (extra.length) parts.push(`<span>错选：<b>${esc(extra.join('、'))}</b></span>`);
      isPurePartial = extra.length === 0 && missed.length > 0;
      if (parts.length) diffHtml = `<div class="mcq-explain-diff${isPurePartial ? ' partial' : ''}">${parts.join(' · ')}</div>`;
    } else if (isTf) {
      diffHtml = `<div class="mcq-explain-diff">本题陈述为<b>${q.answer === '对' ? '正确' : '错误'}</b>表述，注意核对题干中的关键限定词。</div>`;
    } else {
      const pickedOpt = q.options.find((o) => o.label === picked);
      diffHtml = `<div class="mcq-explain-diff">你的选择：<b>${esc(picked)}${pickedOpt ? `. ${esc(pickedOpt.text)}` : ''}</b></div>`;
    }

    const pointText = q.analysis || MCQ_TOPIC_EXPLAIN[q.topic] || '请结合教材对应章节核对题干关键词与选项表述。';
    const rel = findRelatedMaterialQ(q);
    const hasNext = state.mcqIdx < state.mcqOrder.length - 1;

    return `
      <section class="mcq-explain-box${isPurePartial ? ' is-partial' : ''}" aria-label="答案解析">
        <div class="mcq-explain-head">
          <b>答案解析</b>
          <span class="mcq-topic-tag">${esc(ch.code)} · ${esc(q.topic)}</span>
        </div>
        <div class="mcq-explain-row">
          <div class="mcq-explain-label">正确答案原文</div>
          <div class="mcq-explain-ans">${correctText}</div>
        </div>
        ${diffHtml}
        <div class="mcq-explain-row">
          <div class="mcq-explain-label">教材考点速记</div>
          <div class="mcq-explain-point">${esc(pointText)}</div>
        </div>
        <div class="mcq-explain-foot">
          ${rel ? `<button type="button" class="mcq-rel-btn" data-mcq-rel-q="${rel.id}">关联材料精读：第 ${rel.id} 题 · ${esc(rel.title)} →</button>` : ''}
          ${hasNext ? `<button type="button" class="copy-primary" id="mcqExplainNextBtn">看懂了，下一题 →</button>` : ''}
        </div>
      </section>`;
  }

  function renderMcqView() {
    $('crumbCurrent').textContent = '思想政治 · 全单元客观题库';
    if (!MCQ || !Array.isArray(MCQ.questions) || !MCQ.questions.length) {
      $('mainSheet').innerHTML = `<section class="sheet-card"><h1 class="sheet-title">全单元客观题库</h1><p class="ov-book-meta">暂未加载题库数据，请刷新页面重试。</p></section>`;
      return;
    }

    const basePool = getMcqBasePool();
    const filtered = getMcqFilteredQuestions();
    const filterPills = [
      { key: -1, label: `全部 ${MCQ.questions.length}` },
      ...MCQ.chapters.map((ch) => ({
        key: ch.id,
        label: `${ch.code} ${MCQ.questions.filter((q) => q.chapterIndex === ch.id).length}`,
      })),
      { key: -2, label: `错题本 ${state.mcqWrong.size}` },
    ];
    const pillsHtml = filterPills.map((p) => (
      `<button type="button" class="ch-pill${state.mcqChapter === p.key ? ' active' : ''}" data-mcq-ch="${p.key}">${esc(p.label)}</button>`
    )).join('');

    const typeCounts = {
      all: basePool.length,
      '单选题': basePool.filter((q) => q.type === '单选题').length,
      '多选题': basePool.filter((q) => q.type === '多选题').length,
      '判断题': basePool.filter((q) => q.type === '判断题').length,
    };
    const typePillsHtml = [
      { k: 'all', l: `全部题型 ${typeCounts.all}` },
      { k: '单选题', l: `单选 ${typeCounts['单选题']}` },
      { k: '多选题', l: `多选 ${typeCounts['多选题']}` },
      { k: '判断题', l: `判断 ${typeCounts['判断题']}` },
    ].map((t) => (
      `<button type="button" class="ch-pill${state.mcqType === t.k ? ' active' : ''}" data-mcq-type="${esc(t.k)}">${esc(t.l)}</button>`
    )).join('');

    const toolbarHtml = `
      <div class="mcq-toolbar">
        <div class="seg-tabs" role="tablist" aria-label="选择题模式">
          <button type="button" class="seg-tab${state.mcqMode === 'practice' ? ' active' : ''}" data-mcq-mode="practice">刷题模式</button>
          <button type="button" class="seg-tab${state.mcqMode === 'browse' ? ' active' : ''}" data-mcq-mode="browse">背题总览</button>
        </div>
        ${state.mcqMode === 'practice' ? `
          <div class="copy-btn-group">
            <button type="button" class="copy-secondary" id="mcqAutoNextBtn">${state.mcqAutoNext ? '答对自动下一题：开' : '答对自动下一题：关'}</button>
            <button type="button" class="copy-secondary" id="mcqShuffleBtn">${state.mcqShuffle ? '当前：乱序' : '当前：顺序'}</button>
            <button type="button" class="copy-secondary" id="mcqResetBtn">重刷本组</button>
          </div>
        ` : `
          <div class="copy-btn-group">
            <button type="button" class="copy-secondary" id="mcqHideAnsBtn">${state.mcqHideAns ? '显示答案' : '隐藏答案'}</button>
            <button type="button" class="copy-primary" id="mcqCopyTxtBtn">复制纯文本</button>
            <button type="button" class="copy-secondary" id="mcqCopyMdBtn">复制 Markdown</button>
          </div>
        `}
      </div>
      <div class="mcq-search-bar">
        <input type="search" id="mcqInlineSearch" class="mcq-search-input" value="${esc(state.mcqSearch || '')}" placeholder="搜本范围选择题（题干 / 选项 / 考点 / 题号）..." autocomplete="off" />
        ${state.mcqSearch ? '<button type="button" class="mini-btn" id="mcqSearchClearBtn">清除</button>' : ''}
      </div>
      <div class="ch-filter-row" aria-label="章节分类">${pillsHtml}</div>
      <div class="mcq-type-row" aria-label="题型筛选">${typePillsHtml}</div>`;

    if (!filtered.length) {
      $('mainSheet').innerHTML = `
        <section class="sheet-card mcq-card">
          <h1 class="sheet-title">${esc(MCQ.title)}</h1>
          ${toolbarHtml}
          <div class="prac-empty">
            <p class="ov-book-meta">${state.mcqChapter === -2 ? '错题本目前为空，刷题答错的题目会自动收录到这里。' : '当前筛选组合暂无题目。'}</p>
            <button type="button" class="copy-primary" id="mcqBackAllBtn">查看全部 ${MCQ.questions.length} 题</button>
          </div>
        </section>`;
      bindMcqCommonEvents();
      const backBtn = $('mcqBackAllBtn');
      if (backBtn) backBtn.addEventListener('click', () => { state.mcqChapter = -1; state.mcqType = 'all'; resetMcqSession(); renderMcqView(); });
      return;
    }

    if (state.mcqMode === 'browse') {
      const PAGE_SIZE = 50;
      const usePager = filtered.length > 80;
      const totalPages = usePager ? Math.ceil(filtered.length / PAGE_SIZE) : 1;
      if (state.mcqBrowsePage > totalPages) state.mcqBrowsePage = totalPages;
      if (state.mcqBrowsePage < 1) state.mcqBrowsePage = 1;
      const slice = usePager
        ? filtered.slice((state.mcqBrowsePage - 1) * PAGE_SIZE, state.mcqBrowsePage * PAGE_SIZE)
        : filtered;

      const pagerHtml = usePager ? `
        <div class="mcq-pager">
          <button type="button" class="copy-secondary" data-mcq-page="${state.mcqBrowsePage - 1}"${state.mcqBrowsePage <= 1 ? ' disabled' : ''}>← 上一页</button>
          <span>第 <b>${state.mcqBrowsePage}</b> / ${totalPages} 页（共 ${filtered.length} 题，复制按钮导出全部分类）</span>
          <button type="button" class="copy-secondary" data-mcq-page="${state.mcqBrowsePage + 1}"${state.mcqBrowsePage >= totalPages ? ' disabled' : ''}>下一页 →</button>
        </div>` : '';

      const grouped = new Map();
      slice.forEach((q) => {
        if (!grouped.has(q.chapterIndex)) grouped.set(q.chapterIndex, []);
        grouped.get(q.chapterIndex).push(q);
      });
      const groupsHtml = [...grouped.entries()].map(([chIdx, list]) => {
        const ch = getMcqChapterObj(chIdx);
        const cardsHtml = list.map((q) => {
          const mcqHl = (state.mcqSearch || state.hlQuery || '').trim();
          const optsHtml = q.options.map((o) => {
            const isAns = !state.mcqHideAns && isMcqOptionCorrect(q, o.label);
            return `<div class="mcq-browse-opt${isAns ? ' is-ans' : ''}"><b>${esc(o.label)}.</b> ${highlightHtml(o.text, mcqHl)}</div>`;
          }).join('');
          return `
            <article class="mcq-browse-card">
              <div class="mcq-browse-head">
                <span class="badge-pill badge-num">第 ${q.id} 题</span>
                <span class="section-chip">${esc(q.type)}</span>
                <span class="mcq-topic-tag">${esc(q.topic)}</span>
                ${state.mcqWrong.has(q.id) ? '<span class="weak-tag bad">错题</span>' : ''}
                ${!state.mcqHideAns ? `<span class="mcq-ans-badge">答案 ${esc(q.answer)}</span>` : '<span class="mcq-ans-badge muted">已隐藏</span>'}
              </div>
              <div class="mcq-stem">${highlightHtml(q.stem, mcqHl)}</div>
              ${q.note ? `<div class="mcq-note">${esc(q.note)}</div>` : ''}
              <div class="mcq-browse-opts">${optsHtml}</div>
            </article>`;
        }).join('');
        return `
          <section class="all-chapter-block">
            <div class="all-ch-head">
              <h2>${esc(ch.name)}</h2>
              <span style="font-size:12px;color:var(--text-3)">本页 ${list.length} 题</span>
            </div>
            ${cardsHtml}
          </section>`;
      }).join('');

      $('mainSheet').innerHTML = `
        <section class="sheet-card mcq-card">
          <h1 class="sheet-title">${esc(MCQ.title)}</h1>
          <p class="sheet-sub">按全部 7 个单元、题型（单选/多选/判断）与知识点分类整理，支持遮挡与一键导出当前筛选全集。</p>
          ${toolbarHtml}
          ${pagerHtml}
          ${groupsHtml}
          ${pagerHtml}
        </section>`;
      bindMcqCommonEvents();
      $('mcqHideAnsBtn').addEventListener('click', () => { state.mcqHideAns = !state.mcqHideAns; renderMcqView(); });
      $('mcqCopyTxtBtn').addEventListener('click', () => copyText(buildMcqExportText('plain'), `已复制 ${filtered.length} 道题（纯文本）`));
      $('mcqCopyMdBtn').addEventListener('click', () => copyText(buildMcqExportText('md'), `已复制 ${filtered.length} 道题（Markdown）`));
      $('mainSheet').querySelectorAll('[data-mcq-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = Number(btn.getAttribute('data-mcq-page'));
          if (p >= 1 && p <= totalPages) {
            state.mcqBrowsePage = p;
            renderMcqView();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        });
      });
      return;
    }

    // Practice mode
    const validSet = new Set(filtered.map((q) => q.id));
    if (!state.mcqOrder.length || state.mcqOrder.some((id) => !validSet.has(id)) || state.mcqOrder.length !== filtered.length) {
      state.mcqOrder = state.mcqShuffle ? shuffleArr(filtered.map((q) => q.id)) : filtered.map((q) => q.id);
      state.mcqIdx = 0;
      state.mcqMultiDraft = new Set();
    }
    if (state.mcqIdx >= state.mcqOrder.length) state.mcqIdx = state.mcqOrder.length - 1;
    if (state.mcqIdx < 0) state.mcqIdx = 0;

    let doneCnt = 0;
    let rightCnt = 0;
    let partialCnt = 0;
    let wrongCnt = 0;
    state.mcqOrder.forEach((id) => {
      const p = state.mcqPicked[id];
      if (!p) return;
      doneCnt += 1;
      const item = getMcqById(id);
      if (item && p === item.answer) rightCnt += 1;
      else if (item && item.type === '多选题' && gradeMcqMultiStatus(item, p) === 'partial') partialCnt += 1;
      else wrongCnt += 1;
    });
    const acc = doneCnt ? Math.round((rightCnt / doneCnt) * 100) : 0;

    const q = getMcqById(state.mcqOrder[state.mcqIdx]);
    const ch = getMcqChapterObj(q.chapterIndex);
    const isMulti = q.type === '多选题';
    const picked = state.mcqPicked[q.id] || '';
    const isAnswered = Boolean(picked);

    const optsHtml = q.options.map((o) => {
      const cls = ['mcq-opt'];
      let badge = '';
      const isRight = isMcqOptionCorrect(q, o.label);
      const isDraft = isMulti && !isAnswered && state.mcqMultiDraft.has(o.label);
      const wasPicked = isMulti ? picked.includes(o.label) : picked === o.label;

      if (!isAnswered) {
        if (isDraft) cls.push('selected');
      } else if (isMulti) {
        if (isRight && wasPicked) {
          cls.push('ok');
          badge = '<span class="prac-opt-tag hit">✓ 选对</span>';
        } else if (isRight && !wasPicked) {
          cls.push('miss');
          badge = '<span class="prac-opt-tag miss">○ 漏选</span>';
        } else if (!isRight && wasPicked) {
          cls.push('err');
          badge = '<span class="prac-opt-tag wrong">✗ 错选</span>';
        } else {
          cls.push('dim');
        }
      } else {
        if (isRight) {
          cls.push('ok');
          badge = '<span class="prac-opt-tag hit">✓ 正确答案</span>';
        } else if (wasPicked) {
          cls.push('err');
          badge = '<span class="prac-opt-tag wrong">✗ 你的选择</span>';
        } else {
          cls.push('dim');
        }
      }
      return `
        <button type="button" class="${cls.join(' ')}" data-mcq-pick="${esc(o.label)}"${isAnswered ? ' disabled' : ''}>
          ${isMulti ? `<span class="prac-opt-check" aria-hidden="true">${(isAnswered ? wasPicked : isDraft) ? '✓' : ''}</span>` : ''}
          <span class="prac-opt-letter">${esc(o.label)}</span>
          <span class="prac-opt-body">
            <span class="prac-opt-text">${highlightHtml(o.text, (state.mcqSearch || state.hlQuery || '').trim())}</span>
            ${badge}
          </span>
        </button>`;
    }).join('');

    let feedbackHtml = '';
    let explainHtml = '';
    if (isAnswered) {
      if (picked === q.answer) {
        feedbackHtml = `<div class="prac-banner perfect" role="status"><b>回答正确！</b>答案：${esc(q.answer)}${state.mcqAutoNext && state.mcqIdx < state.mcqOrder.length - 1 ? '（即将自动下一题…）' : ''}</div>`;
      } else {
        if (isMulti && gradeMcqMultiStatus(q, picked) === 'partial') {
          feedbackHtml = `<div class="prac-banner partial" role="status"><b>选不全：</b>你选了 ${esc(picked)}，正确答案是 <b>${esc(q.answer)}</b>（已加入错题本）</div>`;
        } else {
          feedbackHtml = `<div class="prac-banner wrong" role="status"><b>回答错误：</b>你选了 ${esc(picked)}，正确答案是 <b>${esc(q.answer)}</b>（已加入错题本）</div>`;
        }
        explainHtml = buildMcqExplainHtml(q, picked, ch);
      }
    }

    const multiBtnsHtml = isMulti && !isAnswered ? `
      <div class="prac-action-row">
        <button type="button" class="copy-primary" id="mcqMultiSubmitBtn">提交答案（已选 ${state.mcqMultiDraft.size} 项）</button>
        <button type="button" class="copy-secondary" id="mcqMultiClearBtn">清空重选</button>
      </div>` : '';

    const gridHtml = state.mcqOrder.map((id, idx) => {
      const p = state.mcqPicked[id];
      const item = getMcqById(id);
      const cls = ['mcq-grid-btn'];
      if (idx === state.mcqIdx) cls.push('is-cur');
      if (p) {
        if (item && p === item.answer) cls.push('ok');
        else if (item && item.type === '多选题' && gradeMcqMultiStatus(item, p) === 'partial') cls.push('partial');
        else cls.push('err');
      }
      return `<button type="button" class="${cls.join(' ')}" data-mcq-jump="${idx}" aria-label="第 ${idx + 1} 题">${idx + 1}</button>`;
    }).join('');

    $('mainSheet').innerHTML = `
      <article class="q-card mcq-card">
        <h1 class="sheet-title">${esc(MCQ.title)}</h1>
        ${buildSyncStripHtml('mcq')}
        ${toolbarHtml}
        <div class="mcq-stats" aria-live="polite">
          <span>已做 <b>${doneCnt} / ${state.mcqOrder.length}</b></span>
          <span class="st-ok">对 <b>${rightCnt}</b></span>
          <span class="st-part">漏选 <b>${partialCnt}</b></span>
          <span class="st-err">错 <b>${wrongCnt}</b></span>
          <span>正确率 <b>${acc}%</b></span>
        </div>

        <div class="q-meta-row" style="margin-top:12px">
          <div class="q-badges">
            <span class="badge-pill badge-ch">${esc(ch.code)}</span>
            <span class="section-chip">${esc(q.type)}</span>
            <span class="mcq-topic-tag">${esc(q.topic)}</span>
            <span class="badge-pill badge-num">第 ${state.mcqIdx + 1} / ${state.mcqOrder.length} 题（原 ${q.id}）</span>
          </div>
        </div>

        <div class="mcq-stem mcq-stem-lg">${highlightHtml(q.stem, (state.mcqSearch || state.hlQuery || '').trim())}</div>
        ${q.note ? `<div class="mcq-note">${esc(q.note)}</div>` : ''}
        <div class="mcq-opt-list">${optsHtml}</div>
        ${multiBtnsHtml}
        ${feedbackHtml}
        ${explainHtml}

        <nav class="q-nav-bar" style="margin-top:16px" aria-label="题目切换">
          <button type="button" class="nav-pill" id="mcqPrevBtn"${state.mcqIdx <= 0 ? ' disabled' : ''}>← 上一题</button>
          <button type="button" class="nav-pill primary" id="mcqNextBtn"${state.mcqIdx >= state.mcqOrder.length - 1 ? ' disabled' : ''}>下一题 →</button>
        </nav>

        <div class="mcq-grid-wrap">
          <div class="mcq-grid-head">
            <span class="mcq-grid-title">题号跳转（共 ${state.mcqOrder.length} 题，可滚动）</span>
            <button type="button" class="mini-btn" id="mcqJumpTodoBtn">跳到未做</button>
          </div>
          <div class="mcq-grid">${gridHtml}</div>
        </div>
      </article>`;

    bindMcqCommonEvents();
    bindSyncEvents($('mainSheet'));
    const autoBtn = $('mcqAutoNextBtn');
    if (autoBtn) {
      autoBtn.addEventListener('click', () => {
        state.mcqAutoNext = !state.mcqAutoNext;
        saveMcqAutoNext();
        clearMcqAutoTimer();
        renderMcqView();
        showToast(state.mcqAutoNext ? '已开启答对自动下一题' : '已关闭答对自动下一题');
      });
    }
    $('mcqShuffleBtn').addEventListener('click', () => {
      state.mcqShuffle = !state.mcqShuffle;
      resetMcqSession();
      renderMcqView();
    });
    $('mcqResetBtn').addEventListener('click', () => {
      resetMcqSession(true, true);
      renderMcqView();
      showToast('已重置本组答题记录（其他章节进度保留）');
    });
    $('mainSheet').querySelectorAll('[data-mcq-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.mcqPicked[q.id]) return;
        const val = btn.getAttribute('data-mcq-pick');
        if (isMulti) {
          if (state.mcqMultiDraft.has(val)) state.mcqMultiDraft.delete(val);
          else state.mcqMultiDraft.add(val);
          renderMcqView();
          return;
        }
        state.mcqPicked[q.id] = val;
        if (val === q.answer) state.mcqWrong.delete(q.id);
        else state.mcqWrong.add(q.id);
        saveMcqWrong();
        saveMcqState(true);
        renderMcqView();
        if (val === q.answer) scheduleMcqAutoNext(q.id);
      });
    });
    const mSub = $('mcqMultiSubmitBtn');
    if (mSub) {
      mSub.addEventListener('click', () => {
        if (!state.mcqMultiDraft.size) {
          showToast('请至少勾选 1 个选项');
          return;
        }
        const ans = q.options.map((o) => o.label).filter((lbl) => state.mcqMultiDraft.has(lbl)).join('');
        state.mcqPicked[q.id] = ans;
        if (ans === q.answer) state.mcqWrong.delete(q.id);
        else state.mcqWrong.add(q.id);
        saveMcqWrong();
        saveMcqState(true);
        state.mcqMultiDraft = new Set();
        renderMcqView();
        if (ans === q.answer) scheduleMcqAutoNext(q.id);
      });
    }
    const mClr = $('mcqMultiClearBtn');
    if (mClr) {
      mClr.addEventListener('click', () => {
        state.mcqMultiDraft = new Set();
        renderMcqView();
      });
    }
    $('mcqPrevBtn').addEventListener('click', () => {
      if (state.mcqIdx > 0) { clearMcqAutoTimer(); state.mcqIdx -= 1; state.mcqMultiDraft = new Set(); saveMcqState(true); renderMcqView(); }
    });
    $('mcqNextBtn').addEventListener('click', () => {
      if (state.mcqIdx < state.mcqOrder.length - 1) { clearMcqAutoTimer(); state.mcqIdx += 1; state.mcqMultiDraft = new Set(); saveMcqState(true); renderMcqView(); }
    });
    const expNextBtn = $('mcqExplainNextBtn');
    if (expNextBtn) {
      expNextBtn.addEventListener('click', () => {
        if (state.mcqIdx < state.mcqOrder.length - 1) { clearMcqAutoTimer(); state.mcqIdx += 1; state.mcqMultiDraft = new Set(); saveMcqState(true); renderMcqView(); }
      });
    }
    $('mainSheet').querySelectorAll('[data-mcq-rel-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate('question', Number(btn.getAttribute('data-mcq-rel-q')));
      });
    });
    const todoBtn = $('mcqJumpTodoBtn');
    if (todoBtn) {
      todoBtn.addEventListener('click', () => {
        const nextIdx = state.mcqOrder.findIndex((id) => !state.mcqPicked[id]);
        if (nextIdx === -1) showToast('本组题目已全部做完');
        else { clearMcqAutoTimer(); state.mcqIdx = nextIdx; state.mcqMultiDraft = new Set(); saveMcqState(true); renderMcqView(); }
      });
    }
    $('mainSheet').querySelectorAll('[data-mcq-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearMcqAutoTimer();
        state.mcqIdx = Number(btn.getAttribute('data-mcq-jump'));
        state.mcqMultiDraft = new Set();
        saveMcqState(true);
        renderMcqView();
      });
    });
  }

  function bindMcqCommonEvents() {
    const srInp = $('mcqInlineSearch');
    if (srInp) {
      srInp.addEventListener('input', (e) => {
        const val = e.target.value;
        const pos = typeof e.target.selectionStart === 'number' ? e.target.selectionStart : val.length;
        clearMcqAutoTimer();
        state.mcqSearch = val;
        state.mcqBrowsePage = 1;
        state.mcqOrder = [];
        renderMcqView();
        const nextInp = $('mcqInlineSearch');
        if (nextInp) {
          nextInp.focus();
          try { nextInp.setSelectionRange(pos, pos); } catch (_) {}
        }
      });
    }
    const srClr = $('mcqSearchClearBtn');
    if (srClr) {
      srClr.addEventListener('click', () => {
        clearMcqAutoTimer();
        state.mcqSearch = '';
        state.mcqBrowsePage = 1;
        state.mcqOrder = [];
        renderMcqView();
        const nextInp = $('mcqInlineSearch');
        if (nextInp) nextInp.focus();
      });
    }
    $('mainSheet').querySelectorAll('[data-mcq-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearMcqAutoTimer();
        state.mcqMode = btn.getAttribute('data-mcq-mode');
        state.mcqBrowsePage = 1;
        renderMcqView();
      });
    });
    $('mainSheet').querySelectorAll('[data-mcq-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearMcqAutoTimer();
        state.mcqChapter = Number(btn.getAttribute('data-mcq-ch'));
        resetMcqSession();
        renderMcqView();
      });
    });
    $('mainSheet').querySelectorAll('[data-mcq-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearMcqAutoTimer();
        state.mcqType = btn.getAttribute('data-mcq-type');
        resetMcqSession();
        renderMcqView();
      });
    });
  }

  function renderMainOnly() {
    if (state.view === 'overview') renderOverviewView();
    else if (state.view === 'all') renderAllView();
    else if (state.view === 'quiz') renderQuizView();
    else if (state.view === 'practice') renderPracticeView();
    else if (state.view === 'mcq') renderMcqView();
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
    renderRailSyncBox();
    if (state.syncCode) {
      pullFromCloud(state.syncCode, true, false);
    }

    // Hot keyword chips
    $('hotKws').innerHTML = DATA.hotKeywords.map((kw) => `<button type="button" class="hot-kw" data-hot="${esc(kw)}">${esc(kw)}</button>`).join('');
    $('hotKws').querySelectorAll('[data-hot]').forEach((btn) => {
      btn.addEventListener('click', () => runSearch(btn.getAttribute('data-hot'), false));
    });

    // Topbar buttons
    $('themeBtn').addEventListener('click', toggleTheme);
    $('topOverviewBtn').addEventListener('click', () => navigate('overview'));
    $('topAllBtn').addEventListener('click', () => navigate('all'));
    const topPrac = $('topPracticeBtn');
    if (topPrac) topPrac.addEventListener('click', () => navigate('practice'));
    const topMcq = $('topMcqBtn');
    if (topMcq) topMcq.addEventListener('click', () => navigate('mcq'));

    // Right rail tools
    $('railCopyAllQaBtn').addEventListener('click', () => copyText(buildAllQaText(DATA.questions, 'plain'), `已复制全部 ${DATA.questions.length} 题题目和答案`));
    const pracBtn = $('railPracticeBtn');
    if (pracBtn) pracBtn.addEventListener('click', () => navigate('practice'));
    const mcqBtn = $('railMcqBtn');
    if (mcqBtn) mcqBtn.addEventListener('click', () => navigate('mcq'));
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
      const isTyping = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);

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
