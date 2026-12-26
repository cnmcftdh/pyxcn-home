const FILE_TTL_SEC = 1800; // 30 minutes
const FILE_TTL_MS = FILE_TTL_SEC * 1000;
const TEXT_PERMANENT_MAX_BYTES = 1048576; // 1 MB UTF-8
const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_ROOM_ITEMS = 120;
const ROOM_CODE_RE = /^[A-Z0-9_-]{4,32}$/;
const INLINE_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
]);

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

function getCodeFromRequest(request, url) {
  const fromHeader = request.headers.get('X-Drop-Code');
  const fromQuery = url.searchParams.get('code');
  return normalizeCode(fromHeader || fromQuery || '');
}

async function deriveRoomHash(code) {
  const data = new TextEncoder().encode('drop-v1:' + code);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function roomKey(roomHash) {
  return `drop:room:${roomHash}`;
}

function fileKey(roomHash, id) {
  return `drop:file:${roomHash}:${id}`;
}

function makeItemId() {
  const rand = new Uint8Array(6);
  crypto.getRandomValues(rand);
  let hex = '';
  for (let i = 0; i < rand.length; i++) hex += rand[i].toString(16).padStart(2, '0');
  return `${Date.now().toString(36)}-${hex}`;
}

function sanitizeFileName(name, fallback = 'file.bin') {
  const raw = typeof name === 'string' ? name : '';
  const cleaned = raw
    .replace(/[\r\n\0/\\:*?"<>|]+/g, '_')
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

function pruneExpiredItems(items, now) {
  let pruned = false;
  const kept = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it || typeof it !== 'object') {
      pruned = true;
      continue;
    }
    if (it.type === 'file' && !it.permanent && Number.isFinite(it.expiresAt) && it.expiresAt <= now) {
      pruned = true;
      continue;
    }
    kept.push(it);
  }
  return { items: kept, pruned };
}

function enforceMaxItems(items) {
  if (items.length <= MAX_ROOM_ITEMS) return { items, dropped: [] };
  const dropCount = items.length - MAX_ROOM_ITEMS;
  const dropped = items.slice(0, dropCount);
  return { items: items.slice(dropCount), dropped };
}

async function readRoom(kv, roomHash) {
  const raw = await kv.get(roomKey(roomHash));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed && parsed.items) ? parsed.items : [];
  } catch (_) {
    return [];
  }
}

async function writeRoom(kv, roomHash, items, now) {
  await kv.put(roomKey(roomHash), JSON.stringify({ updatedAt: now, items }));
}

export async function onRequestGet({ request, env }) {
  if (!env || !env.NOTE_KV) {
    return jsonResponse({ ok: false, error: 'KV_NOT_BOUND' }, 503);
  }

  const url = new URL(request.url);
  const code = getCodeFromRequest(request, url);
  if (!ROOM_CODE_RE.test(code)) {
    return jsonResponse({ ok: false, error: 'INVALID_CODE', message: '取件码需为 4–32 位字母、数字、下划线或短横线' }, 400);
  }

  const now = Date.now();
  const roomHash = await deriveRoomHash(code);
  const rawItems = await readRoom(env.NOTE_KV, roomHash);
  const { items, pruned } = pruneExpiredItems(rawItems, now);
  if (pruned) {
    await writeRoom(env.NOTE_KV, roomHash, items, now);
  }

  const downloadId = url.searchParams.get('download');
  if (downloadId) {
    const target = items.find((it) => it && it.id === downloadId && it.type === 'file');
    if (!target) {
      return jsonResponse({ ok: false, error: 'NOT_FOUND', message: '文件不存在或已过期' }, 404);
    }
    if (!target.permanent && Number.isFinite(target.expiresAt) && target.expiresAt <= now) {
      return jsonResponse({ ok: false, error: 'EXPIRED', message: '文件已超过 30 分钟保存期' }, 404);
    }
    const buf = await env.NOTE_KV.get(fileKey(roomHash, target.id), 'arrayBuffer');
    if (!buf) {
      return jsonResponse({ ok: false, error: 'EXPIRED', message: '文件内容已过期或不存在' }, 404);
    }

    const mime = typeof target.mime === 'string' && target.mime ? target.mime : 'application/octet-stream';
    const wantPreview = url.searchParams.get('preview') === '1';
    const allowInline = wantPreview && INLINE_IMAGE_MIMES.has(mime.split(';')[0].trim().toLowerCase());
    const safeName = sanitizeFileName(target.name, 'file.bin');
    const disposition = allowInline
      ? `inline; filename*=UTF-8''${encodeURIComponent(safeName)}`
      : `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`;

    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': allowInline ? mime : 'application/octet-stream',
        'Content-Disposition': disposition,
        'Content-Length': String(buf.byteLength),
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      },
    });
  }

  return jsonResponse({ ok: true, serverNow: now, items }, 200);
}

