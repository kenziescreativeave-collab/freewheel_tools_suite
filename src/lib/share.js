// Share-link encoding. State lives entirely in the URL hash, no backend:
//   #tool=<tool-id>&data=<base64url(JSON)>

export function encodeData(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeData(str) {
  try {
    let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export function parseHash(hash = window.location.hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return { tool: params.get('tool'), data: params.get('data') };
}

export function buildHash(toolId, payload) {
  const p = new URLSearchParams();
  if (toolId) p.set('tool', toolId);
  if (payload !== undefined) p.set('data', encodeData(payload));
  return '#' + p.toString();
}

/** Full shareable URL for a tool and payload. */
export function buildShareUrl(toolId, payload) {
  const { origin, pathname, search } = window.location;
  return origin + pathname + search + buildHash(toolId, payload);
}

/** Decoded payload for toolId if the current hash carries one, else null. */
export function readSharedPayload(toolId) {
  const { tool, data } = parseHash();
  if (tool !== toolId || !data) return null;
  return decodeData(data);
}
