const MAX_RESULTS = 15;
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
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
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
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

  const tasks = SEARX_INSTANCES.map(async (base) => {
    const res = await fetchWithTimeout(
      `${base}?${qs}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept': 'application/json',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        },
      },
      3500,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data.results) ? data.results : [];
    const normalized = normalizeResults(
      list.map((r) => ({ title: r.title, url: r.url, snippet: r.content })),
    );
    if (!normalized.length) throw new Error('empty');
    return normalized;
  });

  try {
    return await Promise.any(tasks);
  } catch (_) {
    return [];
  }
}

async function searchBingRss(query) {
  const qs = new URLSearchParams({
    q: query,
    format: 'rss',
    count: String(MAX_RESULTS),
    setlang: 'zh-CN',
  }).toString();

  try {
    const res = await fetchWithTimeout(
      `https://www.bing.com/search?${qs}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept': 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        },
      },
      5500,
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [];
    const itemRe = /<item>([\s\S]*?)<\/item>/gi;
    let m;
    while ((m = itemRe.exec(xml)) !== null && items.length < MAX_RESULTS) {
      const block = m[1];
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
      const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
      const descMatch = block.match(/<description>([\s\S]*?)<\/description>/i);
      if (!linkMatch) continue;
      items.push({
        title: titleMatch ? decodeHtmlEntities(titleMatch[1]) : '',
        url: decodeHtmlEntities(linkMatch[1]).trim(),
        snippet: descMatch ? decodeHtmlEntities(descMatch[1]) : '',
      });
    }
    return normalizeResults(items);
  } catch (_) {
    return [];
  }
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

  const bingResults = await searchBingRss(query);
  if (bingResults.length > 0) {
    return jsonResponse({ ok: true, query, source: 'Bing RSS 备用', results: bingResults }, 200);
  }

  return jsonResponse(
    { ok: false, error: '当前公开搜索节点繁忙，请稍后再试或在设置中填入 Serper API Key', results: [] },
    503,
  );
}
