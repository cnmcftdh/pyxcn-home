/* pyxcn global Spotlight Command Palette (Ctrl+K / Cmd+K) — zero dependencies */
(function () {
  'use strict';
  if (window.PYXCN_CMDK) return;

  var DATA_VER = '20261227r';
  var THEME_KEY = 'pyxcn_theme';
  var DEFAULT_DISABLED = { 'tools-hub': true, 'calc-lab': true, 'tool-google-search': true, 'sixiu-material-analysis-29': true };
  function isEntryEnabled(id) {
    if (!id) return true;
    var entries = window.PYXCN_DATA && window.PYXCN_DATA.entries;
    if (entries && Object.prototype.hasOwnProperty.call(entries, id)) return entries[id] !== false;
    return !DEFAULT_DISABLED[id];
  }

  // ---------------- Safe Recursive-Descent Math Evaluator (NO eval/Function) ----------------
  function safeEvalMath(raw) {
    var expr = String(raw || '').trim();
    if (!expr) return null;
    if (expr[0] === '=') expr = expr.slice(1).trim();
    if (!expr || expr.length > 160) return null;

    // Normalize common unicode operators
    expr = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi');

    var tokens = [];
    var i = 0;
    while (i < expr.length) {
      var ch = expr[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        var start = i;
        var dotSeen = false;
        while (i < expr.length && (/[0-9]/.test(expr[i]) || (!dotSeen && expr[i] === '.'))) {
          if (expr[i] === '.') dotSeen = true;
          i++;
        }
        var numStr = expr.slice(start, i);
        if (numStr === '.') return null;
        var numVal = Number(numStr);
        if (!Number.isFinite(numVal)) return null;
        tokens.push({ type: 'num', val: numVal });
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        var s = i;
        while (i < expr.length && /[a-zA-Z]/.test(expr[i])) i++;
        tokens.push({ type: 'id', val: expr.slice(s, i).toLowerCase() });
        continue;
      }
      if ('+-*/%^(),'.indexOf(ch) !== -1) {
        tokens.push({ type: 'op', val: ch });
        i++;
        continue;
      }
      return null;
    }
    if (!tokens.length) return null;

    var pos = 0;
    function peek() { return tokens[pos]; }
    function consume() { return tokens[pos++]; }

    var FUNCS = {
      sin: function (a) { return a.length === 1 ? Math.sin(a[0]) : NaN; },
      cos: function (a) { return a.length === 1 ? Math.cos(a[0]) : NaN; },
      tan: function (a) { return a.length === 1 ? Math.tan(a[0]) : NaN; },
      sqrt: function (a) { return a.length === 1 ? Math.sqrt(a[0]) : NaN; },
      abs: function (a) { return a.length === 1 ? Math.abs(a[0]) : NaN; },
      ln: function (a) { return a.length === 1 ? Math.log(a[0]) : NaN; },
      log: function (a) { return a.length === 1 ? (Math.log10 ? Math.log10(a[0]) : Math.log(a[0]) / Math.LN10) : NaN; },
      pow: function (a) { return a.length === 2 ? Math.pow(a[0], a[1]) : NaN; },
      round: function (a) { return a.length === 1 ? Math.round(a[0]) : NaN; },
      floor: function (a) { return a.length === 1 ? Math.floor(a[0]) : NaN; },
      ceil: function (a) { return a.length === 1 ? Math.ceil(a[0]) : NaN; },
    };
    var CONSTS = { pi: Math.PI, e: Math.E };

    function parseExpr() {
      var left = parseTerm();
      while (peek() && peek().type === 'op' && (peek().val === '+' || peek().val === '-')) {
        var op = consume().val;
        var right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      var left = parseUnary();
      while (peek() && peek().type === 'op' && (peek().val === '*' || peek().val === '/' || peek().val === '%')) {
        var op = consume().val;
        var right = parseUnary();
        if (op === '*') left = left * right;
        else if (op === '/') left = right === 0 ? NaN : left / right;
        else left = right === 0 ? NaN : left % right;
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().val === '-' || peek().val === '+')) {
        var op = consume().val;
        var val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePower();
    }

    function parsePower() {
      var base = parsePrimary();
      if (peek() && peek().type === 'op' && peek().val === '^') {
        consume();
        var exp = parseUnary();
        return Math.pow(base, exp);
      }
      return base;
    }

    function parsePrimary() {
      var tok = peek();
      if (!tok) return NaN;
      if (tok.type === 'num') {
        consume();
        return tok.val;
      }
      if (tok.type === 'id') {
        consume();
        if (peek() && peek().type === 'op' && peek().val === '(') {
          var fn = FUNCS[tok.val];
          if (!fn) return NaN;
          consume(); // '('
          var args = [];
          if (!(peek() && peek().type === 'op' && peek().val === ')')) {
            args.push(parseExpr());
            while (peek() && peek().type === 'op' && peek().val === ',') {
              consume();
              args.push(parseExpr());
            }
          }
          if (!peek() || peek().type !== 'op' || peek().val !== ')') return NaN;
          consume(); // ')'
          return fn(args);
        }
        if (Object.prototype.hasOwnProperty.call(CONSTS, tok.val)) {
          return CONSTS[tok.val];
        }
        return NaN;
      }
      if (tok.type === 'op' && tok.val === '(') {
        consume();
        var inner = parseExpr();
        if (!peek() || peek().type !== 'op' || peek().val !== ')') return NaN;
        consume();
        return inner;
      }
      return NaN;
    }

    // Must contain at least one operator, paren, or function/constant to treat as calculation
    var hasCalcShape = raw.trim()[0] === '=' || tokens.some(function (t) {
      return (t.type === 'op' && t.val !== ',') || t.type === 'id';
    });
    if (!hasCalcShape) return null;

    var res = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(res)) return null;
    // Clean floating-point noise like 0.30000000000000004
    return Math.abs(res) < 1e15 ? Number(res.toPrecision(12)) : res;
  }

  // Expose pure parser for local verification if needed
  window.PYXCN_CALC = safeEvalMath;

  function formatNumber(n) {
    if (!Number.isFinite(n)) return String(n);
    return Number.isInteger(n) ? String(n) : String(n);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function copyText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone, function () { fallbackCopy(text, onDone); });
    } else {
      fallbackCopy(text, onDone);
    }
  }
  function fallbackCopy(text, onDone) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(ta);
    if (onDone) onDone();
  }

  function toggleTheme() {
    var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    var meta = document.getElementById('themeColorMeta');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#262628' : '#FFFFFF');
    try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
  }

  function loadScriptOnce(src, checkFn) {
    return new Promise(function (resolve) {
      if (checkFn()) { resolve(); return; }
      var existing = document.querySelector('script[data-cmdk-src="' + src + '"]');
      if (existing) {
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', resolve, { once: true });
        return;
      }
      var el = document.createElement('script');
      el.src = src;
      el.async = true;
      el.setAttribute('data-cmdk-src', src);
      el.onload = resolve;
      el.onerror = resolve;
      document.head.appendChild(el);
    });
  }

  var dataLoading = false;
  function ensureDatasets() {
    if (dataLoading) return;
    if (window.PYXCN_DATA) return;
    dataLoading = true;
    Promise.all([
      loadScriptOnce('/data.js?v=' + DATA_VER, function () { return Boolean(window.PYXCN_DATA); }),
      // 考试已结束，暂不加载思政题库: loadScriptOnce('/sixiu-data.js?v=' + DATA_VER, function () { return Boolean(window.SIXIU_DATA); }),
    ]).then(function () {
      dataLoading = false;
      if (isOpen) renderList();
    });
  }

  var QUICK_ROUTES = [
    { title: '首页', sub: '返回 pyxcn 主页', badge: '页面', url: '/', kw: 'home 首页 index' },
    { entryId: 'calc-lab', title: '理工科计算实验室', sub: '科学计算 · 矩阵/RREF · 积分求根 · 不确定度回归', badge: '数学', url: '/calc/', kw: 'calc math 计算器 矩阵 rref 积分 求根 不确定度 回归' },
    { entryId: 'periodic-table', title: '元素周期表 & 摩尔质量', sub: '118 元素速查 · 支持结晶水摩尔质量计算', badge: '专业', url: '/periodic/', kw: 'periodic 化学 材料 元素 周期表 摩尔质量' },
    { entryId: 'tools-hub', title: '实用百宝箱', sub: '番茄钟 · JSON/Base64/JWT · SHA-256 · 换算 · 对比', badge: '工具', url: '/tools/', kw: 'tools 工具 番茄钟 json base64 jwt sha256 哈希 换算 进制 密码 diff 对比 色彩' },
    { entryId: 'tool-drop', title: 'Drop 跨设备快传', sub: '微软风格对话流 · 文字永久 · 文件 30 分钟', badge: '工具', url: '/drop/', kw: 'drop 快传 文件 传字' },
    { entryId: 'zone-mc', title: 'Minecraft', sub: '集美中学 & 厦门二中 3D 模拟投影目录', badge: 'MC', url: '/mc/', kw: 'mc minecraft 校园' },
    { entryId: 'zone-mc', title: '集美中学（Minecraft）', sub: '3D WebGL 体素投影与 2D 坐标地图', badge: 'MC', url: '/mc/world/jimei/', kw: 'mc minecraft 集美 3d' },
    { entryId: 'zone-mc', title: '厦门二中（Minecraft）', sub: '3D WebGL 体素投影与 2D 坐标地图', badge: 'MC', url: '/mc/world/xm2z/', kw: 'mc minecraft 厦门 二中 3d' },
    { entryId: 'zone-wows', title: 'WoWS', sub: '国服查水表 · 录像复盘 · 反和谐舰船图鉴', badge: 'WoWS', url: '/wows/', kw: 'wows 战舰世界' },
    { entryId: 'zone-wows', title: 'WoWS 国服查水表', sub: '随机战（PvP）/ 联合作战（PvE）/ 排位赛', badge: 'WoWS', url: '/wows/stats/', kw: 'wows 水表 战绩 随机战 pvp pve 排位' },
    { entryId: 'zone-wows', title: 'WoWS 录像复盘', sub: '.wowsreplay 本地解密时间轴复盘', badge: 'WoWS', url: '/wows/replay/', kw: 'wows 录像 replay 复盘' },
    { entryId: 'zone-wows', title: 'WoWS 舰船图鉴 & 对比', sub: '1,058 艘反和谐真名图鉴与双船对比', badge: 'WoWS', url: '/wows/ships/', kw: 'wows 舰船 图鉴 对比 浩舰 大和 岛风' },
    { entryId: 'cloud-note', title: '在线云记事本', sub: '/note/ 免登录多端同步传字', badge: '工具', url: '/note/', kw: 'note 记事本 剪贴板 同步' },
    { entryId: 'tool-2fa-totp', title: '2FA 动态验证码', sub: 'TOTP 30 秒本地计算，密钥不上传', badge: '工具', url: '/2fa/', kw: '2fa totp 验证码 令牌' },
    { entryId: 'game-2048', title: '2048 小游戏', sub: '本地自动存档 + 全站排行榜', badge: '游戏', url: '/play/', kw: '2048 play 游戏' },
    { title: '油猴脚本目录', sub: '超星 DeepSeek 版 · U校园防判0版', badge: '脚本', url: '/scripts/', kw: 'scripts 油猴 脚本' },
    { entryId: 'tool-google-search', title: '谷歌测速搜', sub: '谷歌搜索 · 国内直连延迟检测', badge: '工具', url: '/search/', kw: 'google 谷歌 搜索 延迟 测速' },
    { entryId: 'sixiu-material-analysis-29', title: '《思想道德与法治》复习专题', sub: '29 道材料分析题精读与遮挡自测', badge: '公共课', url: '/public/politics/', kw: '政治 思政 思修 politics' },
    { entryId: 'article-cyber-museum-zihan-meng', title: '赛博博物馆展品——孟子涵', sub: '相关材料汇编与图片预览', badge: '文章', url: '/articles/cyber-museum-zihan-meng/', kw: '文章 孟子涵 赛博博物馆' },
  ];

  function injectStyles() {
    if (document.getElementById('pyxcn-cmdk-style')) return;
    var style = document.createElement('style');
    style.id = 'pyxcn-cmdk-style';
    style.textContent =
      '.pyxcn-cmdk-backdrop{position:fixed;inset:0;z-index:9990;background:rgba(15,18,24,0.48);' +
      'backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:none;align-items:flex-start;' +
      'justify-content:center;padding:10vh 14px 20px;}' +
      '.pyxcn-cmdk-backdrop.open{display:flex;}' +
      '.pyxcn-cmdk-dialog{width:100%;max-width:600px;background:#fff;color:#1D2129;border:1px solid #E5E6EB;' +
      'border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,0.22);overflow:hidden;display:flex;flex-direction:column;' +
      'max-height:76dvh;font-family:"MiSans",Inter,-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;}' +
      'html[data-theme="dark"] .pyxcn-cmdk-dialog{background:#232326;color:rgba(255,255,255,0.92);border-color:rgba(255,255,255,0.12);}' +
      '.pyxcn-cmdk-input-wrap{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #EDF0F5;}' +
      'html[data-theme="dark"] .pyxcn-cmdk-input-wrap{border-bottom-color:rgba(255,255,255,0.08);}' +
      '.pyxcn-cmdk-input{flex:1;min-width:0;border:none;outline:none;background:transparent;font-size:16px;color:inherit;}' +
      '.pyxcn-cmdk-esc{font-size:11px;padding:2px 6px;border-radius:5px;border:1px solid #E5E6EB;color:#86909C;background:transparent;cursor:pointer;}' +
      'html[data-theme="dark"] .pyxcn-cmdk-esc{border-color:rgba(255,255,255,0.16);color:rgba(255,255,255,0.55);}' +
      '.pyxcn-cmdk-list{overflow-y:auto;padding:6px;display:flex;flex-direction:column;gap:2px;}' +
      '.pyxcn-cmdk-group{padding:6px 10px 3px;font-size:11px;font-weight:700;color:#86909C;letter-spacing:0.03em;}' +
      '.pyxcn-cmdk-item{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:9px 10px;' +
      'border:none;border-radius:9px;background:transparent;color:inherit;cursor:pointer;font-size:13.5px;}' +
      '.pyxcn-cmdk-item.active,.pyxcn-cmdk-item:hover{background:rgba(126,211,33,0.14);}' +
      '.pyxcn-cmdk-item.is-calc{background:rgba(22,93,255,0.08);border:1px solid rgba(22,93,255,0.16);}' +
      '.pyxcn-cmdk-item.is-calc.active{background:rgba(22,93,255,0.16);}' +
      '.pyxcn-cmdk-main{flex:1;min-width:0;}' +
      '.pyxcn-cmdk-title{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '.pyxcn-cmdk-sub{font-size:12px;color:#86909C;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      'html[data-theme="dark"] .pyxcn-cmdk-sub{color:rgba(255,255,255,0.52);}' +
      '.pyxcn-cmdk-badge{font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;background:#F2F3F5;color:#4E5969;flex-shrink:0;}' +
      'html[data-theme="dark"] .pyxcn-cmdk-badge{background:#323236;color:rgba(255,255,255,0.72);}' +
      '.pyxcn-cmdk-empty{padding:26px 14px;text-align:center;color:#86909C;font-size:13px;}' +
      '.pyxcn-cmdk-foot{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;' +
      'padding:8px 14px;border-top:1px solid #EDF0F5;font-size:11.5px;color:#86909C;background:#FAFBFC;}' +
      'html[data-theme="dark"] .pyxcn-cmdk-foot{border-top-color:rgba(255,255,255,0.08);background:#1D1D20;color:rgba(255,255,255,0.48);}' +
      '@media (max-width:640px){.pyxcn-cmdk-backdrop{padding-top:6vh;}.pyxcn-cmdk-foot .hide-sm{display:none;}}';
    document.head.appendChild(style);
  }

  var backdrop, inputEl, listEl;
  var isOpen = false;
  var activeIdx = 0;
  var currentItems = [];

  function buildDom() {
    injectStyles();
    backdrop = document.createElement('div');
    backdrop.className = 'pyxcn-cmdk-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', '全局命令面板');
    backdrop.innerHTML =
      '<div class="pyxcn-cmdk-dialog">' +
        '<div class="pyxcn-cmdk-input-wrap">' +
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity:.6;flex-shrink:0">' +
            '<circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>' +
          '</svg>' +
          '<input type="text" class="pyxcn-cmdk-input" id="pyxcnCmdkInput" placeholder="搜索文章 / 脚本 / 思政题 · 输入 note 名 / drop 码 / =计算公式…" autocomplete="off" spellcheck="false" />' +
          '<button type="button" class="pyxcn-cmdk-esc" id="pyxcnCmdkEsc">ESC</button>' +
        '</div>' +
        '<div class="pyxcn-cmdk-list" id="pyxcnCmdkList"></div>' +
        '<div class="pyxcn-cmdk-foot">' +
          '<span>快捷：<code>note 名字</code> · <code>drop 取件码</code> · <code>=2^10+15</code></span>' +
          '<span class="hide-sm">↑↓ 选择 · Enter 执行</span>' +
        '</div>' +
      '</div>';
    document.body.appendChild(backdrop);

    inputEl = backdrop.querySelector('#pyxcnCmdkInput');
    listEl = backdrop.querySelector('#pyxcnCmdkList');

    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) close();
    });
    backdrop.querySelector('#pyxcnCmdkEsc').addEventListener('click', close);

    inputEl.addEventListener('input', function () {
      activeIdx = 0;
      renderList();
    });
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (currentItems.length) {
          activeIdx = (activeIdx + 1) % currentItems.length;
          syncActiveDom();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (currentItems.length) {
          activeIdx = (activeIdx - 1 + currentItems.length) % currentItems.length;
          syncActiveDom();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (currentItems[activeIdx]) runItem(currentItems[activeIdx]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    });

    listEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cmdk-idx]');
      if (!btn) return;
      var idx = Number(btn.getAttribute('data-cmdk-idx'));
      if (currentItems[idx]) runItem(currentItems[idx]);
    });
  }

  function buildResults(rawQuery) {
    var q = String(rawQuery || '').trim();
    var ql = q.toLowerCase();
    var groups = [];

    // 1. Safe Math Calculator
    var calcVal = q ? safeEvalMath(q) : null;
    if (calcVal !== null) {
      var formatted = formatNumber(calcVal);
      var sub = 'Enter 复制计算结果';
      if (Number.isInteger(calcVal) && Math.abs(calcVal) <= 0x1fffffffffffff) {
        var hex = (calcVal < 0 ? '-0x' : '0x') + Math.abs(calcVal).toString(16).toUpperCase();
        var bin = Math.abs(calcVal) <= 65535 ? (' · BIN ' + (calcVal < 0 ? '-' : '') + Math.abs(calcVal).toString(2)) : '';
        sub = 'HEX ' + hex + bin + ' · Enter 复制结果';
      }
      groups.push({
        label: '计算器',
        items: [{
          title: '= ' + formatted,
          sub: sub,
          badge: '复制',
          isCalc: true,
          action: function () { copyText(formatted); },
        }],
      });
    }

    // 2. Dynamic quick commands: note <slug> / drop <code>
    var cmdItems = [];
    var noteMatch = q.match(/^note\s+(\S.*)$/i);
    if (noteMatch) {
      var slug = noteMatch[1].trim();
      cmdItems.push({
        title: '打开云记事本：/note/' + slug,
        sub: '跨设备免登录实时传字',
        badge: '直达',
        action: function () { window.location.href = '/note/' + encodeURIComponent(slug); },
      });
    }
    var dropMatch = q.match(/^drop\s+([a-zA-Z0-9_-]{4,32})$/i);
    if (dropMatch) {
      var dcode = dropMatch[1].toUpperCase();
      cmdItems.push({
        title: '进入 Drop 空间：' + dcode,
        sub: '文字 ≤ 1MB 永久 · 文件 30 分钟',
        badge: '直达',
        action: function () { window.location.href = '/drop/?code=' + encodeURIComponent(dcode); },
      });
    }
    if (!q || 'theme dark light 深色 浅色 夜间 护眼 主题 切换'.indexOf(ql) !== -1 || ql.indexOf('主题') !== -1 || ql.indexOf('夜间') !== -1 || ql.indexOf('深色') !== -1) {
      var isDark = document.documentElement.dataset.theme === 'dark';
      cmdItems.push({
        title: isDark ? '切换为浅色模式' : '切换为深色（夜间）模式',
        sub: '立即生效并记住偏好',
        badge: '动作',
        action: function () { toggleTheme(); },
      });
    }
    if (cmdItems.length) groups.push({ label: '快捷指令', items: cmdItems });

    // 3. Quick Routes
    var routeMatches = QUICK_ROUTES.filter(function (r) {
      if (!isEntryEnabled(r.entryId)) return false;
      if (!q) return true;
      return (r.title + ' ' + r.sub + ' ' + r.url + ' ' + r.kw).toLowerCase().indexOf(ql) !== -1;
    }).map(function (r) {
      return {
        title: r.title,
        sub: r.sub,
        badge: r.badge,
        action: function () { window.location.href = r.url; },
      };
    });
    if (routeMatches.length) groups.push({ label: '导航', items: routeMatches });

    // 4. Posts & Scripts from PYXCN_DATA
    if (window.PYXCN_DATA && q) {
      var postItems = (window.PYXCN_DATA.posts || []).filter(function (p) {
        if (!isEntryEnabled(p.id)) return false;
        var hay = (p.title + ' ' + (p.summary || '') + ' ' + (p.tags || []).join(' ')).toLowerCase();
        return hay.indexOf(ql) !== -1;
      }).slice(0, 8).map(function (p) {
        var targetUrl = p.url ? p.url.replace(/^\.\//, '/') : '/';
        return {
          title: p.title,
          sub: p.summary || targetUrl,
          badge: p.category === 'public' ? '公共课' : (p.category === 'articles' ? '文章' : '资料'),
          action: function () { window.location.href = targetUrl; },
        };
      });
      if (postItems.length) groups.push({ label: '文章与资料', items: postItems });

      var scriptItems = (window.PYXCN_DATA.scriptsCatalog || []).filter(function (s) {
        var hay = (s.name + ' ' + s.summary + ' ' + (s.keywords || []).join(' ')).toLowerCase();
        return hay.indexOf(ql) !== -1;
      }).map(function (s) {
        return {
          title: s.name,
          sub: s.version + ' · ' + s.summary,
          badge: '脚本',
          action: function () { window.location.href = s.detailUrl.replace(/^\.\//, '/'); },
        };
      });
      if (scriptItems.length) groups.push({ label: '油猴脚本', items: scriptItems });
    }

    // 5. Politics questions (考试已结束，暂时隐藏快捷搜索入口，保留代码)
    // if (window.SIXIU_DATA && Array.isArray(window.SIXIU_DATA.questions) && q) {
    //   var qItems = window.SIXIU_DATA.questions.filter(function (item) {
    //     var hay = (item.title + ' ' + item.caseShort + ' ' + item.summaryPoint + ' ' + (item.keywords || []).join(' ') + ' ' + item.prompt).toLowerCase();
    //     return hay.indexOf(ql) !== -1;
    //   }).slice(0, 8).map(function (item) {
    //     return {
    //       title: '第 ' + item.id + ' 题 · ' + item.title,
    //       sub: item.summaryPoint + '（' + item.caseShort + '）',
    //       badge: '考点',
    //       action: function () { window.location.href = '/public/politics/#q=' + item.id; },
    //     };
    //   });
    //   if (qItems.length) groups.push({ label: '思政材料分析题（29 题）', items: qItems });
    // }

    return groups;
  }

  function renderList() {
    var groups = buildResults(inputEl.value);
    currentItems = [];
    var html = '';
    for (var g = 0; g < groups.length; g++) {
      var grp = groups[g];
      html += '<div class="pyxcn-cmdk-group">' + esc(grp.label) + '</div>';
      for (var i = 0; i < grp.items.length; i++) {
        var it = grp.items[i];
        var flatIdx = currentItems.length;
        currentItems.push(it);
        var cls = 'pyxcn-cmdk-item' + (it.isCalc ? ' is-calc' : '') + (flatIdx === activeIdx ? ' active' : '');
        html +=
          '<button type="button" class="' + cls + '" data-cmdk-idx="' + flatIdx + '">' +
            '<div class="pyxcn-cmdk-main">' +
              '<div class="pyxcn-cmdk-title">' + esc(it.title) + '</div>' +
              '<div class="pyxcn-cmdk-sub">' + esc(it.sub) + '</div>' +
            '</div>' +
            '<span class="pyxcn-cmdk-badge">' + esc(it.badge) + '</span>' +
          '</button>';
      }
    }
    if (!currentItems.length) {
      html = '<div class="pyxcn-cmdk-empty">没有找到匹配项，试试 <code>note test</code>、<code>drop ABC123</code> 或 <code>=2^10</code></div>';
    }
    listEl.innerHTML = html;
  }

  function syncActiveDom() {
    var btns = listEl.querySelectorAll('[data-cmdk-idx]');
    for (var i = 0; i < btns.length; i++) {
      var isAct = Number(btns[i].getAttribute('data-cmdk-idx')) === activeIdx;
      btns[i].classList.toggle('active', isAct);
      if (isAct && btns[i].scrollIntoView) btns[i].scrollIntoView({ block: 'nearest' });
    }
  }

  function runItem(it) {
    close();
    it.action();
  }

  function open() {
    if (!backdrop) buildDom();
    ensureDatasets();
    isOpen = true;
    activeIdx = 0;
    backdrop.classList.add('open');
    inputEl.value = '';
    renderList();
    setTimeout(function () { inputEl.focus(); }, 10);
  }

  function close() {
    if (!backdrop) return;
    isOpen = false;
    backdrop.classList.remove('open');
  }

  function toggle() {
    if (isOpen) close(); else open();
  }

  window.PYXCN_CMDK = { open: open, close: close, toggle: toggle };

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      toggle();
    }
  });

  // ---------------- OPPO Watch X3 detection & ?watch=1 / ?watch=0 preview ----------------
  (function initWatchMode() {
    try {
      var params = typeof URLSearchParams === 'function' ? new URLSearchParams(location.search) : null;
      var flag = params ? params.get('watch') : null;
      var isWatchUa = /OPPO.*Watch|WearOS|Watch\s*X|OWW|OWX/i.test(navigator.userAgent || '');
      var watchLink = document.querySelector('link[href*="/watch.css"]');
      if (flag === '0') {
        if (watchLink) watchLink.media = 'not all';
        document.documentElement.classList.remove('watch-mode');
      } else if (flag === '1' || isWatchUa) {
        if (watchLink) watchLink.media = 'all';
        document.documentElement.classList.add('watch-mode');
      }
    } catch (e) {}
  })();
})();
