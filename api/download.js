module.exports = async (req, res) => {
  const url = req.query.url || req.body?.url;
  if (!url) {
    res.status(400).json({ error: 'Missing url parameter' });
    return;
  }

  /* CORS headers */
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }

  try {
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Referer': new URL(url).origin + '/',
      },
      redirect: 'follow',
    });

    if (!resp.ok) {
      res.status(resp.status).json({ error: `Upstream HTTP ${resp.status}` });
      return;
    }

    /* Forward content type and length */
    const ct = resp.headers.get('content-type');
    if (ct) res.setHeader('Content-Type', ct);

    const cl = resp.headers.get('content-length');
    if (cl) res.setHeader('Content-Length', cl);

    /* Only force download if ?dl=1 is set, otherwise stream inline (for video preview) */
    if (req.query.dl === '1') {
      const fname = decodeURIComponent(url.split('/').pop().split('?')[0]) || 'download';
      res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
    }

    /* Stream the response */
    const reader = resp.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
