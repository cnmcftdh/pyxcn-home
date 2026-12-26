const VORTEX_BASE = 'https://vortex.wowsgame.cn/api';

function jsonResponse(payload, status = 200, cacheSec = 0) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': cacheSec > 0 ? `public, max-age=${cacheSec}` : 'no-store, no-cache, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
  };
  return new Response(JSON.stringify(payload), { status, headers });
}

function safeDiv(a, b, mult = 1, digits = 2) {
  if (!b || !Number.isFinite(a) || !Number.isFinite(b)) return 0;
  const v = (a / b) * mult;
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

function summarizePvp(pvp) {
  if (!pvp || typeof pvp !== 'object') return null;
  const battles = Number(pvp.battles_count) || 0;
  const wins = Number(pvp.wins) || 0;
  const survived = Number(pvp.survived_battles) || 0;
  const frags = Number(pvp.frags) || 0;
  const dmg = Number(pvp.damage_dealt) || 0;
  const exp = Number(pvp.original_exp) || Number(pvp.exp) || 0;
  const shots = Number(pvp.shots_by_main) || 0;
  const hits = Number(pvp.hits_by_main) || 0;
  const deaths = Math.max(1, battles - survived);
  const planes = Number(pvp.planes_killed) || 0;
  const spotDmg = Number(pvp.scouting_damage) || 0;
  const potDmg = Number(pvp.art_agro) || 0;

  return {
    battles,
    wins,
    losses: Number(pvp.losses) || 0,
    winRate: safeDiv(wins, battles, 100, 2),
    surviveRate: safeDiv(survived, battles, 100, 2),
    avgDmg: safeDiv(dmg, battles, 1, 0),
    avgExp: safeDiv(exp, battles, 1, 0),
    avgFrags: safeDiv(frags, battles, 1, 2),
    kd: safeDiv(frags, deaths, 1, 2),
    mainHitRate: safeDiv(hits, shots, 100, 1),
    avgSpotDmg: safeDiv(spotDmg, battles, 1, 0),
    avgPotDmg: safeDiv(potDmg, battles, 1, 0),
    avgPlanes: safeDiv(planes, battles, 1, 2),
    maxDmg: Number(pvp.max_damage_dealt) || 0,
    maxFrags: Number(pvp.max_frags) || 0,
    maxExp: Number(pvp.max_exp) || 0,
    maxPlanes: Number(pvp.max_planes_killed) || 0,
  };
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const action = (url.searchParams.get('action') || '').trim().toLowerCase();

  try {
    if (action === 'search') {
      const q = (url.searchParams.get('q') || '').trim();
      if (q.length < 2 || q.length > 40) {
        return jsonResponse({ ok: false, error: 'INVALID_QUERY', message: '请输入 2–40 位玩家昵称' }, 400);
      }
      const upstream = `${VORTEX_BASE}/accounts/search/autocomplete/${encodeURIComponent(q)}/`;
      const resp = await fetch(upstream, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json',
        },
      });
      if (!resp.ok) {
        return jsonResponse({ ok: false, error: 'UPSTREAM_ERROR', message: `国服接口返回 ${resp.status}` }, 502);
      }
      const data = await resp.json();
      const players = Array.isArray(data && data.data)
        ? data.data.map((p) => ({
          id: String(p.spa_id),
          name: String(p.name || ''),
          hidden: Boolean(p.hidden),
        }))
        : [];
      return jsonResponse({ ok: true, players }, 200, 60);
    }

    if (action === 'stats') {
      const id = (url.searchParams.get('id') || '').trim();
      if (!/^\d{5,16}$/.test(id)) {
        return jsonResponse({ ok: false, error: 'INVALID_ID', message: '无效的玩家 ID' }, 400);
      }
      const hdr = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
      };
      const [accResp, shipsResp] = await Promise.all([
        fetch(`${VORTEX_BASE}/accounts/${id}/`, { headers: hdr }),
        fetch(`${VORTEX_BASE}/accounts/${id}/ships/pvp/`, { headers: hdr }),
      ]);
      if (!accResp.ok) {
        return jsonResponse({ ok: false, error: 'UPSTREAM_ERROR', message: `国服战绩接口返回 ${accResp.status}` }, 502);
      }
      const accJson = await accResp.json();
      const acc = accJson && accJson.data && accJson.data[id];
      if (!acc) {
        return jsonResponse({ ok: false, error: 'NOT_FOUND', message: '未找到该玩家数据' }, 404);
      }
      if (acc.hidden_profile) {
        return jsonResponse({ ok: true, id, name: acc.name || '', hidden: true, overall: null, ships: [] }, 200, 60);
      }
      const overall = summarizePvp(acc.statistics && acc.statistics.pvp);
      const ships = [];
      if (shipsResp.ok) {
        const shipsJson = await shipsResp.json();
        const shipMap = shipsJson && shipsJson.data && shipsJson.data[id] && shipsJson.data[id].statistics;
        if (shipMap && typeof shipMap === 'object') {
          for (const [shipId, entry] of Object.entries(shipMap)) {
            const pvp = entry && entry.pvp;
            const s = summarizePvp(pvp);
            if (s && s.battles > 0) {
              ships.push({ shipId: Number(shipId), ...s });
            }
          }
          ships.sort((a, b) => b.battles - a.battles);
        }
      }
      return jsonResponse({
        ok: true,
        id,
        name: acc.name || '',
        hidden: false,
        dogTag: acc.dog_tag || null,
        overall,
        ships: ships.slice(0, 200),
      }, 200, 120);
    }

    return jsonResponse({ ok: false, error: 'INVALID_ACTION', message: '支持 action=search 或 action=stats' }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'FETCH_FAILED', message: err && err.message ? err.message : '请求国服接口失败' }, 502);
  }
}
