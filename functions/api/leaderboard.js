const LB_KEY = 'leaderboard:2048:v1';
const MAX_ITEMS = 20;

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

async function readItems(kv) {
  const raw = await kv.get(LB_KEY);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function isPowerOfTwo(n) {
  return Number.isInteger(n) && n >= 4 && n <= 131072 && (n & (n - 1)) === 0;
}

export async function onRequestGet({ env }) {
  if (!env || !env.NOTE_KV) {
    return jsonResponse({ ok: false, error: 'KV_NOT_BOUND' }, 503);
  }
  const items = await readItems(env.NOTE_KV);
  return jsonResponse({ ok: true, items }, 200);
}

export async function onRequestPost({ request, env }) {
  if (!env || !env.NOTE_KV) {
    return jsonResponse({ ok: false, error: 'KV_NOT_BOUND' }, 503);
  }

  let body;
  try {
    const text = await request.text();
    body = text ? JSON.parse(text) : {};
  } catch (_) {
    return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
  }

  const rawName = typeof body.name === 'string' ? body.name.trim() : '';
  const name = (rawName || '匿名玩家').slice(0, 16);
  const score = Math.floor(Number(body.score));
  const maxTile = Math.floor(Number(body.maxTile));

  if (!Number.isFinite(score) || score <= 0 || score > 1000000 || !isPowerOfTwo(maxTile)) {
    return jsonResponse({ ok: false, error: 'INVALID_SCORE' }, 400);
  }

  const now = new Date();
  const date = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
  const entry = { name, score, maxTile, date };

  const items = await readItems(env.NOTE_KV);
  items.push(entry);
  items.sort((a, b) => (b.score - a.score) || (b.maxTile - a.maxTile));
  const trimmed = items.slice(0, MAX_ITEMS);
  await env.NOTE_KV.put(LB_KEY, JSON.stringify(trimmed));

  const rank = trimmed.indexOf(entry) + 1;
  return jsonResponse({ ok: true, rank: rank > 0 ? rank : null, items: trimmed }, 200);
}
