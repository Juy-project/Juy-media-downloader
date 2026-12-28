// Cloudflare Worker backend for Juy Media Downloader.
// Deploy this Worker, then set API_BASE in index.html to its URL.
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const target = url.searchParams.get('url');
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,OPTIONS' };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (!target) return Response.json({ error: 'url wajib diisi' }, { status: 400, headers: cors });
    let page;
    try { page = new URL(target); } catch { return Response.json({ error: 'URL tidak valid' }, { status: 400, headers: cors }); }
    if (!['http:', 'https:'].includes(page.protocol)) return Response.json({ error: 'Hanya http/https' }, { status: 400, headers: cors });

    const res = await fetch(page.href, { headers: { 'user-agent': 'Mozilla/5.0' } });
    const type = res.headers.get('content-type') || '';
    if (!type.includes('text/html')) {
      return Response.json({ items: [page.href] }, { headers: cors });
    }
    const html = (await res.text()).replaceAll('\\/', '/');
    const found = new Set();
    for (const m of html.matchAll(/\/fetch_r2\.php\?[^"' ]+/g)) found.add(new URL(m[0], page.href).href);
    for (const m of html.matchAll(/(?:src|href)=["']([^"']+\.(?:mp4|webm|mov|mp3|m4a|jpg|jpeg|png|gif|webp)(?:\?[^"']*)?)["']/gi)) {
      try { found.add(new URL(m[1], page.href).href); } catch {}
    }
    for (const m of html.matchAll(/href=["'](\/d\/[^"']+)["']/gi)) { try { found.add(new URL(m[1], page.href).href); } catch {} }
    return Response.json({ items: [...found] }, { headers: cors });
  }
};
