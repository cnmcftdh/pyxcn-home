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
    '00_co_ocean': '无尽之海',
    '01_solomon_islands': '狂鲨怒湾',
    '02_area': '大竞赛',
    '04_archipelago': '深渊之锁',
    '05_ring': '连环之岛',
    '08_ne_passage': '风暴眼',
    '10_ne_big_race': '狩猎峡湾',
    '13_oc_new_dawn': '乱礁靶场',
    '14_atlantic': '阿特拉斯海',
    '15_ne_north': '刺刀峡湾',
    '16_oc_bees_to_honey': '怒海新星',
    '16_oc_new_dawn': '乱礁靶场',
    '17_na_fault_line': '海神之击',
    '18_ne_ice_islands': '冰海追击',
    '19_oc_prey': '克拉肯之口',
    '20_ne_two_brothers': '双峰海峡',
    '22_tierra_del_fuego': '火海炼狱',
    '23_shards': '破碎之地',
    '25_sea_hope': '命运之海',
    '28_naval_mission': '沙漠之泪',
    '33_new_tierra': '铁血冰原',
    '34_oc_islands': '深渊之锁',
    '35_ne_north_winter': '北极之光',
    '37_ridge': '山脉锁链',
    '38_canada': '碎钻群岛',
    '40_okinawa': '巨舰之殇',
    '41_conquest': '三叉戟',
    '42_neighbors': '隔海相望',
    '44_path_warrior': '勇士之路',
    '45_zigzag': '群岛之环',
    '46_estuary': '河口之争',
    '47_sleeping_giant': '沉睡的巨人',
    '50_gold_harbor': '多崖之港',
    '51_greece': '希腊',
    '52_britain': '阿尔法碰撞区',
    '53_shoreside': '北方水域',
    '54_faroe': '世界尽头',
    '55_seychelles': '绿意群岛',
    '56_angelwings': '鬼门关',
    '56_kamchatka': '堪察加',
    '57_aots': '最后的港湾',
    '58_ridgenew': '山脉锁链',
    '58_waterfall_roar': '怒瀑轰鸣',
    '61_rhodes': '疏离之海',
    'r01_military_navigation': '还击',
    's01_navalbase': '杀人鲸',
    's02_naval_base': '“纽波特”海军基地',
    's02_naval_defense': '“纽波特”海军基地',
    's03_barents': '巴伦支海',
    's03_labyrinth': '迷宫',
    's06_atoll': '鲁昂环礁',
    's07_advance': '巽他群岛',
    's09_lepve': '赫尔墨斯',
    's10_uss_cl': '奥古斯塔皇后湾',
    's12_ww2_op1': '白海',
    's13_ww2_op2': '所罗门群岛',
    's14_ww2_op3': '环礁',
    'e14_modernera': '极地水域',
    'e15_bermuda_triangle': '阴森群岛',
    'e15_2025_waffentrager': '格里姆斯比群岛',
    'e17_2026_lukomorye': '布扬岛',
  };

  function extractMapSpaceKey(meta) {
    var raw = (meta && (meta.mapName || meta.mapDisplayName)) || '';
    if (!raw) return '';
    var s = String(raw).replace(/\\/g, '/').trim();
    var idx = s.lastIndexOf('/');
    if (idx !== -1) s = s.slice(idx + 1);
    return s.toLowerCase();
  }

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

  function parseBattleResultsJson(rawJson, meta) {
    if (!rawJson || typeof rawJson !== 'object') return null;
    var common = Array.isArray(rawJson.commonList) ? rawJson.commonList : [];
    var winnerTeamId = typeof common[3] === 'number' ? common[3] : -1;
    var battleDuration = typeof common[8] === 'number' ? common[8] : 0;
    var scenarioName = typeof common[10] === 'string' ? common[10] : '';
    var pub = rawJson.playersPublicInfo || {};
    var players = [];
    var byName = new Map();
    var byKey = Object.keys(pub);
    for (var i = 0; i < byKey.length; i++) {
      var k = byKey[i];
      var row = pub[k];
      if (!Array.isArray(row) || row.length < 25) continue;
      var pname = String(row[1] || '');
      var isBot = pname.indexOf('IDS_') === 0;
      // Locate victim-interactions dict (405 on 15.8, 417 on 15.11) for version-invariant offsets
      var dictIdx = -1;
      for (var di = 370; di < Math.min(row.length, 460); di++) {
        if (row[di] && typeof row[di] === 'object' && !Array.isArray(row[di])) {
          dictIdx = di;
          break;
        }
      }
      if (dictIdx < 0) dictIdx = 405;
      var totalDmg = Number(row[dictIdx + 21]) || 0;
      var potDmg = Number(row[dictIdx + 11]) || 0;
      var spotDmg = Number(row[dictIdx + 12]) || 0;
      var baseXP = Number(row[dictIdx - 2]) || 0;
      var battleXP = Number(row[dictIdx - 1]) || 0;
      var mainShots = Number(row[35]) || 0;
      var rawMainHits = row.length >= 540 ? (Number(row[68]) || 0) : (Number(row[66]) || 0);
      var mainHits = (rawMainHits > 0 && rawMainHits < 10000) ? rawMainHits : 0;
      var secShots = Number(row[43]) || 0;
      var rawSecHits = row.length >= 540 ? (Number(row[76]) || Number(row[74]) || 0) : (Number(row[74]) || 0);
      var secHits = (rawSecHits > 0 && rawSecHits < 10000) ? rawSecHits : 0;
      var kills = Number(row[32]) || 0;
      var maxHP = Number(row[15]) || 0;
      var remHP = Number(row[20]) || 0;
      var survived = Boolean(row[21]);
      var teamId = Number(row[6]) || 0;
      var shipId = (Number(row[7]) || 0) >>> 0;
      var pObj = {
        accountDBID: String(row[0] || k),
        name: pname,
        clanTag: String(row[3] || ''),
        teamId: teamId,
        shipId: shipId,
        maxHP: maxHP,
        remainingHP: survived ? (remHP || maxHP) : 0,
        survived: survived,
        lifeTime: Number(row[22]) || 0,
        kills: kills,
        mainShots: mainShots,
        mainHits: mainHits,
        secShots: secShots,
        secHits: secHits,
        apDamage: Number(row[155]) || 0,
        heDamage: Number(row[157]) || 0,
        fireSecDamage: Number(row[176]) || 0,
        damage: totalDmg,
        potentialDamage: potDmg,
        spottingDamage: spotDmg,
        baseXP: baseXP,
        battleXP: battleXP,
        isBot: isBot,
        isPlayer: pname === (meta && meta.playerName),
        isWinner: winnerTeamId >= 0 && teamId === winnerTeamId,
      };
      players.push(pObj);
      if (pname) byName.set(pname, pObj);
    }
    players.sort(function (a, b) {
      if (a.teamId !== b.teamId) return a.teamId - b.teamId;
      return b.baseXP - a.baseXP;
    });
    var priv = Array.isArray(rawJson.privateDataList) ? rawJson.privateDataList : [];
    var econ = Array.isArray(priv[7]) ? priv[7] : [];
    var me = byName.get(meta && meta.playerName) || players.find(function (p) { return p.isPlayer; }) || null;
    return {
      winnerTeamId: winnerTeamId,
      battleDuration: battleDuration,
      scenarioName: scenarioName,
      credits: Number(econ[0]) || 0,
      freeXP: Number(econ[1]) || 0,
      xpEarned: Number(econ[3]) || 0,
      playerWon: me ? me.isWinner : null,
      playerTeamId: me ? me.teamId : -1,
      players: players,
    };
  }

  function buildAnalysis(entities, events, battleResults, duration, meta) {
    var playerEnt = entities.find(function (e) { return e.isPlayer; }) || entities[0] || null;
    var outcome = '未知';
    var dmgRank = 0, xpRank = 0, teamSize = 0;
    var pRes = null;
    if (battleResults && battleResults.players && battleResults.players.length) {
      pRes = battleResults.players.find(function (p) { return p.isPlayer; }) || null;
      if (pRes) {
        outcome = battleResults.winnerTeamId < 0 ? '未知' : (pRes.isWinner ? '胜利' : '战败');
        var sameTeam = battleResults.players.filter(function (p) { return p.teamId === pRes.teamId && !p.isBot; });
        teamSize = sameTeam.length || 1;
        var byDmg = sameTeam.slice().sort(function (a, b) { return b.damage - a.damage; });
        var byXp = sameTeam.slice().sort(function (a, b) { return b.baseXP - a.baseXP; });
        dmgRank = byDmg.indexOf(pRes) + 1;
        xpRank = byXp.indexOf(pRes) + 1;
      }
    }

    // Distance & engagement curve sampled every 15s
    var series = [];
    var distSum = 0, distCnt = 0, minEng = Infinity;
    var dur = Math.max(10, Math.round(duration));
    var step = Math.max(10, Math.round(dur / 32));
    function sampleEntAt(ent, t) {
      var s = ent && ent.samples;
      if (!s || !s.length) return null;
      if (t <= s[0][0]) return s[0];
      if (t >= s[s.length - 1][0]) return s[s.length - 1];
      var lo = 0, hi = s.length - 1;
      while (lo + 1 < hi) {
        var mid = (lo + hi) >> 1;
        if (s[mid][0] <= t) lo = mid; else hi = mid;
      }
      return s[lo];
    }
    var enemies = entities.filter(function (e) { return e.relation === 2; });
    for (var tt = 0; tt <= dur; tt += step) {
      var ps = playerEnt ? sampleEntAt(playerEnt, tt) : null;
      var nearest = null;
      if (ps) {
        for (var ei = 0; ei < enemies.length; ei++) {
          var es = sampleEntAt(enemies[ei], tt);
          if (!es) continue;
          var dd = Math.hypot(es[1] - ps[1], es[2] - ps[2]);
          if (nearest === null || dd < nearest) nearest = dd;
        }
      }
      if (nearest !== null) {
        distSum += nearest; distCnt++;
        if (nearest < minEng) minEng = nearest;
      }
      var shotsSoFar = 0;
      for (var evi = 0; evi < events.length; evi++) { if (events[evi].t <= tt) shotsSoFar++; }
      series.push({ t: tt, nearest: nearest !== null ? Math.round(nearest * 10) / 10 : null, events: shotsSoFar });
    }

    var phases = [
      { name: '开局展开 (0–3min)', shots: 0, range: [0, 180], note: '完成初始点位展开与试探' },
      { name: '中期接战 (3–8min)', shots: 0, range: [180, 480], note: '主力火力交换与走位拉扯' },
      { name: '残局收割 (8min+)', shots: 0, range: [480, 9999], note: '优势扩大或残局保全血量' },
    ];
    for (var i = 0; i < events.length; i++) {
      var et = events[i].t;
      if (et < 180) phases[0].shots++;
      else if (et < 480) phases[1].shots++;
      else phases[2].shots++;
    }

    var avgEngKm = distCnt ? Math.round((distSum / distCnt) * 0.03 * 10) / 10 : null;
    var minEngKm = Number.isFinite(minEng) ? Math.round(minEng * 0.03 * 10) / 10 : null;
    var insights = [];
    if (pRes) {
      if (dmgRank === 1 && teamSize > 1) insights.push('伤害位列本队第 1，输出核心表现突出。');
      else if (pRes.damage >= 80000) insights.push('本局总伤害达到 ' + pRes.damage.toLocaleString() + '，有效压制了敌方血量。');
      if (pRes.potentialDamage >= 1200000) insights.push('承受潜在伤害高达 ' + Math.round(pRes.potentialDamage / 10000) + ' 万，在前线承担了大量敌方火力。');
      if (pRes.spottingDamage >= 50000) insights.push('提供了 ' + pRes.spottingDamage.toLocaleString() + ' 协助点亮伤害，视野贡献显著。');
      if (pRes.mainShots > 0) {
        var acc = Math.round((pRes.mainHits / pRes.mainShots) * 100);
        insights.push('主炮发射 ' + pRes.mainShots + ' 发、命中 ' + pRes.mainHits + ' 发（命中率约 ' + acc + '%）。');
      }
      if (!pRes.survived && pRes.lifeTime < dur * 0.55) {
        insights.push('生存时间偏短（' + Math.round(pRes.lifeTime) + 's），建议中前期利用岛屿掩体拉扯避开集火。');
      }
    }
    if (avgEngKm !== null && avgEngKm < 9) insights.push('平均最近交战距离约 ' + avgEngKm + ' km，属于激进近战打法，需注意防雷与交叉火力。');
    else if (avgEngKm !== null) insights.push('平均最近交战距离约 ' + avgEngKm + ' km，保持了较稳健的交战间距。');
    if (!insights.length) insights.push('录像未包含完整结算数据，已基于走位与事件包生成基础复盘报告。');

    return {
      outcome: outcome,
      dmgRank: dmgRank,
      xpRank: xpRank,
      teamSize: teamSize,
      totalDist: playerEnt ? playerEnt.dist : 0,
      avgEngKm: avgEngKm,
      minEngKm: minEngKm,
      phases: phases,
      series: series,
      insights: insights,
      summary: (pRes
        ? (outcome !== '未知' ? '本局' + outcome + '。' : '') + '驾驶战舰打出 ' + pRes.damage.toLocaleString() + ' 伤害、' + pRes.kills + ' 击沉、' + pRes.baseXP + ' 裸经验（队内伤害第 ' + dmgRank + '/' + teamSize + '，经验第 ' + xpRank + '/' + teamSize + '）。'
        : '本局持续 ' + Math.round(dur) + ' 秒，共追踪到 ' + entities.length + ' 艘舰船与 ' + events.length + ' 个事件。'),
    };
  }

  var OP_NAMES_ZH = {
    'op_01': '纽波特海军基地保卫战',
    'op_03': '虎鲸行动',
    'op_06': '神盾行动',
    'op_07': '那莱行动',
    'op_09': '切里行动',
    'op_10': '赫尔墨斯行动',
    'op_12': '敦刻尔克行动',
    'op_13': '太平洋行动',
    'op_14': '终局行动',
    'op_17': '护航船团行动',
    'low_lvl_operation': '低级护航行动',
    'convoy': '北极船团',
    'halloween': '万圣节行动',
  };

  function translateOpName(scenario, rawMeta) {
    var s = String(scenario || (rawMeta && rawMeta.scenario) || '').toLowerCase();
    for (var k in OP_NAMES_ZH) {
      if (s.indexOf(k) !== -1) return OP_NAMES_ZH[k];
    }
    if (s.indexOf('operation') !== -1 || s.indexOf('pve_premade') !== -1) return '特别行动';
    return s ? s.replace(/_/g, ' ') : '行动任务';
  }

  function translateOpTask(t) {
    var id = String((t && t.id) || '');
    var icon = String((t && t.icon) || '');
    var idUp = id.toUpperCase();
    if (idUp.indexOf('STAY_NEAR_FLAGSHIP') !== -1 || icon.indexOf('stay_close') !== -1) return '紧随并护航旗舰/运输舰至会合点';
    if (idUp.indexOf('KILL_DDS') !== -1) return '击毁敌方驱逐舰';
    if (idUp.indexOf('KILL_BBS') !== -1) return '击毁敌方战列舰';
    if (idUp.indexOf('KILL_CAS') !== -1 || idUp.indexOf('KILL_CL') !== -1) return '击毁敌方巡洋舰';
    if (idUp.indexOf('KILL_CVS') !== -1) return '击毁敌方航空母舰';
    if (idUp.indexOf('KILL') !== -1 || icon.indexOf('attack_enemy') !== -1 || icon.indexOf('destroy') !== -1) return '击毁指定敌方战舰';
    if (idUp.indexOf('KEEP_THE_SPOT') !== -1 || idUp.indexOf('DEFEND') !== -1 || icon.indexOf('defend_zone') !== -1) return '守住指定区域防线';
    if (idUp.indexOf('ESCORT') !== -1 || icon.indexOf('escort') !== -1) return '护航运输舰安全抵达会合点';
    if (idUp.indexOf('SAVE') !== -1 || idUp.indexOf('SURVIVE') !== -1 || icon.indexOf('save') !== -1) return '确保友方关键舰艇存活';
    if (idUp.indexOf('SCOUT') !== -1 || idUp.indexOf('SPOT') !== -1 || icon.indexOf('scout') !== -1) return '前往指定区域侦察敌舰';
    if (idUp.indexOf('CAPTURE') !== -1 || icon.indexOf('capture') !== -1) return '占领指定目标区域';
    if (idUp.indexOf('REACH') !== -1 || idUp.indexOf('MOVE') !== -1) return '抵达指定战术集结点';
    if (idUp.indexOf('MAIN_TASK') !== -1) return '完成本阶段主要作战目标';
    if (idUp.indexOf('SECONDARY_TASK') !== -1) return '完成次要附加作战目标';
    return String((t && t.name) || id || '作战任务');
  }

  function humanizeNpcName(name) {
    var s = String(name || '');
    if (s.indexOf('IDS_') !== 0) return s;
    var u = s.toUpperCase();
    if (u.indexOf('ALLY_FLAGSHIP_CV') !== -1) return '友方旗舰航母';
    if (u.indexOf('ALLY_FLAGSHIP') !== -1) return '友方旗舰';
    if (u.indexOf('ALLY_TRANSPORT') !== -1 || u.indexOf('ALLY_CONVOY') !== -1) return '友方运输舰';
    if (u.indexOf('ENEMY_CV_SUPPORT') !== -1) return '敌方支援航母';
    if (u.indexOf('MOB_VESSEL') !== -1) {
      var mv = u.match(/VESSEL_(\d+)/);
      return '敌方辅助舰' + (mv ? ' #' + mv[1] : '');
    }
    if (u.indexOf('MOB_WARSHIP') !== -1) {
      var mw = u.match(/WARSHIP_(\d+)/);
      return '敌方主力舰' + (mw ? ' #' + mw[1] : '');
    }
    var wave = u.match(/WAVE_(\d+)/);
    var num = u.match(/_(\d+)(?:_ADD)?$/);
    if (wave) return '敌方波次' + wave[1] + (num ? ' #' + num[1] : '');
    return s.replace(/^IDS_(?:OP_\d+_)?/, '').replace(/_/g, ' ');
  }

  function parseOperationTasks(rawJson, meta) {
    var common = (rawJson && Array.isArray(rawJson.commonList)) ? rawJson.commonList : [];
    var scenario = typeof common[10] === 'string' ? common[10] : '';
    var c14 = common[14];
    var rawTasks = (c14 && Array.isArray(c14.tasks)) ? c14.tasks : [];
    if (!rawTasks.length) return null;
    var tasks = rawTasks.map(function (t, i) {
      return {
        index: i,
        id: String(t.id || ''),
        category: Number(t.category) === 1 ? 1 : 2, // 1=主要任务, 2=次要任务
        status: Number(t.status) || 0, // 2=已完成
        currentValue: Number(t.currentValue) || 0,
        targetValue: Number(t.targetValue) || 0,
        startTime: Number(t.startTime) || 0,
        closeTime: Number(t.closeTime) || 0,
        icon: String(t.icon || ''),
        label: translateOpTask(t),
      };
    });
    tasks.sort(function (a, b) {
      if (a.category !== b.category) return a.category - b.category;
      return a.startTime - b.startTime;
    });
    return {
      scenario: scenario,
      nameZh: translateOpName(scenario, meta),
      tasks: tasks,
    };
  }

  function parseVersionTuple(meta) {
    var v = String((meta && meta.clientVersionFromExe) || '').split(/[.,]/).map(function (x) { return parseInt(x, 10) || 0; });
    return { major: v[0] || 15, minor: v[1] || 8, patch: v[2] || 0 };
  }

  function decodeArtilleryPack(bytes, dv, base, al, time) {
    var out = [];
    if (al < 62) return out;
    var packs = bytes[base];
    if (packs < 1 || packs > 24) return out;
    var off = base + 1;
    var end = base + al;
    for (var pi = 0; pi < packs; pi++) {
      if (off + 13 > end) return [];
      var ammoId = dv.getUint32(off, true);
      var ownerId = dv.getInt32(off + 4, true);
      var salvoId = dv.getInt32(off + 8, true);
      var shots = bytes[off + 12];
      off += 13;
      if (shots > 24 || off + shots * 48 > end) return [];
      // Keep up to 3 representative shells per salvo to stay smooth on canvas
      var step = shots > 3 ? Math.ceil(shots / 3) : 1;
      for (var si = 0; si < shots; si++) {
        var so = off + si * 48;
        if (si % step !== 0 && si !== shots - 1) continue;
        var x = dv.getFloat32(so, true);
        var y = dv.getFloat32(so + 4, true);
        var z = dv.getFloat32(so + 8, true);
        var speed = dv.getFloat32(so + 16, true);
        var tx = dv.getFloat32(so + 20, true);
        var ty = dv.getFloat32(so + 24, true);
        var tz = dv.getFloat32(so + 28, true);
        var shotId = dv.getUint16(so + 32, true);
        var tLeft = dv.getFloat32(so + 36, true);
        if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(tx) || !Number.isFinite(tz)) continue;
        if (Math.abs(x) > 1500 || Math.abs(z) > 1500 || Math.abs(tx) > 1500 || Math.abs(tz) > 1500) continue;
        var dist = Math.hypot(tx - x, tz - z);
        if (dist < 4) continue;
        // WoWS BigWorld projectile tLeft runs at 2.61x real clock time (verified Vermont->Brisbane 509.4+14.59/2.61=515.0s)
        var dur = (Number.isFinite(tLeft) && tLeft > 0.3 && tLeft < 75)
          ? (tLeft / 2.61)
          : Math.max(0.6, Math.min(18, dist / Math.max((speed || 700) / 11.5, 20)));
        out.push({
          t: Math.round(time * 10) / 10,
          ownerId: ownerId,
          salvoId: salvoId,
          shotId: shotId,
          ammoId: ammoId >>> 0,
          x: Math.round(x * 10) / 10,
          y: Math.round(Math.max(0, y) * 10) / 10,
          z: Math.round(z * 10) / 10,
          tx: Math.round(tx * 10) / 10,
          ty: Math.round(Math.max(0, ty) * 10) / 10,
          tz: Math.round(tz * 10) / 10,
          dur: Math.round(dur * 10) / 10,
        });
      }
      off += shots * 48;
    }
    return out;
  }

  function skipNullableDict(bytes, state, end, bodyLen) {
    if (state.off >= end) return false;
    var flag = bytes[state.off++];
    var skip = (flag === 0) ? 0 : (flag === 1 ? bodyLen : bodyLen - 1);
    if (state.off + skip > end) return false;
    state.off += skip;
    return true;
  }

  function decodeTorpedoPack(bytes, dv, base, al, time) {
    var out = [];
    if (al < 47) return out;
    var packs = bytes[base];
    if (packs < 1 || packs > 12) return out;
    var state = { off: base + 1 };
    var end = base + al;
    for (var pi = 0; pi < packs; pi++) {
      if (state.off + 17 > end) break;
      var paramsId = dv.getUint32(state.off, true);
      var ownerId = dv.getInt32(state.off + 4, true);
      var salvoId = dv.getInt32(state.off + 8, true);
      var cnt = bytes[state.off + 16];
      state.off += 17;
      if (cnt > 32) break;
      for (var ti = 0; ti < cnt; ti++) {
        var to = state.off;
        if (to + 29 > end) return out;
        var x = dv.getFloat32(to, true);
        var z = dv.getFloat32(to + 8, true);
        var dx = dv.getFloat32(to + 12, true);
        var dz = dv.getFloat32(to + 20, true);
        var shotId = dv.getUint16(to + 24, true);
        var armed = bytes[to + 26] !== 0;
        if (Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) < 1500 && Math.abs(z) < 1500) {
          var dl = Math.hypot(dx, dz) || 1;
          out.push({
            t: Math.round(time * 10) / 10,
            ownerId: ownerId,
            paramsId: paramsId >>> 0,
            salvoId: salvoId,
            shotId: shotId,
            armed: armed,
            x: Math.round(x * 10) / 10,
            z: Math.round(z * 10) / 10,
            dx: Math.round((dx / dl) * 1000) / 1000,
            dz: Math.round((dz / dl) * 1000) / 1000,
            spd: Math.round(Math.max(1.5, Math.min(12, dl)) * 100) / 100,
          });
        }
        state.off += 27;
        // maneuverDump: 44 bytes, acousticDump: 31 bytes (verified from langyo/wowsp events.rs)
        if (!skipNullableDict(bytes, state, end, 44)) return out;
        if (!skipNullableDict(bytes, state, end, 31)) return out;
      }
    }
    return out;
  }

  function decodeShotKills(bytes, dv, base, al, time, hasBallistics) {
    var out = [];
    if (al < 7) return out;
    var packs = bytes[base];
    if (packs < 1 || packs > 64) return out;
    var state = { off: base + 1 };
    var end = base + al;
    for (var pi = 0; pi < packs; pi++) {
      if (state.off + 6 > end) break;
      var ownerId = dv.getInt32(state.off, true);
      var hitType = bytes[state.off + 4];
      var kills = bytes[state.off + 5];
      state.off += 6;
      for (var ki = 0; ki < kills; ki++) {
        var fixed = hasBallistics ? 15 : 14;
        if (state.off + fixed > end) return out;
        var x = dv.getFloat32(state.off, true);
        var z = dv.getFloat32(state.off + 8, true);
        var shotId = dv.getUint16(state.off + 12, true);
        if (Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) < 2000 && Math.abs(z) < 2000) {
          out.push({
            time: Math.round(time * 10) / 10,
            ownerId: ownerId,
            hitType: hitType,
            shotId: shotId,
            x: Math.round(x * 10) / 10,
            z: Math.round(z * 10) / 10,
          });
        }
        state.off += 14;
        if (hasBallistics && !skipNullableDict(bytes, state, end, 29)) return out;
      }
    }
    return out;
  }

  function decodeDamageStat(bytes, dv, base, al) {
    if (al < 2) return null;
    var plen = bytes[base];
    if (plen < 2 || 1 + plen > al) return null;
    var start = base + 1;
    var end = start + plen;
    if (bytes[start] !== 0x80) return null; // Not Pickle
    var off = start;
    var stack = [];
    var marks = [];
    while (off < end) {
      var op = bytes[off++];
      if (op === 0x80) {
        if (off >= end) return null;
        off++; // proto version
      } else if (op === 0x7d) {
        stack.push(new Map());
      } else if (op === 0x5d) {
        stack.push([]);
      } else if (op === 0x28) {
        marks.push(stack.length);
      } else if (op === 0x71) {
        if (off >= end) return null;
        off++; // BINPUT u8
      } else if (op === 0x72) {
        if (off + 4 > end) return null;
        off += 4; // LONG_BINPUT u32
      } else if (op === 0x4b) {
        if (off >= end) return null;
        stack.push(bytes[off++]);
      } else if (op === 0x4d) {
        if (off + 2 > end) return null;
        stack.push(dv.getUint16(off, true));
        off += 2;
      } else if (op === 0x4a) {
        if (off + 4 > end) return null;
        stack.push(dv.getInt32(off, true));
        off += 4;
      } else if (op === 0x8a) {
        if (off >= end) return null;
        var ln = bytes[off++];
        if (off + ln > end) return null;
        var val = 0;
        for (var bi = 0; bi < ln && bi < 6; bi++) val += bytes[off + bi] * Math.pow(256, bi);
        if (ln > 0 && (bytes[off + ln - 1] & 0x80)) val -= Math.pow(256, ln);
        stack.push(val);
        off += ln;
      } else if (op === 0x47) {
        if (off + 8 > end) return null;
        stack.push(dv.getFloat64(off, false)); // BIG-ENDIAN IEEE 754 float64
        off += 8;
      } else if (op === 0x85) {
        if (stack.length < 1) return null;
        stack.push([stack.pop()]);
      } else if (op === 0x86) {
        if (stack.length < 2) return null;
        var b2 = stack.pop(), a2 = stack.pop();
        stack.push([a2, b2]);
      } else if (op === 0x87) {
        if (stack.length < 3) return null;
        var c3 = stack.pop(), b3 = stack.pop(), a3 = stack.pop();
        stack.push([a3, b3, c3]);
      } else if (op === 0x74) {
        if (!marks.length) return null;
        stack.push(stack.splice(marks.pop()));
      } else if (op === 0x65) {
        if (!marks.length) return null;
        var items = stack.splice(marks.pop());
        var list = stack[stack.length - 1];
        if (Array.isArray(list)) for (var li = 0; li < items.length; li++) list.push(items[li]);
      } else if (op === 0x61) {
        if (stack.length < 2) return null;
        var item = stack.pop();
        var arr = stack[stack.length - 1];
        if (Array.isArray(arr)) arr.push(item);
      } else if (op === 0x73) {
        if (stack.length < 3) return null;
        var vS = stack.pop(), kS = stack.pop(), dS = stack[stack.length - 1];
        if (dS instanceof Map) dS.set(kS, vS);
      } else if (op === 0x75) {
        if (!marks.length) return null;
        var kv = stack.splice(marks.pop());
        var dM = stack[stack.length - 1];
        if (dM instanceof Map) {
          for (var mi = 0; mi + 1 < kv.length; mi += 2) dM.set(kv[mi], kv[mi + 1]);
        }
      } else if (op === 0x2e) {
        break; // STOP
      } else {
        return null;
      }
    }
    var top = stack[stack.length - 1];
    if (!(top instanceof Map)) return null;
    var entries = [];
    top.forEach(function (v, k) {
      if (Array.isArray(k) && k.length >= 2 && Array.isArray(v) && v.length >= 2) {
        entries.push({ weapon: Number(k[0]) || 0, category: Number(k[1]) || 0, count: Number(v[0]) || 0, total: Number(v[1]) || 0 });
      }
    });
    return entries;
  }

  function isGlobalWeatherParam(id) {
    return ((id & 0xFFFF) === 0xC7B0) && (((id >>> 16) & 0xF) === 4) && ((id >>> 24) >= 0xFD);
  }

  function parseWeatherNested(dv, start, end, clk) {
    var MAX_SCHEDULE_S = 7200;
    var nLen = end - start;
    if (nLen >= 12) {
      var o1 = end - 12;
      var fromParam = dv.getUint32(o1, true);
      var toParam = dv.getUint32(o1 + 4, true);
      var startTime = dv.getUint16(o1 + 8, true);
      var endTime = dv.getUint16(o1 + 10, true);
      if (isGlobalWeatherParam(fromParam) && isGlobalWeatherParam(toParam) && startTime < endTime && endTime <= MAX_SCHEDULE_S) {
        return {
          kind: 'tr',
          time: Math.round(clk * 10) / 10,
          startTime: startTime,
          endTime: endTime,
          fromParam: fromParam >>> 0,
          toParam: toParam >>> 0,
        };
      }
    }
    if (nLen >= 6) {
      var o2 = end - 6;
      var param = dv.getUint32(o2, true);
      var atTime = dv.getUint16(o2 + 4, true);
      if (isGlobalWeatherParam(param) && atTime <= MAX_SCHEDULE_S) {
        return {
          kind: 'nt',
          time: Math.round(clk * 10) / 10,
          atTime: atTime,
          param: param >>> 0,
        };
      }
    }
    return null;
  }

  function indexOfBytes(haystack, needle) {
    if (!needle || !needle.length || haystack.length < needle.length) return -1;
    var first = needle[0];
    var limit = haystack.length - needle.length;
    for (var i = 0; i <= limit; i++) {
      if (haystack[i] !== first) continue;
      var ok = true;
      for (var j = 1; j < needle.length; j++) {
        if (haystack[i + j] !== needle[j]) { ok = false; break; }
      }
      if (ok) return i;
    }
    return -1;
  }

  function buildArenaEidMap(arenaSlice, vehicles, allShipEids) {
    var mapped = new Map();
    if (!arenaSlice || !vehicles || !vehicles.length || !allShipEids || !allShipEids.size) return mapped;
    if (typeof TextEncoder !== 'function') return mapped;
    var enc = new TextEncoder();
    var adv = new DataView(arenaSlice.buffer, arenaSlice.byteOffset, arenaSlice.byteLength);
    var eidPos = [];
    for (var o = 0; o <= arenaSlice.length - 4; o++) {
      var u = adv.getUint32(o, true);
      if (allShipEids.has(u)) eidPos.push([o, u]);
    }
    if (!eidPos.length) return mapped;
    var namePos = [];
    for (var vi = 0; vi < vehicles.length; vi++) {
      var v = vehicles[vi];
      if (!v || !v.name) continue;
      var nBytes = enc.encode(v.name);
      var idx = indexOfBytes(arenaSlice, nBytes);
      if (idx !== -1) namePos.push({ off: idx, idx: vi, veh: v });
    }
    if (!namePos.length) return mapped;
    namePos.sort(function (a, b) { return a.off - b.off; });
    var usedEids = new Set();
    for (var i = 0; i < namePos.length; i++) {
      var lo = namePos[i].off;
      var hi = (i + 1 < namePos.length) ? namePos[i + 1].off : arenaSlice.length;
      for (var ei = 0; ei < eidPos.length; ei++) {
        var ep = eidPos[ei];
        if (ep[0] > lo && ep[0] < hi && !usedEids.has(ep[1])) {
          usedEids.add(ep[1]);
          mapped.set(ep[1], { idx: namePos[i].idx, veh: namePos[i].veh });
          break;
        }
      }
    }
    return mapped;
  }

  function decodeShipConfigFrom05(dv, base, sz, shipId, is1510Plus, is1509Plus) {
    if (!shipId || sz < 56) return null;
    var end = base + sz;
    function tryEra(use1510, use1509, blobStart, blobEnd) {
      var off = blobStart + 12;
      function u32() {
        if (off + 4 > blobEnd) return null;
        var v = dv.getUint32(off, true);
        off += 4;
        return v;
      }
      function readSec(cap) {
        var cnt = u32();
        if (cnt === null || cnt > cap) return null;
        var out = [];
        for (var i = 0; i < cnt; i++) {
          var id = u32();
          if (id === null) return null;
          if (id > 0) out.push(id >>> 0);
        }
        return out;
      }
      var unitCount = u32();
      if (unitCount === null || unitCount > 64) return null;
      if (off + unitCount * 4 > blobEnd) return null;
      off += unitCount * 4;
      if (u32() === null) return null; // 13.2+ extra u32

      var mods = [];
      if (use1510) {
        var slotCount = u32();
        if (slotCount === null || slotCount > 32) return null;
        for (var si = 0; si < slotCount; si++) {
          var selId = u32();
          var optCount = u32();
          if (selId === null || optCount === null || optCount > 32) return null;
          if (off + optCount * 4 > blobEnd) return null;
          off += optCount * 4;
          if (selId > 0) mods.push(selId >>> 0);
        }
      } else {
        var flatMods = readSec(32);
        if (!flatMods) return null;
        mods = flatMods;
      }
      var exteriors = readSec(32);
      if (!exteriors) return null;
      if (u32() === null) return null; // exterior auto-buy
      var colorCount = u32();
      if (colorCount === null || colorCount > 64) return null;
      if (off + colorCount * 8 > blobEnd) return null;
      off += colorCount * 8;
      if (use1509) {
        var killCount = u32();
        if (killCount === null || killCount > 64) return null;
        if (off + killCount * 8 > blobEnd) return null;
        off += killCount * 8;
      }
      var abilities = readSec(32);
      if (!abilities) return null;
      return { mods: mods, abilities: abilities, exteriors: exteriors };
    }

    var scanEnd = end - 12;
    for (var so = base + 40; so <= scanEnd; so++) {
      if (dv.getUint32(so, true) !== (shipId >>> 0)) continue;
      var blobStart = so - 4;
      var elemCount = dv.getUint32(so + 4, true);
      if (elemCount < 4 || elemCount > 256) continue;
      var blobLen = 12 + elemCount * 4;
      var blobEnd = blobStart + blobLen;
      if (blobEnd > end) continue;
      var cfg = tryEra(is1510Plus, is1509Plus, blobStart, blobEnd);
      if (!cfg) cfg = tryEra(!is1510Plus, is1509Plus, blobStart, blobEnd);
      if (!cfg) cfg = tryEra(is1510Plus, !is1509Plus, blobStart, blobEnd);
      if (cfg && (cfg.mods.length || cfg.abilities.length || cfg.exteriors.length)) return cfg;
    }
    return null;
  }

  function parsePackets(decomp, meta) {
    var dv = new DataView(decomp.buffer, decomp.byteOffset, decomp.byteLength);
    var len = decomp.byteLength;
    var ver = parseVersionTuple(meta);
    var is1509Plus = (ver.major > 15) || (ver.major === 15 && ver.minor >= 9);
    var is1510Plus = (ver.major > 15) || (ver.major === 15 && ver.minor >= 10);
    var artMid = is1510Plus ? 127 : 126;
    var torpMid = is1510Plus ? 128 : 127;
    var shotKillMid = is1510Plus ? 131 : 130;
    var damageStatMid = is1510Plus ? 164 : 163;
    var hasShotKillBallistics = (ver.major > 12) || (ver.major === 12 && ver.minor >= 7);

    var vehByShipId = new Map();
    var assignedVehIdx = new Set();
    var vehicles = Array.isArray(meta.vehicles) ? meta.vehicles : [];
    var playerVehEntry = null;
    for (var vi = 0; vi < vehicles.length; vi++) {
      var sid = vehicles[vi].shipId >>> 0;
      var arr = vehByShipId.get(sid);
      if (!arr) { arr = []; vehByShipId.set(sid, arr); }
      var ve = { idx: vi, veh: vehicles[vi] };
      arr.push(ve);
      if (!playerVehEntry && (vehicles[vi].relation === 0 || vehicles[vi].name === meta.playerName)) {
        playerVehEntry = ve;
      }
    }

    // Pre-pass: collect all ship eids, first large 0x08 ArenaState packet, 0x00 avatar eid, and 0x2C counts
    var allShipEids = new Set();
    var arenaSlice = null;
    var playerAvatarEid = 0;
    var p2cCounts = new Map();
    var prePos = 0;
    while (prePos + 12 <= len) {
      var psz = dv.getUint32(prePos, true);
      var ppt = dv.getUint32(prePos + 4, true);
      if (psz > len - prePos - 12 || psz > 2000000) break;
      var pbase = prePos + 12;
      if (ppt === 0x00 && !playerAvatarEid && psz >= 4) {
        playerAvatarEid = dv.getUint32(pbase, true);
      } else if (ppt === 0x05 && psz >= 40) {
        if (dv.getUint16(pbase + 4, true) === 2) allShipEids.add(dv.getUint32(pbase, true));
      } else if (ppt === 0x08 && psz > 4000 && !arenaSlice) {
        arenaSlice = decomp.subarray(pbase, pbase + psz);
      } else if (ppt === 0x2C && psz >= 32) {
        var peidC = dv.getUint32(pbase, true);
        p2cCounts.set(peidC, (p2cCounts.get(peidC) || 0) + 1);
      }
      prePos += 12 + psz;
    }

    var arenaEidToVeh = buildArenaEidMap(arenaSlice, vehicles, allShipEids);
    var bestPlayerShipEid = 0;
    var bestP2cCount = 0;
    p2cCounts.forEach(function (cnt, eidC) {
      if (eidC !== playerAvatarEid && allShipEids.has(eidC) && cnt > bestP2cCount) {
        bestP2cCount = cnt;
        bestPlayerShipEid = eidC;
      }
    });
    if (bestPlayerShipEid && playerVehEntry) {
      var hasRel0Mapped = false;
      arenaEidToVeh.forEach(function (entry) {
        if (entry.idx === playerVehEntry.idx) hasRel0Mapped = true;
      });
      if (!hasRel0Mapped && !arenaEidToVeh.has(bestPlayerShipEid)) {
        arenaEidToVeh.set(bestPlayerShipEid, playerVehEntry);
      }
    }

    var entityInfo = new Map(); // eid -> { eid, name, shipId, relation, isPlayer, isKnown, shipClassHint }
    var buildByEid = new Map(); // eid -> { mods, abilities, exteriors }
    var tracks = new Map(); // eid -> Array<[t, x, z, yaw]>
    var lastSavedT = new Map(); // eid -> last sampled clock
    var hpTracks = new Map(); // eid -> Array<[t, hp]>
    var lastHp = new Map(); // eid -> last hp
    var regenTracks = new Map(); // eid -> Array<[t, regenHp]>
    var lastRegen = new Map(); // eid -> last regenHp
    var shells = [];
    var torpedoes = [];
    var shotKillsByKey = new Map();
    var damageStatMap = new Map(); // "weapon:category" -> [count, total]
    var playerStatsTrack = []; // [t, hits, dmg, pot]
    var weatherTransitions = [];
    var weatherNotifications = [];
    var smokes = [];
    var smokeByEid = new Map();
    var salvoSeen = new Set();
    var events = []; // Salvo timeline events
    var zones = [];
    var zoneSeen = new Set();
    var zoneByEid = new Map();
    var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    var maxClock = 0;
    var posPackets = 0;
    var battleResultsRaw = null;
    var decoder = new TextDecoder('utf-8');

    var pos = 0;
    while (pos + 12 <= len) {
      var sz = dv.getUint32(pos, true);
      var ptype = dv.getUint32(pos + 4, true);
      var clk = dv.getFloat32(pos + 8, true);
      if (sz > len - pos - 12 || sz > 2000000) break;
      var base = pos + 12;
      if (clk >= 0 && clk < 6000 && clk > maxClock) maxClock = clk;

      if (ptype === 0x05 && sz >= 30) {
        var eid5 = dv.getUint32(base, true);
        var etype = dv.getUint16(base + 4, true);
        if (etype === 2 && sz >= 40 && !entityInfo.has(eid5)) {
          var matchedEntry = arenaEidToVeh.get(eid5) || null;
          if (!matchedEntry) {
            var scanEnd = Math.min(sz - 4, 300);
            for (var so = 40; so <= scanEnd; so++) {
              var cand = dv.getUint32(base + so, true);
              var list = vehByShipId.get(cand);
              if (list && list.length) {
                for (var li = 0; li < list.length; li++) {
                  var isRel0 = (list[li].veh.relation === 0 || list[li].veh.name === meta.playerName);
                  if (!assignedVehIdx.has(list[li].idx) && isRel0 && (!bestPlayerShipEid || eid5 === bestPlayerShipEid)) {
                    matchedEntry = list[li]; break;
                  }
                }
                if (!matchedEntry) {
                  for (var lj = 0; lj < list.length; lj++) {
                    var isRel0J = (list[lj].veh.relation === 0 || list[lj].veh.name === meta.playerName);
                    if (!assignedVehIdx.has(list[lj].idx) && (!bestPlayerShipEid || eid5 === bestPlayerShipEid || !isRel0J)) {
                      matchedEntry = list[lj]; break;
                    }
                  }
                }
                if (!matchedEntry) matchedEntry = list[0];
                break;
              }
            }
          }
          if (matchedEntry) {
            assignedVehIdx.add(matchedEntry.idx);
            var mv = matchedEntry.veh;
            var rawN = mv.name || '未知玩家';
            var isAux = /VESSEL|TRANSPORT|CONVOY/i.test(rawN);
            entityInfo.set(eid5, {
              eid: eid5,
              rawName: rawN,
              name: humanizeNpcName(rawN),
              shipId: mv.shipId >>> 0,
              relation: mv.relation,
              isPlayer: mv.relation === 0 || rawN === meta.playerName,
              isKnown: true,
              shipClassHint: isAux ? 'Auxiliary' : '',
            });
            if (!buildByEid.has(eid5)) {
              var bCfg = decodeShipConfigFrom05(dv, base, sz, mv.shipId >>> 0, is1510Plus, is1509Plus);
              if (bCfg) buildByEid.set(eid5, bCfg);
            }
          } else {
            entityInfo.set(eid5, {
              eid: eid5,
              rawName: '',
              name: '舰船 #' + (eid5 & 0xFFFF),
              shipId: 0,
              relation: 2,
              isPlayer: false,
              isKnown: false,
              shipClassHint: '',
            });
          }
        } else if (etype === 4 && !smokeByEid.has(eid5) && sz >= 28) {
          // SmokeScreen entity: verified 15.8.1 coords at offset 14 (x) and 22 (z)
          var sx = dv.getFloat32(base + 14, true);
          var szC = dv.getFloat32(base + 22, true);
          if (Number.isFinite(sx) && Number.isFinite(szC) && Math.abs(sx) < 1200 && Math.abs(szC) < 1200 && (Math.abs(sx) > 1 || Math.abs(szC) > 1)) {
            var sm = { eid: eid5, x: Math.round(sx * 10) / 10, z: Math.round(szC * 10) / 10, r: 42, startT: Math.round(clk * 10) / 10, endT: Math.round((clk + 95) * 10) / 10 };
            smokes.push(sm);
            smokeByEid.set(eid5, sm);
          }
        } else if (etype === 14 && !zoneSeen.has(eid5) && sz >= 38) {
          zoneSeen.add(eid5);
          // InteractiveZone coords are at base+14 (x) and base+22 (z) (verified on 15.11 CN360)
          var zx = dv.getFloat32(base + 14, true);
          var zz = dv.getFloat32(base + 22, true);
          if (Number.isFinite(zx) && Number.isFinite(zz) && Math.abs(zx) < 1200 && Math.abs(zz) < 1200) {
            var cpIndex = -1;
            var initTeam = -1;
            var zr = 0;
            // Real capture points carry prop 0x00 (teamId i8) + prop 0x05 (radius f32) + prop 0x0a (controlPoint block)
            var zEnd = base + sz;
            if (sz >= 100 && decomp[base + 43] === 0x00) {
              var itCand = dv.getInt8(base + 44);
              if (itCand === -1 || itCand === 0 || itCand === 1) initTeam = itCand;
            }
            for (var zro = 38; zro <= sz - 4; zro++) {
              var zf = dv.getFloat32(base + zro, true);
              if (Number.isFinite(zf) && zf >= 20 && zf <= 250 && Math.abs(zf - Math.round(zf)) < 0.01) {
                zr = Math.round(zf);
                break;
              }
            }
            // Locate controlPoint component tag (0x0a 0x01 ... 0xff 0xff 0x01 0x00 <cpIndex>)
            for (var cpo = 38; cpo + 12 <= sz; cpo++) {
              if (decomp[base + cpo] === 0x0a && decomp[base + cpo + 1] === 0x01 &&
                  decomp[base + cpo + 2] === 0xb0 && decomp[base + cpo + 3] === 0xc7 &&
                  decomp[base + cpo + 10] === 0x01 && decomp[base + cpo + 11] === 0x00 &&
                  cpo + 12 < sz) {
                var idxCand = decomp[base + cpo + 12];
                if (idxCand <= 10) cpIndex = idxCand;
                break;
              }
            }
            if (cpIndex >= 0 && zr > 0) {
              var zObj = {
                eid: eid5,
                index: cpIndex,
                label: String.fromCharCode(65 + (cpIndex % 26)),
                x: Math.round(zx * 10) / 10,
                z: Math.round(zz * 10) / 10,
                r: zr,
                owners: [[0, initTeam]],
                progressTrack: [],
              };
              zones.push(zObj);
              zoneByEid.set(eid5, zObj);
            }
          }
        }
      } else if (ptype === 0x04 && sz >= 4) {
        var leaveEid = dv.getUint32(base, true);
        var smL = smokeByEid.get(leaveEid);
        if (smL && clk > smL.startT) smL.endT = Math.round(clk * 10) / 10;
      } else if (ptype === 0x07 && sz >= 12) {
        // Verified 15.8.1 real-time ship HP: property_index 28 (float32)
        var eid7 = dv.getUint32(base, true);
        if (zoneByEid.has(eid7)) {
          var zTarget = zoneByEid.get(eid7);
          var zOff7 = base + 4;
          var zEnd7 = base + sz;
          while (zOff7 + 8 <= zEnd7) {
            var zpi7 = dv.getUint32(zOff7, true);
            var zvs7 = dv.getUint32(zOff7 + 4, true);
            if (zvs7 > 8 || zOff7 + 8 + zvs7 > zEnd7) break;
            if (zpi7 === 0 && (zvs7 === 1 || zvs7 === 4)) {
              var rawTeam = (zvs7 === 1) ? dv.getInt8(zOff7 + 8) : dv.getInt32(zOff7 + 8, true);
              if (rawTeam === 0 || rawTeam === 1 || rawTeam === -1) {
                var ztR = Math.round(clk * 10) / 10;
                var prevZ = zTarget.owners.length ? zTarget.owners[zTarget.owners.length - 1][1] : null;
                if (prevZ !== rawTeam) zTarget.owners.push([ztR, rawTeam]);
              }
            }
            zOff7 += 8 + zvs7;
          }
        } else if (entityInfo.has(eid7)) {
          var off7 = base + 4;
          var end7 = base + sz;
          while (off7 + 8 <= end7) {
            var pi7 = dv.getUint32(off7, true);
            var vs7 = dv.getUint32(off7 + 4, true);
            if (vs7 > 8 || off7 + 8 + vs7 > end7) break;
            if (pi7 === 28 && vs7 === 4) {
              var hpVal = dv.getFloat32(off7 + 8, true);
              if (Number.isFinite(hpVal) && hpVal >= 0 && hpVal < 250000) {
                var hpR = Math.round(hpVal);
                var prevH = lastHp.get(eid7);
                if (prevH === undefined || hpR === 0 || Math.abs(hpR - prevH) >= 80) {
                  var htr = hpTracks.get(eid7);
                  if (!htr) { htr = []; hpTracks.set(eid7, htr); }
                  htr.push([Math.round(clk * 10) / 10, hpR]);
                  lastHp.set(eid7, hpR);
                }
              }
            } else if (pi7 === 33 && vs7 === 4) {
              // Verified 15.8.1 repairable HP pool ceiling (regenerationHealth)
              var regVal = dv.getFloat32(off7 + 8, true);
              if (Number.isFinite(regVal) && regVal >= 0 && regVal < 250000) {
                var regR = Math.round(regVal);
                var prevR = lastRegen.get(eid7);
                if (prevR === undefined || regR === 0 || Math.abs(regR - prevR) >= 80) {
                  var rtr = regenTracks.get(eid7);
                  if (!rtr) { rtr = []; regenTracks.set(eid7, rtr); }
                  rtr.push([Math.round(clk * 10) / 10, regR]);
                  lastRegen.set(eid7, regR);
                }
              }
            }
            off7 += 8 + vs7;
          }
        }
      } else if (ptype === 0x08 && sz >= 12) {
        var mid = dv.getUint32(base + 4, true);
        var al = dv.getUint32(base + 8, true);
        if (base + 12 + al <= len) {
          if (mid === artMid && shells.length < 4000) {
            var shArr = decodeArtilleryPack(decomp, dv, base + 12, al, clk);
            if (shArr.length) {
              for (var shi = 0; shi < shArr.length; shi++) {
                var sh = shArr[shi];
                var sk = sh.ownerId + '_' + sh.salvoId;
                if (!salvoSeen.has(sk)) {
                  salvoSeen.add(sk);
                  shells.push(sh);
                  events.push({ t: sh.t, kind: 'shot', eid: sh.ownerId, x: sh.tx, z: sh.tz });
                } else if (shi === shArr.length - 1 && shArr.length >= 2) {
                  // Keep at most 2 outer spread shells per salvo so cannon lines cover the ENTIRE battle
                  shells.push(sh);
                }
              }
            }
          } else if (mid === torpMid && torpedoes.length < 2400) {
            var tpArr = decodeTorpedoPack(decomp, dv, base + 12, al, clk);
            for (var tpi = 0; tpi < tpArr.length; tpi++) torpedoes.push(tpArr[tpi]);
          } else if (mid === damageStatMid) {
            var dsArr = decodeDamageStat(decomp, dv, base + 12, al);
            if (dsArr && dsArr.length) {
              for (var dsi = 0; dsi < dsArr.length; dsi++) {
                var ds = dsArr[dsi];
                damageStatMap.set(ds.weapon + ':' + ds.category, [ds.count, ds.total]);
              }
              var dsHits = 0, dsDmg = 0, dsPot = 0;
              damageStatMap.forEach(function (val, key) {
                var parts = key.split(':');
                var wpn = Number(parts[0]);
                var cat = Number(parts[1]);
                if (cat === 0) {
                  dsDmg += val[1];
                  dsHits += val[0];
                } else if (cat === 3 && (wpn === 1 || wpn === 2)) {
                  // Potential damage: weapon 1 (shells) + weapon 2 (torps/bombs); weapon 12 is spotting
                  dsPot += val[1];
                }
              });
              playerStatsTrack.push([Math.round(clk * 10) / 10, Math.round(dsHits), Math.round(dsDmg), Math.round(dsPot)]);
            }
          } else if (mid === shotKillMid) {
            var skArr = decodeShotKills(decomp, dv, base + 12, al, clk, hasShotKillBallistics);
            for (var ski = 0; ski < skArr.length; ski++) {
              var kEv = skArr[ski];
              var kKey = kEv.ownerId + ':' + kEv.shotId;
              var kList = shotKillsByKey.get(kKey);
              if (!kList) { kList = []; shotKillsByKey.set(kKey, kList); }
              kList.push(kEv);
            }
          }
        }
      } else if (ptype === 0x23 && sz >= 15) {
        var nSize = dv.getUint32(base + 5, true);
        var nStart = base + 9;
        var nEnd = Math.min(base + sz, nStart + nSize);
        if (nEnd > nStart) {
          var nEid = dv.getUint32(base, true);
          if (zoneByEid.has(nEid) && nEnd >= nStart + 4) {
            var pVal = dv.getFloat32(nEnd - 4, true);
            if (Number.isFinite(pVal) && pVal >= 0 && pVal <= 1.05) {
              var pClamped = Math.round(Math.min(1, pVal) * 1000) / 1000;
              var zProg = zoneByEid.get(nEid).progressTrack;
              var prevP = zProg.length ? zProg[zProg.length - 1][1] : -1;
              if (pClamped !== prevP) {
                zProg.push([Math.round(clk * 10) / 10, pClamped]);
              }
            }
          }
          var wSig = parseWeatherNested(dv, nStart, nEnd, clk);
          if (wSig) {
            if (wSig.kind === 'tr') {
              weatherTransitions.push({
                time: wSig.time,
                startTime: wSig.startTime,
                endTime: wSig.endTime,
                fromParam: wSig.fromParam,
                toParam: wSig.toParam,
              });
            } else {
              weatherNotifications.push({
                time: wSig.time,
                atTime: wSig.atTime,
                param: wSig.param,
              });
            }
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
      } else if (ptype === 0x2C && sz >= 32) {
        var eidC = dv.getUint32(base, true);
        var infoC = entityInfo.get(eidC);
        if (infoC && infoC.isPlayer) {
          var cx = dv.getFloat32(base + 8, true);
          var cz = dv.getFloat32(base + 16, true);
          var cyaw = dv.getFloat32(base + 20, true);
          if (Number.isFinite(cx) && Number.isFinite(cz) && Math.abs(cx) < 1500 && Math.abs(cz) < 1500) {
            posPackets++;
            if (cx < minX) minX = cx;
            if (cx > maxX) maxX = cx;
            if (cz < minZ) minZ = cz;
            if (cz > maxZ) maxZ = cz;
            var prevTC = lastSavedT.get(eidC);
            if (prevTC === undefined || clk - prevTC >= 0.9 || clk < prevTC) {
              var trC = tracks.get(eidC);
              if (!trC) { trC = []; tracks.set(eidC, trC); }
              trC.push([Math.round(clk * 10) / 10, Math.round(cx * 10) / 10, Math.round(cz * 10) / 10, Math.round(cyaw * 1000) / 1000]);
              lastSavedT.set(eidC, clk);
            }
          }
        }
      } else if (ptype === 0x22 && sz > 16 && !battleResultsRaw) {
        try {
          var sl = dv.getUint32(base, true);
          var endJson = base + 4 + Math.min(sl, sz - 4);
          battleResultsRaw = JSON.parse(decoder.decode(decomp.subarray(base + 4, endJson)));
        } catch (err) {
          battleResultsRaw = null;
        }
      }
      pos += 12 + sz;
    }

    // Sort shotKills per (ownerId, shotId) and join onto torpedoes & shells
    shotKillsByKey.forEach(function (list) {
      list.sort(function (a, b) { return a.time - b.time; });
    });
    function findShotKill(ownerId, shotId, t0, t1) {
      var list = shotKillsByKey.get(ownerId + ':' + shotId);
      if (!list) return null;
      for (var i = 0; i < list.length; i++) {
        var k = list[i];
        if (k.time > t0 && k.time <= t1) return k;
      }
      return null;
    }
    var torpKillJoined = 0;
    for (var tiJoin = 0; tiJoin < torpedoes.length; tiJoin++) {
      var tpJ = torpedoes[tiJoin];
      var tk = findShotKill(tpJ.ownerId, tpJ.shotId, tpJ.t, tpJ.t + 240);
      if (tk) {
        tpJ.killT = tk.time;
        tpJ.killX = tk.x;
        tpJ.killZ = tk.z;
        tpJ.hitType = tk.hitType;
        torpKillJoined++;
      }
    }
    var shellKillJoined = 0;
    for (var siJoin = 0; siJoin < shells.length; siJoin++) {
      var shJ = shells[siJoin];
      var skHit = findShotKill(shJ.ownerId, shJ.shotId, shJ.t, shJ.t + shJ.dur + 1.5);
      if (skHit) {
        shJ.dur = Math.round(Math.max(0.15, skHit.time - shJ.t) * 10) / 10;
        shJ.tx = skHit.x;
        shJ.tz = skHit.z;
        shellKillJoined++;
      }
    }
    weatherTransitions.sort(function (a, b) { return a.time - b.time; });
    weatherNotifications.sort(function (a, b) { return a.time - b.time; });

    var battleResults = parseBattleResultsJson(battleResultsRaw, meta);
    var operation = parseOperationTasks(battleResultsRaw, meta);
    var brByName = new Map();
    if (battleResults && battleResults.players) {
      for (var bri = 0; bri < battleResults.players.length; bri++) {
        var bp = battleResults.players[bri];
        bp.displayName = humanizeNpcName(bp.name);
        if (bp.name) brByName.set(bp.name, bp);
      }
    }

    var shotCountByEid = new Map();
    for (var evi = 0; evi < events.length; evi++) {
      var eeid = events[evi].eid;
      shotCountByEid.set(eeid, (shotCountByEid.get(eeid) || 0) + 1);
    }

    var entities = [];
    var durFinal = Math.max(maxClock, 1);
    // Collect per-entity hit event timestamps (from shotKill-joined shells/torpedoes or salvo arrivals)
    var hitTimesByEid = new Map();
    for (var hsi = 0; hsi < shells.length; hsi++) {
      var hsh = shells[hsi];
      var arrH = hitTimesByEid.get(hsh.ownerId);
      if (!arrH) { arrH = []; hitTimesByEid.set(hsh.ownerId, arrH); }
      arrH.push(Math.round((hsh.t + (hsh.dur || 0)) * 10) / 10);
    }
    for (var hti = 0; hti < torpedoes.length; hti++) {
      var htp = torpedoes[hti];
      if (htp.killT !== undefined && htp.hitType > 0) {
        var arrT = hitTimesByEid.get(htp.ownerId);
        if (!arrT) { arrT = []; hitTimesByEid.set(htp.ownerId, arrT); }
        arrT.push(htp.killT);
      }
    }
    hitTimesByEid.forEach(function (arr, eidH) {
      arr.sort(function (a, b) { return a - b; });
      if (arr.length > 200) {
        var stride = arr.length / 200;
        var slim = [];
        for (var si = 0; si < 200; si++) slim.push(arr[Math.floor(si * stride)]);
        hitTimesByEid.set(eidH, slim);
      }
    });

    // Determine each entity's deathT first so we can attribute approximate killTimes
    var enemyDeaths = [];
    var allyDeaths = [];
    tracks.forEach(function (tr, eidD) {
      var infoD = entityInfo.get(eidD);
      if (!infoD) return;
      var brD = brByName.get(infoD.rawName || infoD.name) || null;
      var hpSD = hpTracks.get(eidD) || [];
      var dT = null;
      for (var hiD = 0; hiD < hpSD.length; hiD++) {
        if (hpSD[hiD][1] <= 0) { dT = hpSD[hiD][0]; break; }
      }
      if (dT === null && brD && brD.survived === false && tr[tr.length - 1][0] < durFinal - 2) {
        dT = tr[tr.length - 1][0];
      }
      if (dT !== null) {
        if (infoD.relation === 2) enemyDeaths.push(dT);
        else allyDeaths.push(dT);
      }
    });
    enemyDeaths.sort(function (a, b) { return a - b; });
    allyDeaths.sort(function (a, b) { return a - b; });

    tracks.forEach(function (tr, eid) {
      if (tr.length < 1) return;
      var info = entityInfo.get(eid) || {
        eid: eid,
        rawName: '',
        name: '目标 #' + (eid & 0xFFFF),
        shipId: 0,
        relation: 2,
        isPlayer: false,
        isKnown: false,
        shipClassHint: '',
      };
      var br = brByName.get(info.rawName || info.name) || null;
      var dist = 0;
      for (var i = 1; i < tr.length; i++) {
        dist += Math.hypot(tr[i][1] - tr[i - 1][1], tr[i][2] - tr[i - 1][2]);
      }
      var hpS = hpTracks.get(eid) || [];
      var deathT = null;
      for (var hi = 0; hi < hpS.length; hi++) {
        if (hpS[hi][1] <= 0) { deathT = hpS[hi][0]; break; }
      }
      if (deathT === null && br && br.survived === false && tr[tr.length - 1][0] < durFinal - 2) {
        deathT = tr[tr.length - 1][0];
      }
      var hTimes = hitTimesByEid.get(eid) || [];
      var kCount = br ? (br.kills || 0) : 0;
      var kTimes = [];
      if (kCount > 0) {
        var pool = (info.relation === 2 ? allyDeaths : enemyDeaths).slice();
        if (hTimes.length && pool.length) {
          pool.sort(function (da, db) {
            var bestA = Infinity, bestB = Infinity;
            for (var ai = 0; ai < hTimes.length; ai++) {
              var d1 = Math.abs(hTimes[ai] - da); if (d1 < bestA) bestA = d1;
              var d2 = Math.abs(hTimes[ai] - db); if (d2 < bestB) bestB = d2;
            }
            return bestA - bestB;
          });
          kTimes = pool.slice(0, kCount).sort(function (a, b) { return a - b; });
        } else if (pool.length) {
          kTimes = pool.slice(0, kCount);
        }
      }
      entities.push({
        eid: eid,
        name: info.name,
        clanTag: br ? br.clanTag : '',
        shipId: info.shipId || (br ? br.shipId : 0),
        shipClassHint: info.shipClassHint || '',
        relation: info.relation,
        isPlayer: info.isPlayer,
        isKnown: info.isKnown,
        firstT: tr[0][0],
        lastT: tr[tr.length - 1][0],
        deathT: deathT,
        samples: tr,
        hpSamples: hpS,
        regenSamples: regenTracks.get(eid) || [],
        statsTrack: info.isPlayer ? playerStatsTrack : null,
        hitTimes: hTimes,
        killTimes: kTimes,
        build: buildByEid.get(eid) || null,
        dist: Math.round(dist * 10) / 10,
        shotCount: shotCountByEid.get(eid) || 0,
        damage: br ? br.damage : null,
        kills: br ? br.kills : null,
        hits: br ? br.mainHits : null,
        mainShots: br ? br.mainShots : null,
        secHits: br ? br.secHits : null,
        potentialDamage: br ? br.potentialDamage : null,
        spottingDamage: br ? br.spottingDamage : null,
        baseXP: br ? br.baseXP : null,
        battleXP: br ? br.battleXP : null,
        maxHP: br ? br.maxHP : null,
        remainingHP: br ? br.remainingHP : null,
        survived: br ? br.survived : null,
      });
    });

    entities.sort(function (a, b) {
      if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;
      if (a.relation !== b.relation) return a.relation - b.relation;
      return b.samples.length - a.samples.length;
    });

    var playerTeamId = (battleResults && battleResults.playerTeamId >= 0) ? battleResults.playerTeamId : 0;
    zones.sort(function (a, b) { return (a.index || 0) - (b.index || 0); });
    for (var zi = 0; zi < zones.length; zi++) {
      var zc = zones[zi];
      zc.ownerTrack = (zc.owners || []).map(function (pair) {
        var tid = pair[1];
        var rel = tid < 0 ? 0 : (tid === playerTeamId ? 1 : 2);
        return [pair[0], rel];
      });
      zc.owner = zc.ownerTrack.length ? zc.ownerTrack[0][1] : 0;
      delete zc.owners;
    }

    var absMax = Math.max(
      Math.abs(Number.isFinite(minX) ? minX : 500),
      Math.abs(Number.isFinite(maxX) ? maxX : 500),
      Math.abs(Number.isFinite(minZ) ? minZ : 500),
      Math.abs(Number.isFinite(maxZ) ? maxZ : 500),
      500
    );
    var halfBound = Math.ceil(absMax / 100) * 100;
    var mapSpaceKey = extractMapSpaceKey(meta);

    return {
      meta: meta,
      mapSpaceKey: mapSpaceKey,
      mapNameZh: resolveMapNameZh(meta.mapDisplayName || meta.mapName),
      battleTypeZh: operation ? '行动' : resolveBattleTypeZh(meta),
      dateTime: meta.dateTime || '',
      playerVehicle: meta.playerVehicle || '',
      duration: durFinal,
      posPackets: posPackets,
      bounds: { minX: -halfBound, maxX: halfBound, minZ: -halfBound, maxZ: halfBound },
      entities: entities,
      zones: zones,
      shells: shells,
      torpedoes: torpedoes,
      shotKillsJoined: { torpedoes: torpKillJoined, shells: shellKillJoined },
      weather: { transitions: weatherTransitions, notifications: weatherNotifications },
      smokes: smokes,
      events: events.slice(0, 600),
      vehicles: vehicles,
      battleResults: battleResults,
      operation: operation,
      analysis: buildAnalysis(entities, events, battleResults, durFinal, meta),
    };
  }

  async function parseReplay(arrayBuf) {
    var hdr = parseHeader(arrayBuf);
    var mapSpaceKey = extractMapSpaceKey(hdr.meta);
    if (!hdr.encrypted || hdr.encrypted.byteLength < 8) {
      return {
        meta: hdr.meta,
        mapSpaceKey: mapSpaceKey,
        mapNameZh: resolveMapNameZh(hdr.meta.mapDisplayName || hdr.meta.mapName),
        battleTypeZh: resolveBattleTypeZh(hdr.meta),
        dateTime: hdr.meta.dateTime || '',
        playerVehicle: hdr.meta.playerVehicle || '',
        duration: hdr.meta.duration || 0,
        posPackets: 0,
        bounds: { minX: -700, maxX: 700, minZ: -700, maxZ: 700 },
        entities: [],
        zones: [],
        shells: [],
        torpedoes: [],
        weather: { transitions: [], notifications: [] },
        smokes: [],
        events: [],
        vehicles: hdr.meta.vehicles || [],
        battleResults: null,
        operation: null,
        analysis: null,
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
