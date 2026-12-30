const TOKEN_RE = /^[A-Za-z0-9_-]{24,64}$/;

export async function onRequestGet({ params, env }) {
  if (!env || !env.NOTE_KV) {
    return new Response("Not found", { status: 404 });
  }
  const raw = Array.isArray(params.token) ? params.token[0] : params.token;
  const token = typeof raw === "string" ? raw.trim() : "";
  if (!TOKEN_RE.test(token)) {
    return new Response("Not found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  const content = await env.NOTE_KV.get(`sub:${token}`, "text");
  if (!content) {
    return new Response("Not found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  return new Response(content, {
    status: 200,
    headers: {
      "Content-Type": "text/yaml; charset=utf-8",
      "Content-Disposition": 'inline; filename="profile.yaml"',
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
      "profile-update-interval": "24",
    },
  });
}
