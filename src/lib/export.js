// File download, printing, and clipboard helpers.

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(filename, text, mime = 'text/plain;charset=utf-8') {
  downloadBlob(filename, new Blob([text], { type: mime }));
}

/** Opens a print dialog for an HTML fragment (e.g. a certificate card). */
export function printHtml(html, title = 'Print') {
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return false;
  w.document.write(
    `<!doctype html><html><head><title>${title}</title><style>
      body{font-family:system-ui,sans-serif;margin:0;padding:24px;color:#111}
      @page{margin:12mm}
    </style></head><body>${html}</body></html>`,
  );
  w.document.close();
  w.focus();
  w.print();
  return true;
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy path */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}
