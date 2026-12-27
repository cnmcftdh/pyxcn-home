/* Browser & Node compatible .wowsreplay decryptor & timeline engine (zero dependencies) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WowsReplayEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var BF_KEY = new Uint8Array([
    0x29, 0xB7, 0xC9, 0x09, 0x38, 0x3F, 0x84, 0x88,
    0xFA, 0x98, 0xEC, 0x4E, 0x13, 0x19, 0x79, 0xFB,
  ]);
  var BF_TABLES_B64 = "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";
  var BF_CACHE = null;

  function decodeBase64(b64) {
    if (typeof atob === 'function') {
      var bin = atob(b64);
      var out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }

  function getInitialTables() {
    if (BF_CACHE) return BF_CACHE;
    var raw = decodeBase64(BF_TABLES_B64);
    var dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    var words = new Uint32Array(1042);
    for (var i = 0; i < 1042; i++) words[i] = dv.getUint32(i * 4, false);
    BF_CACHE = words;
    return words;
  }

  function makeCipher(keyBytes) {
    var w = getInitialTables();
    var P = new Uint32Array(w.subarray(0, 18));
    var S0 = new Uint32Array(w.subarray(18, 274));
    var S1 = new Uint32Array(w.subarray(274, 530));
    var S2 = new Uint32Array(w.subarray(530, 786));
    var S3 = new Uint32Array(w.subarray(786, 1042));

    function F(x) {
      var h = (S0[(x >>> 24) & 0xFF] + S1[(x >>> 16) & 0xFF]) >>> 0;
      return ((h ^ S2[(x >>> 8) & 0xFF]) + S3[x & 0xFF]) >>> 0;
    }

    function enc(xl, xr) {
      for (var i = 0; i < 16; i++) {
        xl = (xl ^ P[i]) >>> 0;
        xr = (F(xl) ^ xr) >>> 0;
        var t = xl; xl = xr; xr = t;
      }
      var u = xl; xl = xr; xr = u;
      return [(xl ^ P[17]) >>> 0, (xr ^ P[16]) >>> 0];
    }

    function dec(xl, xr) {
      for (var i = 17; i > 1; i--) {
        xl = (xl ^ P[i]) >>> 0;
        xr = (F(xl) ^ xr) >>> 0;
        var t = xl; xl = xr; xr = t;
      }
      var u = xl; xl = xr; xr = u;
      return [(xl ^ P[0]) >>> 0, (xr ^ P[1]) >>> 0];
    }

    var j = 0;
    for (var i = 0; i < 18; i++) {
      var data = 0;
      for (var k = 0; k < 4; k++) {
        data = ((data << 8) | keyBytes[j]) >>> 0;
        j = (j + 1) % keyBytes.length;
      }
      P[i] = (P[i] ^ data) >>> 0;
    }

    var l = 0, r = 0, pair;
    for (i = 0; i < 18; i += 2) {
      pair = enc(l, r); l = pair[0]; r = pair[1];
      P[i] = l; P[i + 1] = r;
    }
    var boxes = [S0, S1, S2, S3];
    for (var b = 0; b < 4; b++) {
      for (i = 0; i < 256; i += 2) {
        pair = enc(l, r); l = pair[0]; r = pair[1];
        boxes[b][i] = l; boxes[b][i + 1] = r;
      }
    }
    return dec;
  }

  function decryptBlockStream(encBytes) {
    var dec = makeCipher(BF_KEY);
    var usable = encBytes.length - (encBytes.length % 8);
    var out = new Uint8Array(usable);
    var dvIn = new DataView(encBytes.buffer, encBytes.byteOffset, usable);
    var dvOut = new DataView(out.buffer, out.byteOffset, usable);
    var prevL = 0, prevR = 0;
    for (var off = 0; off < usable; off += 8) {
      var cl = dvIn.getUint32(off, false);
      var cr = dvIn.getUint32(off + 4, false);
      var d = dec(cl, cr);
      var pl = (d[0] ^ prevL) >>> 0;
      var pr = (d[1] ^ prevR) >>> 0;
      dvOut.setUint32(off, pl, false);
      dvOut.setUint32(off + 4, pr, false);
      prevL = pl;
      prevR = pr;
    }
    return out;
  }

  var MAP_NAMES_ZH = {
    '01_solomon_islands': '所罗门群岛',
    '02_area': '大竞赛',
    '04_archipelago': '群岛',
    '05_ring': '环',
    '08_ne_passage': '海峡',
    '10_ne_big_race': '大竞赛',
    '13_oc_new_dawn': '新的黎明',
    '14_atlantic': '大西洋',
    '15_ne_north': '北方水域',
    '16_oc_new_dawn': '新的黎明',
    '17_na_fault_line': '断层线',
    '18_ne_ice_islands': '冰岛',
    '19_oc_prey': '陷阱',
    '20_ne_two_brothers': '两兄弟',
    '22_tierra_del_fuego': '火地岛',
    '23_shards': '碎钻群岛',
    '25_sea_hope': '命运之海',
    '28_naval_mission': '大西洋航线',
    '34_oc_islands': '群岛',
    '35_ne_north_winter': '北方群岛',
    '37_ridge': '崇山峻岭',
    '38_canada': '碎冰',
    '40_okinawa': '冲绳',
    '41_conquest': '三叉戟',
    '42_neighbors': '邻海',
    '44_path_warrior': '勇士之路',
    '45_zigzag': '环礁',
    '46_estuary': '河口',
    '47_sleeping_giant': '沉睡的巨人',
    '50_gold_harbor': '避风港',
    '51_greece': '希腊',
    '52_britain': '北方之海',
    '53_shoreside': '奥古斯塔皇后湾',
    '54_faroe': '法罗群岛',
    '55_seychelles': '塞舌尔',
    '56_kamchatka': '堪察加',
    's01_navalbase': '“纽波特”海军基地',
    's02_naval_base': '“纽波特”海军基地',
    's03_barents': '巴伦支海',
  };

  var BATTLE_TYPE_ZH = {
    pvp: '随机战',
    pve: '联合作战',
    brawl: '对决',
    ranked: '排位赛',
    rank: '排位赛',
    rank_solo: '排位赛',
    clan: '军团战',
    event: '行动',
    pve_premade: '行动',
    coop: '联合作战',
  };

  function resolveMapNameZh(raw) {
    if (!raw) return '未知海域';
    var key = String(raw).toLowerCase();
    if (MAP_NAMES_ZH[key]) return MAP_NAMES_ZH[key];
    for (var k in MAP_NAMES_ZH) {
      if (key.indexOf(k) !== -1) return MAP_NAMES_ZH[k];
    }
    return String(raw).replace(/^\d+_/, '').replace(/_/g, ' ');
  }

  function resolveBattleTypeZh(meta) {
    var mg = String((meta && meta.matchGroup) || '').toLowerCase();
    if (BATTLE_TYPE_ZH[mg]) return BATTLE_TYPE_ZH[mg];
    var gt = String((meta && meta.gameType) || '').toLowerCase();
    if (gt.indexOf('rank') !== -1) return '排位赛';
    if (gt.indexOf('clan') !== -1) return '军团战';
    if (gt.indexOf('brawl') !== -1) return '对决';
    if (gt.indexOf('coop') !== -1 || gt.indexOf('pve') !== -1) return '联合作战';
    if (gt.indexOf('scenario') !== -1 || gt.indexOf('event') !== -1) return '行动';
    return mg ? mg.toUpperCase() : '随机战';
  }

  async function inflateOnce(slice) {
    var ds = new DecompressionStream('deflate');
    var reader = ds.readable.getReader();
    var writer = ds.writable.getWriter();
    var chunks = [];
    var total = 0;

    var writeDone = (async function () {
      var CHUNK = 65536;
      for (var off = 0; off < slice.byteLength; off += CHUNK) {
        await writer.write(slice.subarray(off, Math.min(slice.byteLength, off + CHUNK)));
      }
      await writer.close();
    })().catch(function () {});

    var readErr = null;
    try {
      while (true) {
        var step = await reader.read();
        if (step.done) break;
        if (step.value && step.value.byteLength) {
          chunks.push(step.value);
          total += step.value.byteLength;
        }
      }
    } catch (err) {
      readErr = err;
    }
    await writeDone;

    var merged = new Uint8Array(total);
    var pos = 0;
    for (var i = 0; i < chunks.length; i++) {
      merged.set(chunks[i], pos);
      pos += chunks[i].byteLength;
    }
    return { data: merged, total: total, err: readErr };
  }

  async function inflateZlib(bytes, expectedSize) {
    if (typeof DecompressionStream !== 'undefined') {
      // 1) Try trimming 0..7 trailing Blowfish padding bytes so DecompressionStream sees exact zlib EOF
      var lastErr = null;
      var best = null;
      var maxTrim = Math.min(7, Math.max(0, bytes.byteLength - 8));
      for (var trim = 0; trim <= maxTrim; trim++) {
        var res = await inflateOnce(trim === 0 ? bytes : bytes.subarray(0, bytes.byteLength - trim));
        if (!res.err && res.total > 0) {
          return res.data;
        }
        if (res.total > 0 && (!best || res.total > best.total)) {
          best = res;
        }
        lastErr = res.err;
      }
      // 2) Fallback: if stream already decoded >=95% of expectedSize despite trailing junk, accept it
      if (best && ((expectedSize && best.total >= expectedSize * 0.95) || (!expectedSize && best.total > 1024))) {
        return best.data;
      }
      throw lastErr || new Error('zlib 解压失败');
    }
    if (typeof require === 'function') {
      var zlib = require('zlib');
      var b = zlib.inflateSync(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
      return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
    }
    throw new Error('当前浏览器不支持 DecompressionStream(deflate)');
  }

  function parseHeader(arrayBuf) {
    var bytes = new Uint8Array(arrayBuf);
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.byteLength < 12) throw new Error('文件过小，不是有效的 .wowsreplay 录像');
    var magic = dv.getUint32(0, true);
    if (magic !== 0x11343212) {
      throw new Error('录像文件头魔数不匹配 (0x' + magic.toString(16) + ')');
    }
    var blockCount = dv.getUint32(4, true);
    var off = 8;
    var decoder = new TextDecoder('utf-8');
    var meta = null;
    for (var i = 0; i < blockCount; i++) {
      if (off + 4 > bytes.byteLength) break;
      var blen = dv.getUint32(off, true);
      off += 4;
      if (off + blen > bytes.byteLength) break;
      if (i === 0) {
        meta = JSON.parse(decoder.decode(bytes.subarray(off, off + blen)));
      }
      off += blen;
    }
    if (!meta) throw new Error('无法读取录像元数据 JSON');
    if (off + 8 > bytes.byteLength) {
      return { meta: meta, compressed: null, decompSize: 0 };
    }
    var decompSize = dv.getUint32(off, true);
    var compSize = dv.getUint32(off + 4, true);
    var end = Math.min(bytes.byteLength, off + 8 + compSize);
    return { meta: meta, decompSize: decompSize, compSize: compSize, encrypted: bytes.subarray(off + 8, end) };
  }

  function parsePackets(decomp, meta) {
    var dv = new DataView(decomp.buffer, decomp.byteOffset, decomp.byteLength);
    var len = decomp.byteLength;
    var vehByShipId = new Map();
    var vehicles = Array.isArray(meta.vehicles) ? meta.vehicles : [];
    for (var vi = 0; vi < vehicles.length; vi++) {
      vehByShipId.set(vehicles[vi].shipId >>> 0, vehicles[vi]);
    }

    var entityInfo = new Map(); // eid -> { eid, name, shipId, relation, isPlayer, isBot }
    var tracks = new Map(); // eid -> Array<[t, x, z, yaw]>
    var lastSavedT = new Map(); // eid -> last sampled clock
    var events = []; // Array<{ t, kind, eid, x, z, tx, tz }>
    var lastEventT = new Map(); // eid -> last 0x2a clock
    var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    var maxClock = 0;
    var posPackets = 0;

    var pos = 0;
    while (pos + 12 <= len) {
      var sz = dv.getUint32(pos, true);
      var ptype = dv.getUint32(pos + 4, true);
      var clk = dv.getFloat32(pos + 8, true);
      if (sz > len - pos - 12 || sz > 2000000) break;
      var base = pos + 12;
      if (clk >= 0 && clk < 6000 && clk > maxClock) maxClock = clk;

      if (ptype === 0x05 && sz >= 40) {
        var eid5 = dv.getUint32(base, true);
        var etype = dv.getUint16(base + 4, true);
        if (etype === 2 && !entityInfo.has(eid5)) {
          var matched = null;
          // Match shipId uint32 inside EntityCreate payload (WoWS 15.8 puts it around offset 206..218)
          var scanEnd = Math.min(sz - 4, 300);
          for (var so = 40; so <= scanEnd; so++) {
            var cand = dv.getUint32(base + so, true);
            if (vehByShipId.has(cand)) {
              matched = vehByShipId.get(cand);
              break;
            }
          }
          if (matched) {
            entityInfo.set(eid5, {
              eid: eid5,
              name: matched.name || '未知玩家',
              shipId: matched.shipId >>> 0,
              relation: matched.relation, // 0=self, 1=ally, 2=enemy
              isPlayer: matched.relation === 0 || matched.name === meta.playerName,
              isKnown: true,
            });
          } else {
            entityInfo.set(eid5, {
              eid: eid5,
              name: '舰船 #' + (eid5 & 0xFFFF),
              shipId: 0,
              relation: 2,
              isPlayer: false,
              isKnown: false,
            });
          }
        }
      } else if (ptype === 0x0A && sz >= 40) {
        var eidA = dv.getUint32(base, true);
        var x = dv.getFloat32(base + 8, true);
        var z = dv.getFloat32(base + 16, true);
        var yaw = dv.getFloat32(base + 32, true);
        if (Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) < 1500 && Math.abs(z) < 1500) {
          posPackets++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
          var prevT = lastSavedT.get(eidA);
          if (prevT === undefined || clk - prevT >= 0.9 || clk < prevT) {
            var tr = tracks.get(eidA);
            if (!tr) { tr = []; tracks.set(eidA, tr); }
            tr.push([Math.round(clk * 10) / 10, Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(yaw * 1000) / 1000]);
            lastSavedT.set(eidA, clk);
          }
        }
      } else if (ptype === 0x2A && sz >= 28) {
        // 0x2A projectile/aim/salvo indicator packet
        var eid2 = dv.getUint32(base, true);
        var tx = dv.getFloat32(base + 8, true);
        var tz = dv.getFloat32(base + 16, true);
        var prevE = lastEventT.get(eid2);
        if (Number.isFinite(tx) && Number.isFinite(tz) && Math.abs(tx) < 1500 && Math.abs(tz) < 1500) {
          if (prevE === undefined || clk - prevE >= 1.5) {
            events.push({ t: Math.round(clk * 10) / 10, kind: 'shot', eid: eid2, x: Math.round(tx * 10) / 10, z: Math.round(tz * 10) / 10 });
            lastEventT.set(eid2, clk);
          }
        }
      }
      pos += 12 + sz;
    }

    // Build unified entities list sorted: self -> allies -> known enemies -> detected unknowns
    var shotCountByEid = new Map();
    for (var evi = 0; evi < events.length; evi++) {
      var eeid = events[evi].eid;
      shotCountByEid.set(eeid, (shotCountByEid.get(eeid) || 0) + 1);
    }

    var entities = [];
    tracks.forEach(function (tr, eid) {
      if (tr.length < 1) return;
      var info = entityInfo.get(eid) || {
        eid: eid,
        name: '目标 #' + (eid & 0xFFFF),
        shipId: 0,
        relation: 2,
        isPlayer: false,
        isKnown: false,
      };
      var dist = 0;
      for (var i = 1; i < tr.length; i++) {
        dist += Math.hypot(tr[i][1] - tr[i - 1][1], tr[i][2] - tr[i - 1][2]);
      }
      entities.push({
        eid: eid,
        name: info.name,
        shipId: info.shipId,
        relation: info.relation,
        isPlayer: info.isPlayer,
        isKnown: info.isKnown,
        firstT: tr[0][0],
        lastT: tr[tr.length - 1][0],
        samples: tr,
        dist: Math.round(dist * 10) / 10,
        shotCount: shotCountByEid.get(eid) || 0,
      });
    });

    entities.sort(function (a, b) {
      if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;
      if (a.relation !== b.relation) return a.relation - b.relation;
      return b.samples.length - a.samples.length;
    });

    var absMax = Math.max(
      Math.abs(Number.isFinite(minX) ? minX : 500),
      Math.abs(Number.isFinite(maxX) ? maxX : 500),
      Math.abs(Number.isFinite(minZ) ? minZ : 500),
      Math.abs(Number.isFinite(maxZ) ? maxZ : 500),
      500
    );
    var halfBound = Math.ceil(absMax / 100) * 100;

    return {
      meta: meta,
      mapNameZh: resolveMapNameZh(meta.mapDisplayName || meta.mapName),
      battleTypeZh: resolveBattleTypeZh(meta),
      dateTime: meta.dateTime || '',
      playerVehicle: meta.playerVehicle || '',
      duration: Math.max(maxClock, 1),
      posPackets: posPackets,
      bounds: { minX: -halfBound, maxX: halfBound, minZ: -halfBound, maxZ: halfBound },
      entities: entities,
      events: events.slice(0, 600),
      vehicles: vehicles,
    };
  }

  async function parseReplay(arrayBuf) {
    var hdr = parseHeader(arrayBuf);
    if (!hdr.encrypted || hdr.encrypted.byteLength < 8) {
      return {
        meta: hdr.meta,
        mapNameZh: resolveMapNameZh(hdr.meta.mapDisplayName || hdr.meta.mapName),
        battleTypeZh: resolveBattleTypeZh(hdr.meta),
        dateTime: hdr.meta.dateTime || '',
        playerVehicle: hdr.meta.playerVehicle || '',
        duration: hdr.meta.duration || 0,
        posPackets: 0,
        bounds: { minX: -700, maxX: 700, minZ: -700, maxZ: 700 },
        entities: [],
        events: [],
        vehicles: hdr.meta.vehicles || [],
      };
    }
    var decrypted = decryptBlockStream(hdr.encrypted);
    var decomp = await inflateZlib(decrypted, hdr.decompSize);
    return parsePackets(decomp, hdr.meta);
  }

  return {
    parseHeader: parseHeader,
    parseReplay: parseReplay,
  };
}));
