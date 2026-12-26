const UPSTREAM_ORIGIN = 'https://note.ms';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function isStaticAsset(restPath) {
  return restPath.startsWith('lib/') || restPath.startsWith('meta/');
}

function buildRestPath(rawParam) {
  if (!rawParam) return '';
  if (Array.isArray(rawParam)) return rawParam.filter(Boolean).join('/');
  return String(rawParam).replace(/^\/+/, '');
}

function rewriteLocation(loc, origin) {
  if (!loc) return loc;
  if (loc.startsWith(UPSTREAM_ORIGIN + '/')) {
    return `${origin}/note/${loc.slice(UPSTREAM_ORIGIN.length + 1)}`;
  }
  if (loc === UPSTREAM_ORIGIN) {
    return `${origin}/note/`;
  }
  if (loc.startsWith('/') && !loc.startsWith('/note/')) {
    return `${origin}/note${loc}`;
  }
  return loc;
}

function rewriteHtml(html) {
  let out = html;
  // Remove upstream Cloudflare Insights beacon and challenge-platform inline snippet
  out = out.replace(/<script[^>]*static\.cloudflareinsights\.com[^>]*><\/script>/gi, '');
  out = out.replace(/<script>\(function\(\)\{function c\(\)\{[\s\S]*?\/cdn-cgi\/challenge-platform[\s\S]*?\}\)\(\);<\/script>/gi, '');
  // Rewrite upstream home links and relative asset paths to stay under /note/
  out = out.replace(/https:\/\/note\.ms\//g, '/note/');
  out = out.replace(/(href|src|content)=(["'])lib\//gi, '$1=$2/note/lib/');
  out = out.replace(/(href|src|content)=(["'])meta\//gi, '$1=$2/note/meta/');
  return out;
}

export async function onRequest(context) {
  const { request, params } = context;
  const reqUrl = new URL(request.url);
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Allow': 'GET, HEAD, POST, OPTIONS',
        'Access-Control-Allow-Origin': reqUrl.origin,
        'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept',
      },
    });
  }

  if (method !== 'GET' && method !== 'HEAD' && method !== 'POST') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD, POST, OPTIONS' },
    });
  }

  const restPath = buildRestPath(params && params.path);
  const upstreamUrl = `${UPSTREAM_ORIGIN}/${restPath}${reqUrl.search}`;

  const outHeaders = new Headers();
  outHeaders.set('User-Agent', BROWSER_UA);
  outHeaders.set('Accept', request.headers.get('Accept') || 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8');
  outHeaders.set('Accept-Language', request.headers.get('Accept-Language') || 'zh-CN,zh;q=0.9,en;q=0.8');
  outHeaders.set('Origin', UPSTREAM_ORIGIN);
  outHeaders.set('Referer', `${UPSTREAM_ORIGIN}/${restPath}`);

  const contentType = request.headers.get('Content-Type');
  if (contentType && method === 'POST') {
    outHeaders.set('Content-Type', contentType);
  }
  const xrw = request.headers.get('X-Requested-With');
  if (xrw) {
    outHeaders.set('X-Requested-With', xrw);
  }

  let body = undefined;
  if (method === 'POST') {
    body = await request.arrayBuffer();
  }

  let upstreamRes;
  try {
    upstreamRes = await fetch(upstreamUrl, {
      method,
      headers: outHeaders,
      body,
      redirect: 'manual',
    });
  } catch (err) {
    return new Response(`Upstream note.ms error: ${err && err.message ? err.message : err}`, {
      status: 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const resHeaders = new Headers();
  const resCT = upstreamRes.headers.get('Content-Type') || '';
  if (resCT) resHeaders.set('Content-Type', resCT);

  const location = upstreamRes.headers.get('Location');
  if (location) {
    resHeaders.set('Location', rewriteLocation(location, reqUrl.origin));
  }

  if (isStaticAsset(restPath) && upstreamRes.ok) {
    resHeaders.set('Cache-Control', 'public, max-age=86400');
  } else {
    resHeaders.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  }
  resHeaders.set('X-Content-Type-Options', 'nosniff');
  resHeaders.set('X-Mirror-Upstream', 'note.ms');

  if (method === 'HEAD' || upstreamRes.status === 204 || upstreamRes.status === 304) {
    return new Response(null, { status: upstreamRes.status, headers: resHeaders });
  }

  if (resCT.toLowerCase().includes('text/html') && upstreamRes.status === 200) {
    const html = await upstreamRes.text();
    return new Response(rewriteHtml(html), {
      status: upstreamRes.status,
      headers: resHeaders,
    });
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers: resHeaders,
  });
}