export async function onRequestPost({ request, env }) {
  if (!env || !env.NOTE_KV) {
    return jsonResponse({ ok: false, error: 'KV_NOT_BOUND' }, 503);
  }

  const url = new URL(request.url);
  const code = getCodeFromRequest(request, url);
  if (!ROOM_CODE_RE.test(code)) {
    return jsonResponse({ ok: false, error: 'INVALID_CODE', message: '取件码需为 4–32 位字母、数字、下划线或短横线' }, 400);
  }

  const now = Date.now();
  const roomHash = await deriveRoomHash(code);
  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();

  let newItem = null;

  if (contentType.includes('multipart/form-data')) {
    let form;
    try {
      form = await request.formData();
    } catch (_) {
      return jsonResponse({ ok: false, error: 'INVALID_FORM', message: '无法解析上传文件' }, 400);
    }
    const file = form.get('file');
    if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
      return jsonResponse({ ok: false, error: 'NO_FILE', message: '请选择要上传的文件' }, 400);
    }
    const size = Number(file.size) || 0;
    if (size <= 0) {
      return jsonResponse({ ok: false, error: 'EMPTY_FILE', message: '不能上传空文件' }, 400);
    }
    if (size > MAX_FILE_BYTES) {
      return jsonResponse({ ok: false, error: 'TOO_LARGE', message: '单个文件不能超过 15 MB' }, 413);
    }

    const buf = await file.arrayBuffer();
    const actualSize = buf.byteLength;
    if (actualSize <= 0 || actualSize > MAX_FILE_BYTES) {
      return jsonResponse({ ok: false, error: 'TOO_LARGE', message: '单个文件不能超过 15 MB' }, 413);
    }

    const id = makeItemId();
    const name = sanitizeFileName(file.name, 'file.bin');
    const mime = (file.type && typeof file.type === 'string') ? file.type.slice(0, 100) : 'application/octet-stream';

    await env.NOTE_KV.put(fileKey(roomHash, id), buf, { expirationTtl: FILE_TTL_SEC });
    newItem = {
      id,
      type: 'file',
      name,
      mime,
      size: actualSize,
      createdAt: now,
      expiresAt: now + FILE_TTL_MS,
      permanent: false,
    };
  } else {
    let body;
    try {
      const raw = await request.text();
      body = raw ? JSON.parse(raw) : {};
    } catch (_) {
      return jsonResponse({ ok: false, error: 'INVALID_JSON', message: '请求格式错误' }, 400);
    }

    const text = typeof body.text === 'string' ? body.text : '';
    if (!text.trim()) {
      return jsonResponse({ ok: false, error: 'EMPTY_TEXT', message: '请输入要发送的文字内容' }, 400);
    }

    const encoded = new TextEncoder().encode(text);
    const byteLen = encoded.byteLength;

    if (byteLen > MAX_FILE_BYTES) {
      return jsonResponse({ ok: false, error: 'TOO_LARGE', message: '文字内容超过 15 MB 上限' }, 413);
    }

    const id = makeItemId();
    if (byteLen <= TEXT_PERMANENT_MAX_BYTES) {
      newItem = {
        id,
        type: 'text',
        text,
        size: byteLen,
        createdAt: now,
        permanent: true,
      };
    } else {
      const name = `长文本_${id.slice(-6)}.txt`;
      const mime = 'text/plain; charset=utf-8';
      await env.NOTE_KV.put(fileKey(roomHash, id), encoded.buffer, { expirationTtl: FILE_TTL_SEC });
      newItem = {
        id,
        type: 'file',
        name,
        mime,
        size: byteLen,
        fromLongText: true,
        createdAt: now,
        expiresAt: now + FILE_TTL_MS,
        permanent: false,
      };
    }
  }

  const rawItems = await readRoom(env.NOTE_KV, roomHash);
  const { items: prunedItems } = pruneExpiredItems(rawItems, now);
  prunedItems.push(newItem);
  const { items: finalItems, dropped } = enforceMaxItems(prunedItems);

  for (let i = 0; i < dropped.length; i++) {
    if (dropped[i] && dropped[i].type === 'file') {
      await env.NOTE_KV.delete(fileKey(roomHash, dropped[i].id)).catch(() => {});
    }
  }

  await writeRoom(env.NOTE_KV, roomHash, finalItems, now);
  return jsonResponse({ ok: true, serverNow: now, item: newItem, items: finalItems }, 200);
}

export async function onRequestDelete({ request, env }) {
  if (!env || !env.NOTE_KV) {
    return jsonResponse({ ok: false, error: 'KV_NOT_BOUND' }, 503);
  }

  const url = new URL(request.url);
  const code = getCodeFromRequest(request, url);
  if (!ROOM_CODE_RE.test(code)) {
    return jsonResponse({ ok: false, error: 'INVALID_CODE', message: '无效的取件码' }, 400);
  }

  let id = url.searchParams.get('id') || '';
  if (!id) {
    try {
      const raw = await request.text();
      if (raw) {
        const body = JSON.parse(raw);
        if (body && typeof body.id === 'string') id = body.id;
      }
    } catch (_) {}
  }
  id = id.trim();
  if (!id) {
    return jsonResponse({ ok: false, error: 'MISSING_ID', message: '缺少记录 ID' }, 400);
  }

  const now = Date.now();
  const roomHash = await deriveRoomHash(code);
  const rawItems = await readRoom(env.NOTE_KV, roomHash);
  const { items: prunedItems } = pruneExpiredItems(rawItems, now);

  let removed = null;
  const nextItems = [];
  for (let i = 0; i < prunedItems.length; i++) {
    if (prunedItems[i] && prunedItems[i].id === id) {
      removed = prunedItems[i];
    } else {
      nextItems.push(prunedItems[i]);
    }
  }

  if (removed && removed.type === 'file') {
    await env.NOTE_KV.delete(fileKey(roomHash, removed.id)).catch(() => {});
  }

  await writeRoom(env.NOTE_KV, roomHash, nextItems, now);
  return jsonResponse({ ok: true, serverNow: now, deleted: Boolean(removed), items: nextItems }, 200);
}
