/* Shared WebGL 1.0 3D voxel projection & 2D coordinate map viewer for /mc/world/* subpages */
window.initMcCampusViewer = function initMcCampusViewer(campusId) {
  'use strict';
  var THEME_KEY = 'pyxcn_theme';
  var themeBtn = document.getElementById('themeBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      var m = document.getElementById('themeColorMeta');
      if (m) m.setAttribute('content', next === 'dark' ? '#1E1F22' : '#FFFFFF');
      try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
    });
  }

  var viewportCard = document.getElementById('viewportCard');
  var glCanvas = document.getElementById('glCanvas');
  var mapCanvas = document.getElementById('map2d');
  var coordHud = document.getElementById('coordHud');
  var hintHud = document.getElementById('hintHud');
  var loadingMask = document.getElementById('loadingMask');
  var statsGrid = document.getElementById('statsGrid');
  var heightScaleInput = document.getElementById('heightScale');
  var heightValEl = document.getElementById('heightVal');
  var skyBtn = document.getElementById('skyBtn');
  var viewBtns = document.getElementById('viewBtns');
  var heightWrap = document.getElementById('heightWrap');

  var currentMode = '3d';
  var currentCampus = null;

  var SKIES = [
    { name: '白天', bg: [0.76, 0.87, 0.98], light: [0.55, 0.85, 0.42], amb: 0.56, diff: 0.52 },
    { name: '黄昏', bg: [0.95, 0.68, 0.48], light: [0.85, 0.36, 0.38], amb: 0.42, diff: 0.64 },
    { name: '夜晚', bg: [0.06, 0.08, 0.14], light: [0.35, 0.80, -0.45], amb: 0.28, diff: 0.38 },
  ];
  var skyIdx = 0;

  var gl = glCanvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: false });
  var prog = null, vboPos = null, vboCol = null, vboNor = null, vertexCount = 0;
  var locPos, locCol, locNor, uMvp, uLightDir, uAmb, uDiff;
  var cam = { yaw: 0.65, pitch: 0.62, dist: 230, targetX: 0, targetZ: 0 };
  var heightScale = 1.2;

  function compileShader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function initGL() {
    if (!gl) { hintHud.textContent = '浏览器不支持 WebGL，已切换 2D 地图'; setMode('2d'); return; }
    var vs =
      'attribute vec3 aPos;\nattribute vec3 aCol;\nattribute vec3 aNor;\nuniform mat4 uMvp;\n' +
      'varying vec3 vCol;\nvarying vec3 vNor;\n' +
      'void main(){ vCol=aCol; vNor=aNor; gl_Position=uMvp*vec4(aPos,1.0); }';
    var fs =
      'precision mediump float;\nuniform vec3 uLightDir;\nuniform float uAmb;\nuniform float uDiff;\n' +
      'varying vec3 vCol;\nvarying vec3 vNor;\n' +
      'void main(){ float d=max(dot(normalize(vNor),normalize(uLightDir)),0.0); vec3 c=vCol*(uAmb+uDiff*d); gl_FragColor=vec4(c,1.0); }';
    prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    locPos = gl.getAttribLocation(prog, 'aPos');
    locCol = gl.getAttribLocation(prog, 'aCol');
    locNor = gl.getAttribLocation(prog, 'aNor');
    uMvp = gl.getUniformLocation(prog, 'uMvp');
    uLightDir = gl.getUniformLocation(prog, 'uLightDir');
    uAmb = gl.getUniformLocation(prog, 'uAmb');
    uDiff = gl.getUniformLocation(prog, 'uDiff');
    vboPos = gl.createBuffer();
    vboCol = gl.createBuffer();
    vboNor = gl.createBuffer();
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
  }

  function buildMesh(campus) {
    if (!gl || !campus) return;
    var gw = campus.gw, gh = campus.gh, raw = campus.raw, meta = campus.meta;
    var yOff = meta.yOffset || 16;
    var posArr = [], colArr = [], norArr = [];
    var halfW = gw / 2, halfH = gh / 2;
    var stepH = (1 / (meta.step || 3)) * heightScale;

    function getCell(x, z) {
      if (x < 0 || z < 0 || x >= gw || z >= gh) return [0, 110, 155, 65];
      var i = (z * gw + x) * 4;
      return [raw[i] - yOff, raw[i + 1], raw[i + 2], raw[i + 3]];
    }
    function pushQuad(x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, nx,ny,nz, r,g,b, shade) {
      var cr = (r / 255) * shade, cg = (g / 255) * shade, cb = (b / 255) * shade;
      posArr.push(x0,y0,z0, x1,y1,z1, x2,y2,z2, x0,y0,z0, x2,y2,z2, x3,y3,z3);
      for (var k = 0; k < 6; k++) { colArr.push(cr, cg, cb); norArr.push(nx, ny, nz); }
    }

    for (var gz = 0; gz < gh; gz++) {
      for (var gx = 0; gx < gw; gx++) {
        var c = getCell(gx, gz);
        var h = c[0] * stepH;
        var x0 = gx - halfW, x1 = x0 + 1;
        var z0 = gz - halfH, z1 = z0 + 1;
        pushQuad(x0,h,z1, x1,h,z1, x1,h,z0, x0,h,z0, 0,1,0, c[1],c[2],c[3], 1.0);
        var nN = getCell(gx, gz - 1)[0] * stepH;
        if (h > nN) pushQuad(x1,nN,z0, x0,nN,z0, x0,h,z0, x1,h,z0, 0,0,-1, c[1],c[2],c[3], 0.80);
        var nS = getCell(gx, gz + 1)[0] * stepH;
        if (h > nS) pushQuad(x0,nS,z1, x1,nS,z1, x1,h,z1, x0,h,z1, 0,0,1, c[1],c[2],c[3], 0.84);
        var nW = getCell(gx - 1, gz)[0] * stepH;
        if (h > nW) pushQuad(x0,nW,z0, x0,nW,z1, x0,h,z1, x0,h,z0, -1,0,0, c[1],c[2],c[3], 0.74);
        var nE = getCell(gx + 1, gz)[0] * stepH;
        if (h > nE) pushQuad(x1,nE,z1, x1,nE,z0, x1,h,z0, x1,h,z1, 1,0,0, c[1],c[2],c[3], 0.78);
      }
    }

    vertexCount = posArr.length / 3;
    gl.bindBuffer(gl.ARRAY_BUFFER, vboPos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(posArr), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, vboCol);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colArr), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(locCol);
    gl.vertexAttribPointer(locCol, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, vboNor);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norArr), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(locNor);
    gl.vertexAttribPointer(locNor, 3, gl.FLOAT, false, 0, 0);

    hintHud.textContent = meta.name + ' · ' + vertexCount.toLocaleString() + ' 顶点';
  }

  function matMul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) {
      for (var r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  }
  function perspective(fov, aspect, near, far) {
    var f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
  }
  function lookAt(ex,ey,ez, tx,ty,tz) {
    var fx=tx-ex, fy=ty-ey, fz=tz-ez;
    var fl=Math.hypot(fx,fy,fz)||1; fx/=fl; fy/=fl; fz/=fl;
    var sx=-fz, sy=0, sz=fx;
    var sl=Math.hypot(sx,sy,sz)||1; sx/=sl; sz/=sl;
    var ux=sy*fz-sz*fy, uy=sz*fx-sx*fz, uz=sx*fy-sy*fx;
    return new Float32Array([
      sx, ux, -fx, 0,
      sy, uy, -fy, 0,
      sz, uz, -fz, 0,
      -(sx*ex+sy*ey+sz*ez), -(ux*ex+uy*ey+uz*ez), fx*ex+fy*ey+fz*ez, 1
    ]);
  }

  function draw3D() {
    if (!gl || !vertexCount || currentMode !== '3d') return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.floor(glCanvas.clientWidth * dpr));
    var h = Math.max(1, Math.floor(glCanvas.clientHeight * dpr));
    if (glCanvas.width !== w || glCanvas.height !== h) { glCanvas.width = w; glCanvas.height = h; }
    gl.viewport(0, 0, w, h);
    var sky = SKIES[skyIdx];
    gl.clearColor(sky.bg[0], sky.bg[1], sky.bg[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var ex = cam.targetX + cam.dist * Math.cos(cam.pitch) * Math.sin(cam.yaw);
    var ey = 4 + cam.dist * Math.sin(cam.pitch);
    var ez = cam.targetZ + cam.dist * Math.cos(cam.pitch) * Math.cos(cam.yaw);
    var mvp = matMul(perspective(0.75, w / h, 2, 1600), lookAt(ex, ey, ez, cam.targetX, 2, cam.targetZ));
    gl.uniformMatrix4fv(uMvp, false, mvp);
    gl.uniform3fv(uLightDir, sky.light);
    gl.uniform1f(uAmb, sky.amb);
    gl.uniform1f(uDiff, sky.diff);
    gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
  }

  var map2dCtx = mapCanvas.getContext('2d');
  var offscreenMap = null;
  var m2d = { zoom: 0, ox: 0, oy: 0 };

  function build2DMap(campus) {
    offscreenMap = document.createElement('canvas');
    offscreenMap.width = campus.gw;
    offscreenMap.height = campus.gh;
    var ctx = offscreenMap.getContext('2d');
    var img = ctx.createImageData(campus.gw, campus.gh);
    var raw = campus.raw, yOff = campus.meta.yOffset || 16;
    for (var z = 0; z < campus.gh; z++) {
      for (var x = 0; x < campus.gw; x++) {
        var i = (z * campus.gw + x) * 4;
        var h = raw[i] - yOff;
        var hW = x > 0 ? raw[i - 4] - yOff : h;
        var hN = z > 0 ? raw[i - campus.gw * 4] - yOff : h;
        var shade = Math.max(0.72, Math.min(1.18, 1 + ((h - hW) + (h - hN)) * 0.04));
        img.data[i] = Math.min(255, Math.round(raw[i + 1] * shade));
        img.data[i + 1] = Math.min(255, Math.round(raw[i + 2] * shade));
        img.data[i + 2] = Math.min(255, Math.round(raw[i + 3] * shade));
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    m2d.zoom = 0; m2d.ox = 0; m2d.oy = 0;
  }

  function draw2D() {
    if (!offscreenMap || currentMode !== '2d') return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.floor(mapCanvas.clientWidth * dpr));
    var h = Math.max(1, Math.floor(mapCanvas.clientHeight * dpr));
    if (mapCanvas.width !== w || mapCanvas.height !== h) { mapCanvas.width = w; mapCanvas.height = h; }
    var ctx = map2dCtx;
    ctx.fillStyle = '#181c24';
    ctx.fillRect(0, 0, w, h);
    if (m2d.zoom <= 0) m2d.zoom = Math.min(w / offscreenMap.width, h / offscreenMap.height) * 0.94;
    var dw = offscreenMap.width * m2d.zoom;
    var dh = offscreenMap.height * m2d.zoom;
    var dx = (w - dw) / 2 + m2d.ox * dpr;
    var dy = (h - dh) / 2 + m2d.oy * dpr;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(offscreenMap, dx, dy, dw, dh);
  }

  function setMode(mode) {
    currentMode = mode;
    viewportCard.classList.toggle('mode-2d', mode === '2d');
    viewBtns.style.display = mode === '3d' ? 'flex' : 'none';
    heightWrap.style.display = mode === '3d' ? 'inline-flex' : 'none';
    document.querySelectorAll('#modeSeg button').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-mode') === mode);
    });
    if (mode === '3d') { coordHud.textContent = '拖拽旋转 · 滚轮/双指缩放'; draw3D(); }
    else { coordHud.textContent = '移动查看 MC (X, Y, Z) 坐标'; draw2D(); }
  }

  var dragging = false, lx = 0, ly = 0, pinchDist = 0;
  viewportCard.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button, input')) return;
    dragging = true; lx = e.clientX; ly = e.clientY;
    viewportCard.setPointerCapture(e.pointerId);
  });
  viewportCard.addEventListener('pointermove', function (e) {
    if (currentMode === '2d' && currentCampus && offscreenMap) {
      var rect = mapCanvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var dw = offscreenMap.width * m2d.zoom / dpr;
      var dh = offscreenMap.height * m2d.zoom / dpr;
      var dx = (rect.width - dw) / 2 + m2d.ox;
      var dy = (rect.height - dh) / 2 + m2d.oy;
      var gx = Math.floor((e.clientX - rect.left - dx) / (dw / offscreenMap.width));
      var gz = Math.floor((e.clientY - rect.top - dy) / (dh / offscreenMap.height));
      if (gx >= 0 && gz >= 0 && gx < currentCampus.gw && gz < currentCampus.gh) {
        var meta = currentCampus.meta;
        var wx = meta.minX + gx * meta.step;
        var wz = meta.minZ + gz * meta.step;
        var wy = meta.baseY + (currentCampus.raw[(gz * currentCampus.gw + gx) * 4] - meta.yOffset);
        coordHud.textContent = 'MC 坐标: X=' + wx + '  Y=' + wy + '  Z=' + wz;
      }
    }
    if (!dragging) return;
    var ddx = e.clientX - lx, ddy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    if (currentMode === '3d') {
      cam.yaw -= ddx * 0.008;
      cam.pitch = Math.max(0.14, Math.min(1.48, cam.pitch + ddy * 0.008));
      draw3D();
    } else {
      m2d.ox += ddx; m2d.oy += ddy; draw2D();
    }
  });
  viewportCard.addEventListener('pointerup', function () { dragging = false; });
  viewportCard.addEventListener('pointercancel', function () { dragging = false; });
  viewportCard.addEventListener('wheel', function (e) {
    e.preventDefault();
    if (currentMode === '3d') {
      cam.dist = Math.max(55, Math.min(680, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
      draw3D();
    } else {
      m2d.zoom = Math.max(0.5, Math.min(20, m2d.zoom * (e.deltaY > 0 ? 0.88 : 1.14)));
      draw2D();
    }
  }, { passive: false });
  viewportCard.addEventListener('touchmove', function (e) {
    if (e.touches.length === 2) {
      var dx = e.touches[0].clientX - e.touches[1].clientX;
      var dy = e.touches[0].clientY - e.touches[1].clientY;
      var d = Math.hypot(dx, dy);
      if (pinchDist > 0) {
        var ratio = pinchDist / d;
        if (currentMode === '3d') { cam.dist = Math.max(55, Math.min(680, cam.dist * ratio)); draw3D(); }
        else { m2d.zoom = Math.max(0.5, Math.min(20, m2d.zoom / ratio)); draw2D(); }
      }
      pinchDist = d;
    }
  }, { passive: true });
  viewportCard.addEventListener('touchend', function () { pinchDist = 0; });

  document.getElementById('modeSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-mode]');
    if (b) setMode(b.getAttribute('data-mode'));
  });
  viewBtns.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-preset]');
    if (!b || !currentCampus) return;
    var p = b.getAttribute('data-preset');
    if (p === 'iso') { cam.yaw = 0.65; cam.pitch = 0.62; cam.dist = Math.max(currentCampus.gw, currentCampus.gh) * 1.12; }
    else if (p === 'top') { cam.yaw = 0; cam.pitch = 1.46; cam.dist = Math.max(currentCampus.gw, currentCampus.gh) * 1.18; }
    else if (p === 'low') { cam.yaw = 0.4; cam.pitch = 0.24; cam.dist = Math.max(currentCampus.gw, currentCampus.gh) * 0.92; }
    draw3D();
  });
  skyBtn.addEventListener('click', function () {
    skyIdx = (skyIdx + 1) % SKIES.length;
    skyBtn.textContent = '光照：' + SKIES[skyIdx].name;
    draw3D();
  });
  heightScaleInput.addEventListener('input', function () {
    heightScale = Number(heightScaleInput.value) || 1.2;
    heightValEl.textContent = heightScale.toFixed(1) + 'x';
    if (currentCampus) { buildMesh(currentCampus); draw3D(); }
  });
  window.addEventListener('resize', function () { draw3D(); draw2D(); });

  initGL();
  fetch('/mc/data/campuses.json')
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var meta = (d.campuses || []).find(function (c) { return c.id === campusId; });
      if (!meta) throw new Error('Campus not found: ' + campusId);
      var binUrl = '/mc/data/' + meta.file.replace(/^\.\/data\//, '');
      return fetch(binUrl).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        return { meta: meta, raw: new Uint8Array(buf), gw: meta.gw, gh: meta.gh };
      });
    })
    .then(function (campus) {
      currentCampus = campus;
      var m = campus.meta;
      buildMesh(campus);
      build2DMap(campus);
      statsGrid.innerHTML =
        '<div class="stat-card"><span>当前校区</span><b>' + m.name + '</b></div>' +
        '<div class="stat-card"><span>MC 坐标 X 范围</span><b>' + m.minX + ' ~ ' + m.maxX + '</b></div>' +
        '<div class="stat-card"><span>MC 坐标 Z 范围</span><b>' + m.minZ + ' ~ ' + m.maxZ + '</b></div>' +
        '<div class="stat-card"><span>高度 Y（基准 ' + m.baseY + '）</span><b>' + m.minY + ' ~ ' + m.maxY + '</b></div>' +
        '<div class="stat-card"><span>已建造列数</span><b>' + m.builtCols.toLocaleString() + ' 格</b></div>';
      cam.dist = Math.max(campus.gw, campus.gh) * 1.12;
      draw3D();
      draw2D();
      loadingMask.classList.add('hidden');
    })
    .catch(function () {
      loadingMask.textContent = '加载校区数据失败，请刷新重试';
    });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  }
};
