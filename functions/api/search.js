const MAX_RESULTS = 15;
const SEARX_INSTANCES = [
  'https://searx.be/search',
  'https://searx.tiekoetter.com/search',
  'https://paulgo.io/search',
  'https://search.sapti.me/search',
];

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

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function stripTags(str) {
  return decodeHtmlEntities(String(str || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function normalizeResults(rawList) {
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    if (!item || typeof item.url !== 'string') continue;
    let parsed;
    try {
      parsed = new URL(item.url);
    } catch (_) {
      continue;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
    const key = parsed.href;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      title: stripTags(item.title || parsed.hostname).slice(0, 140),
      url: parsed.href,
      host: parsed.hostname,
      origin: parsed.origin,
      snippet: stripTags(item.snippet || '').slice(0, 260),
    });
    if (out.length >= MAX_RESULTS) break;
  }
  return out;
}

async function fetchWithTimeout(url, options, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function searchSerper(query, page, apiKey) {
  const res = await fetchWithTimeout(
    'https://google.serper.dev/search',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': apiKey,
      },
      body: JSON.stringify({ q: query, gl: 'cn', hl: 'zh-cn', page, num: MAX_RESULTS }),
    },
    6000,
  );
  if (!res.ok) throw new Error(`Serper HTTP ${res.status}`);
  const data = await res.json();
  const organic = Array.isArray(data.organic) ? data.organic : [];
  return normalizeResults(organic.map((r) => ({ title: r.title, url: r.link, snippet: r.snippet })));
}

async function searchSearxng(query, page) {
  const qs = new URLSearchParams({
    q: query,
    format: 'json',
    engines: 'google',
    language: 'zh-CN',
    pageno: String(page),
  }).toString();

  for (const base of SEARX_INSTANCES) {
    try {
      const res = await fetchWithTimeout(
        `${base}?${qs}`,
        {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; pyxcn-search/1.0)',
            'Accept': 'application/json',
          },
        },
        4500,
      );
      if (!res.ok) continue;
      const data = await res.json();
      const list = Array.isArray(data.results) ? data.results : [];
      const normalized = normalizeResults(
        list.map((r) => ({ title: r.title, url: r.url, snippet: r.content })),
      );
      if (normalized.length > 0) return normalized;
    } catch (_) {
      // Try next instance
    }
  }
  return [];
}

async function searchDuckDuckGo(query) {
  const body = new URLSearchParams({ q: query, kl: 'cn-zh' }).toString();
  const res = await fetchWithTimeout(
    'https://html.duckduckgo.com/html/',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      body,
    },
    5500,
  );
  if (!res.ok) return [];
  const html = await res.text();
  const results = [];
  const blockRe = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/div>)?/gi;
  let m;
  while ((m = blockRe.exec(html)) !== null && results.length < MAX_RESULTS) {
    let href = decodeHtmlEntities(m[1]);
    if (href.startsWith('//')) href = 'https:' + href;
    try {
      const u = new URL(href);
      const uddg = u.searchParams.get('uddg');
      if (uddg) href = uddg;
    } catch (_) {
      continue;
    }
    results.push({
      title: m[2],
      url: href,
      snippet: m[3] || m[4] || '',
    });
  }
  return normalizeResults(results);
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const query = (url.searchParams.get('q') || '').trim();
  const page = Math.max(1, Math.min(10, Math.floor(Number(url.searchParams.get('page')) || 1)));

  if (!query || query.length > 120) {
    return jsonResponse({ ok: false, error: '请输入 1–120 字的搜索关键词' }, 400);
  }

  const serperKey = (request.headers.get('X-Serper-Key') || '').trim();
  if (serperKey) {
    try {
      const results = await searchSerper(query, page, serperKey);
      return jsonResponse({ ok: true, query, source: 'Google (Serper)', results }, 200);
    } catch (err) {
      return jsonResponse({ ok: false, error: err && err.message ? err.message : 'Serper 请求失败' }, 502);
    }
  }

  const googleResults = await searchSearxng(query, page);
  if (googleResults.length > 0) {
    return jsonResponse({ ok: true, query, source: 'Google (SearXNG)', results: googleResults }, 200);
  }

  const ddgResults = await searchDuckDuckGo(query);
  if (ddgResults.length > 0) {
    return jsonResponse({ ok: true, query, source: 'DuckDuckGo 备用', results: ddgResults }, 200);
  }

  return jsonResponse({ ok: false, error: '当前公开搜索节点繁忙，请稍后再试或在设置中填入 Serper API Key', results: [] }, 503);
}
