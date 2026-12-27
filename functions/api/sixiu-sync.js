// Cloudflare Pages Function: per-device/per-user progress sync for /public/politics/
// Isolated by SHA-256 hash of user-chosen sync code (4-32 chars [A-Z0-9_-]) in NOTE_KV.

const CODE_RE = /^[A-Z0-9_-]{4,32}$/;
const MAX_BODY_BYTES = 65536;
const ALLOWED_TYPES = new Set(['all', '单选题', '多选题', '判断题']);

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

function normalizeCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase();
}

function getCodeFromRequest(request, url, bodyCode) {
  return normalizeCode(
    request.headers.get('X-Sync-Code') ||
    url.searchParams.get('code') ||
    bodyCode ||
    ''
  );
}

async function deriveKey(code) {
  const bytes = new TextEncoder().encode('sixiu-sync-v1:' + code);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  let hex = '';
  for (let i = 0; i < digest.length; i++) {
    hex += digest[i].toString(16).padStart(2, '0');
  }
  return `sixiu:sync:${hex}`;
}

function sanitizeIntArray(arr, minVal, maxVal) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  for (const v of arr) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= minVal && n <= maxVal) seen.add(n);
  }
  return [...seen].sort((a, b) => a - b);
}

function sanitizePayload(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const mastered = sanitizeIntArray(src.mastered, 1, 29);
  const mcqWrong = sanitizeIntArray(src.mcqWrong, 1, 603);

  const mcqPicked = {};
  if (src.mcqPicked && typeof src.mcqPicked === 'object' && !Array.isArray(src.mcqPicked)) {
    const keys = Object.keys(src.mcqPicked);
    for (let i = 0; i < keys.length && i < 650; i++) {
      const k = keys[i];
      const id = Number(k);
      if (!Number.isInteger(id) || id < 1 || id > 603) continue;
      const val = src.mcqPicked[k];
      if (typeof val !== 'string') continue;
      const cleanVal = val.trim().slice(0, 10);
      if (cleanVal) mcqPicked[String(id)] = cleanVal;
    }
  }

  let mcqChapter = Number(src.mcqChapter);
  if (!Number.isInteger(mcqChapter) || mcqChapter < -2 || mcqChapter > 6) mcqChapter = -1;

  const mcqType = ALLOWED_TYPES.has(src.mcqType) ? src.mcqType : 'all';
  const mcqShuffle = Boolean(src.mcqShuffle);

  let mcqIdx = Number(src.mcqIdx);
  if (!Number.isInteger(mcqIdx) || mcqIdx < 0 || mcqIdx > 603) mcqIdx = 0;

  const rawUpdated = Number(src.updatedAt);
  const updatedAt = Number.isFinite(rawUpdated) && rawUpdated > 0 ? Math.floor(rawUpdated) : Date.now();

  return {
    updatedAt,
    mastered,
    mcqPicked,
    mcqWrong,
    mcqChapter,
    mcqType,
    mcqShuffle,
    mcqIdx,
  };
}

export async function onRequestGet({ request, env }) {
  if (!env || !env.NOTE_KV) {
    return jsonResponse({ ok: false, error: 'KV 未绑定' }, 503);
  }
  const url = new URL(request.url);
  const code = getCodeFromRequest(request, url);
  if (!CODE_RE.test(code)) {
    return jsonResponse({ ok: false, error: '同步码需为 4–32 位字母、数字、下划线或连字符' }, 400);
  }

  try {
    const key = await deriveKey(code);
    const raw = await env.NOTE_KV.get(key);
    if (!raw) {
      return jsonResponse({ ok: true, exists: false, data: null });
    }
    const parsed = JSON.parse(raw);
    return jsonResponse({ ok: true, exists: true, data: sanitizePayload(parsed) });
  } catch (err) {
    return jsonResponse({ ok: false, error: '读取云端进度失败' }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!env || !env.NOTE_KV) {
    return jsonResponse({ ok: false, error: 'KV 未绑定' }, 503);
  }
  const url = new URL(request.url);
  let bodyText = '';
  try {
    bodyText = await request.text();
  } catch (_) {
    return jsonResponse({ ok: false, error: '请求体读取失败' }, 400);
  }
  const byteLen = new TextEncoder().encode(bodyText).byteLength;
  if (byteLen > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: '数据超过大小限制（64KB）' }, 413);
  }

  let body;
  try {
    body = JSON.parse(bodyText || '{}');
  } catch (_) {
    return jsonResponse({ ok: false, error: 'JSON 格式错误' }, 400);
  }

  const code = getCodeFromRequest(request, url, body && body.code);
  if (!CODE_RE.test(code)) {
    return jsonResponse({ ok: false, error: '同步码需为 4–32 位字母、数字、下划线或连字符' }, 400);
  }

  const clean = sanitizePayload(body && body.data);
  clean.updatedAt = Date.now();

  try {
    const key = await deriveKey(code);
    await env.NOTE_KV.put(key, JSON.stringify(clean));
    return jsonResponse({ ok: true, updatedAt: clean.updatedAt, pickedCount: Object.keys(clean.mcqPicked).length });
  } catch (_) {
    return jsonResponse({ ok: false, error: '保存云端进度失败' }, 500);
  }
}
