const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function randomSlug(len = 4) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const target = new URL(`/note/${randomSlug(4)}`, url.origin);
  return Response.redirect(target.toString(), 302);
}
