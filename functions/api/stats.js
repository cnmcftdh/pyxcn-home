const STATS_KEY = 'stats:posts:v1';
const VALID_ID = /^[a-z0-9_-]{1,64}$/i;
const VALID_ACTIONS = new Set(['view', 'like', 'unlike']);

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

async function readStatsMap(kv) {
  const raw = await kv.get(STATS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

export async function onRequestGet({ env }) {
  if (!env || !env.NOTE_KV) {
    return jsonResponse({ ok: false, error: 'KV_NOT_BOUND' }, 503);
  }
  const stats = await readStatsMap(env.NOTE_KV);
  return jsonResponse({ ok: true, stats }, 200);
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

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  const action = typeof body.action === 'string' ? body.action.trim() : '';

  if (!VALID_ID.test(id) || !VALID_ACTIONS.has(action)) {
    return jsonResponse({ ok: false, error: 'INVALID_PARAMS' }, 400);
  }

  const all = await readStatsMap(env.NOTE_KV);
  const current = all[id] && typeof all[id] === 'object' ? all[id] : {};
  let views = Number.isFinite(current.views) && current.views > 0 ? Math.floor(current.views) : 0;
  let likes = Number.isFinite(current.likes) && current.likes > 0 ? Math.floor(current.likes) : 0;

  if (action === 'view') {
    views += 1;
  } else if (action === 'like') {
    likes += 1;
  } else if (action === 'unlike') {
    likes = Math.max(0, likes - 1);
  }

  all[id] = { views, likes };
  await env.NOTE_KV.put(STATS_KEY, JSON.stringify(all));

  return jsonResponse({ ok: true, id, views, likes }, 200);
}
