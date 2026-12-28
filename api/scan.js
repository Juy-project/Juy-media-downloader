const cheerio = require('cheerio');

/* ── Media extension patterns ── */
const VIDEO_EXT = /\.(mp4|webm|mov|mkv|avi|flv|wmv|m4v|3gp|ts)(\?|#|$)/i;
const STREAM_EXT = /\.(m3u8|mpd)(\?|#|$)/i;
const IMAGE_EXT = /\.(jpg|jpeg|png|gif|webp|avif|svg|bmp|tiff|ico|heic)(\?|#|$)/i;
const AUDIO_EXT = /\.(mp3|m4a|wav|ogg|flac|aac|wma|opus)(\?|#|$)/i;

function isMedia(u) { return VIDEO_EXT.test(u)||IMAGE_EXT.test(u)||AUDIO_EXT.test(u)||STREAM_EXT.test(u); }
function kindFromUrl(u) {
  if (IMAGE_EXT.test(u)) return 'gambar';
  if (AUDIO_EXT.test(u)) return 'audio';
  if (STREAM_EXT.test(u)) return 'stream';
  return 'video';
}

/* ── Resolve relative URL ── */
function resolveUrl(u, base) {
  if (!u || /^(data:|javascript:|about:|blob:|#)/i.test(u)) return null;
  try { return new URL(u, base).href; } catch { return null; }
}

/* ── Extract page metadata ── */
function extractMeta($, baseUrl) {
  const meta = { title:'', description:'', thumbnail:'', siteName:'', favicon:'', url: baseUrl };

  meta.title = (
    $('meta[property="og:title"]').attr('content') ||
    $('meta[name="twitter:title"]').attr('content') ||
    $('title').text() || ''
  ).trim().substring(0, 200);

  meta.description = (
    $('meta[property="og:description"]').attr('content') ||
    $('meta[name="twitter:description"]').attr('content') ||
    $('meta[name="description"]').attr('content') || ''
  ).trim().substring(0, 500);

  let thumb = $('meta[property="og:image"]').attr('content') ||
    $('meta[property="og:image:url"]').attr('content') ||
    $('meta[name="twitter:image"]').attr('content') ||
    $('meta[name="twitter:image:src"]').attr('content') || '';
  if (thumb) meta.thumbnail = resolveUrl(thumb, baseUrl) || '';

  meta.siteName = ($('meta[property="og:site_name"]').attr('content') || '').trim();

  const iconHref = $('link[rel="icon"]').attr('href') ||
    $('link[rel="shortcut icon"]').attr('href') ||
    $('link[rel="apple-touch-icon"]').attr('href') || '';
  meta.favicon = iconHref ? (resolveUrl(iconHref, baseUrl) || '') : resolveUrl('/favicon.ico', baseUrl) || '';

  return meta;
}

/* ── Deep extract media from HTML ── */
function extractMedia($, html, baseUrl) {
  const found = new Set();
  const log = [];

  function add(u) {
    const resolved = resolveUrl(u, baseUrl);
    if (resolved) found.add(resolved);
  }

  /* 1) Standard media elements */
  $('img[src],video[src],audio[src],source[src],embed[src],object[data]').each((_, e) => {
    add($(e).attr('src') || $(e).attr('data'));
  });
  log.push(`[1] Elemen media standar: ${found.size} URL`);
  let prev = found.size;

  /* 2) srcset */
  $('[srcset]').each((_, e) => {
    ($(e).attr('srcset') || '').split(',').forEach(s => {
      const p = s.trim().split(/\s+/)[0];
      if (p) add(p);
    });
  });
  log.push(`[2] Srcset: ${found.size - prev} URL baru`); prev = found.size;

  /* 3) Video poster */
  $('video[poster]').each((_, e) => add($(e).attr('poster')));

  /* 4) Data attributes */
  const dataAttrs = ['data-src','data-lazy-src','data-original','data-full-url','data-image',
    'data-video-src','data-poster','data-thumb','data-thumbnail','data-bg','data-background',
    'data-srcset','data-lazy','data-url','data-file','data-media','data-hd-src','data-sd-src',
    'data-high-src','data-low-src','data-mobile-src','data-desktop-src','data-fallback-src',
    'data-zoom-image','data-large-file-url','data-medium-file-url','data-orig-file',
    'data-animated-url','data-video-url','data-stream-url','data-content-url',
    'data-preview','data-preview-url','data-cover','data-cover-url',
    'data-download-url','data-file-url','data-direct-url'];
  $('*').each((_, el) => {
    const elem = $(el);
    for (const attr of dataAttrs) {
      const v = elem.attr(attr);
      if (v && /^https?:|^\//i.test(v)) add(v);
    }
    // Any data-* that looks like media URL
    const node = el;
    if (node.attribs) {
      for (const [attr, v] of Object.entries(node.attribs)) {
        if (attr.startsWith('data-') && v &&
            /^https?:\/\/.+\.(mp4|webm|mov|jpg|jpeg|png|gif|webp|avif|mp3|m4a|m3u8|mpd)/i.test(v)) {
          add(v);
        }
      }
    }
  });
  log.push(`[4] Data attributes: ${found.size - prev} URL baru`); prev = found.size;

  /* 5-6) CSS backgrounds */
  $('[style]').each((_, e) => {
    const style = $(e).attr('style') || '';
    const m = style.match(/url\(['"]?(.*?)['"]?\)/g);
    if (m) m.forEach(match => {
      const u = match.replace(/url\(['"]?|['"]?\)/g, '');
      if (u && !/^data:/i.test(u)) add(u);
    });
  });
  $('style').each((_, s) => {
    const m = $(s).text().match(/url\(['"]?(https?:\/\/[^'")\s]+)['"]?\)/gi);
    if (m) m.forEach(match => {
      add(match.replace(/url\(['"]?|['"]?\)/g, ''));
    });
  });
  log.push(`[5-6] CSS backgrounds: ${found.size - prev} URL baru`); prev = found.size;

  /* 7) Meta tags */
  const metaSelectors = [
    'meta[property="og:image"]','meta[property="og:image:url"]','meta[property="og:image:secure_url"]',
    'meta[property="og:video"]','meta[property="og:video:url"]','meta[property="og:video:secure_url"]',
    'meta[property="og:audio"]','meta[property="og:audio:url"]','meta[property="og:audio:secure_url"]',
    'meta[name="twitter:image"]','meta[name="twitter:image:src"]','meta[name="twitter:player:stream"]',
    'meta[name="twitter:player"]',
    'meta[itemprop="image"]','meta[itemprop="contentUrl"]','meta[itemprop="thumbnailUrl"]',
    'link[rel="image_src"]','link[rel="video_src"]',
    'link[rel="preload"][as="image"]','link[rel="preload"][as="video"]','link[rel="preload"][as="audio"]',
  ];
  $(metaSelectors.join(',')).each((_, e) => {
    add($(e).attr('content') || $(e).attr('href'));
  });
  log.push(`[7] Meta/link tags: ${found.size - prev} URL baru`); prev = found.size;

  /* 8) JSON-LD */
  $('script[type="application/ld+json"]').each((_, s) => {
    try {
      const data = JSON.parse($(s).text());
      extractJsonLd(data, found, baseUrl);
    } catch {}
  });
  log.push(`[8] JSON-LD: ${found.size - prev} URL baru`); prev = found.size;

  /* 9) Links to media files */
  $('a[href]').each((_, a) => {
    const href = $(a).attr('href');
    if (href && isMedia(href)) add(href);
    // Also check for download links
    if (href && ($(a).attr('download') !== undefined || /download|unduh/i.test($(a).text()))) {
      add(href);
    }
  });
  log.push(`[9] Links: ${found.size - prev} URL baru`); prev = found.size;

  /* 10) iframes */
  $('iframe[src]').each((_, f) => {
    const src = $(f).attr('src');
    if (!src) return;
    add(src);
    const yt = src.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/);
    if (yt) {
      add(`https://img.youtube.com/vi/${yt[1]}/maxresdefault.jpg`);
      add(`https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg`);
    }
  });
  log.push(`[10] iframes: ${found.size - prev} URL baru`); prev = found.size;

  /* 11) Deep script scan */
  const allScriptText = [];
  $('script:not([type="application/ld+json"])').each((_, s) => {
    const text = $(s).text();
    if (text.length > 10) allScriptText.push(text);
  });
  const bigScript = allScriptText.join('\n');

  /* 11a) Direct URLs in scripts */
  const urlPatterns = [
    /https?:\/\/[^\s"'`<>\])}]+?\.(mp4|webm|mov|mkv|avi|flv|m4v|3gp|ts|m3u8|mpd|jpg|jpeg|png|gif|webp|avif|svg|bmp|mp3|m4a|wav|ogg|flac|aac|opus)(?:\?[^\s"'`<>\])}]*)?/gi,
    /https?:\/\/[^\s"'`<>]+?(?:video|media|stream|cdn|asset|upload|content|image|img|pic|photo|thumb)[^\s"'`<>]*?\.(mp4|webm|jpg|jpeg|png|gif|webp|m3u8|mpd)(?:\?[^\s"'`<>]*)?/gi,
  ];
  for (const rx of urlPatterns) {
    let m; rx.lastIndex = 0;
    while ((m = rx.exec(bigScript)) !== null) {
      add(m[0].replace(/\\u002F/gi, '/').replace(/\\\//g, '/'));
    }
  }

  /* 11b) Escaped URLs */
  const escapedRx = /(?:https?:\\\/\\\/|https?:%2F%2F)[^\s"'`<>\\]+/gi;
  let em;
  while ((em = escapedRx.exec(bigScript)) !== null) {
    const u = em[0].replace(/\\\//g, '/').replace(/%2F/gi, '/').replace(/%3A/gi, ':');
    if (isMedia(u)) add(u);
  }

  /* 11c) Player configs */
  const playerPatterns = [
    /(?:file|sources?|url|src|stream|video_url|video|mp4|hls|dash)\s*[:=]\s*['"](https?:\/\/[^'"]+)['"]/gi,
    /(?:src|source|poster|image|thumbnail|thumb|cover|preview)\s*[:=]\s*['"](https?:\/\/[^'"]+\.(?:mp4|webm|m3u8|mpd|jpg|jpeg|png|gif|webp)(?:\?[^'"]*)?)['"]/gi,
    /"(?:video_url|videoUrl|video_src|videoSrc|streamUrl|stream_url|hlsUrl|dashUrl|downloadUrl|download_url|mediaUrl|media_url|fileUrl|file_url|playUrl|play_url|sourceUrl|source_url|mp4Url|hlsSrc|dashSrc|contentUrl|content_url|previewUrl|preview_url|posterUrl|poster_url|imageUrl|image_url|thumbnailUrl|thumbnail_url|coverUrl|cover_url|photoUrl|photo_url|picUrl|pic_url|imgUrl|img_url|hdUrl|hd_url|sdUrl|sd_url)"\s*:\s*"(https?:\/\/[^"]+)"/gi,
  ];
  for (const rx of playerPatterns) {
    let m; rx.lastIndex = 0;
    while ((m = rx.exec(bigScript)) !== null) {
      add(m[1].replace(/\\\//g, '/'));
    }
  }

  /* 11d) JSON blocks with media */
  const jsonBlocks = bigScript.match(/\{[^{}]*(?:"(?:mp4|video|source|file|stream|url|src|hls|dash|m3u8|image|thumbnail|poster)"[^{}]*){1,}\}/gi);
  if (jsonBlocks) {
    for (const block of jsonBlocks) {
      const urls = block.match(/https?:\/\/[^\s"'\\]+/g);
      if (urls) urls.forEach(u => { if (isMedia(u.replace(/\\\//g, '/'))) add(u.replace(/\\\//g, '/')); });
    }
  }
  log.push(`[11] Deep script scan: ${found.size - prev} URL baru`); prev = found.size;

  /* 12) HTML comments */
  const comments = html.match(/<!--[\s\S]*?-->/g);
  if (comments) for (const c of comments) {
    const urls = c.match(/https?:\/\/[^\s"'<>]+?\.(mp4|webm|jpg|jpeg|png|gif|webp|m3u8)/gi);
    if (urls) urls.forEach(u => add(u));
  }

  /* 13) noscript */
  $('noscript').each((_, ns) => {
    const inner = cheerio.load($(ns).text());
    inner('img[src],video[src],source[src]').each((_, e) => add(inner(e).attr('src')));
  });

  /* 14) picture source */
  $('picture source[srcset]').each((_, s) => {
    ($(s).attr('srcset') || '').split(',').forEach(part => {
      const p = part.trim().split(/\s+/)[0];
      if (p) add(p);
    });
  });
  log.push(`[12-14] Comments, noscript, picture: ${found.size - prev} URL baru`);
  log.push(`Total URL mentah: ${found.size}`);

  return { urls: [...found].filter(u => /^https?:/i.test(u)), log };
}

function extractJsonLd(obj, set, base) {
  if (!obj) return;
  if (Array.isArray(obj)) { obj.forEach(o => extractJsonLd(o, set, base)); return; }
  if (typeof obj !== 'object') return;
  ['image','thumbnailUrl','contentUrl','embedUrl','url','video','audio',
   'logo','photo','poster','sharedContent','associatedMedia'].forEach(k => {
    if (obj[k]) {
      const vals = Array.isArray(obj[k]) ? obj[k] : [obj[k]];
      vals.forEach(v => {
        const s = typeof v === 'string' ? v : v?.url || v?.contentUrl;
        if (s) { const r = resolveUrl(s, base); if (r) set.add(r); }
      });
    }
  });
  Object.values(obj).forEach(v => { if (typeof v === 'object') extractJsonLd(v, set, base); });
}

/* ── Filter junk ── */
function filterJunk(urls) {
  return urls.filter(u => {
    if (/pixel|track|beacon|analytics|1x1|spacer|blank\.|transparent\.|\.gif$/i.test(u) &&
        !/giphy|tenor|imgur/i.test(u)) return false;
    if (/favicon|apple-touch-icon|site\.webmanifest|robots\.txt|sitemap/i.test(u)) return false;
    const fn = u.split('/').pop().split('?')[0];
    if (fn.length < 4 && IMAGE_EXT.test(u)) return false;
    return true;
  });
}

/* ── Dedupe ── */
function dedupeMedia(urls) {
  const seen = new Map();
  urls.forEach(u => {
    const clean = u.replace(/[?#].*$/, '').toLowerCase();
    if (!seen.has(clean) || u.length < seen.get(clean).length) seen.set(clean, u);
  });
  return [...seen.values()];
}

/* ── Fetch with redirects & custom headers ── */
async function fetchPage(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5,id;q=0.3',
        'Referer': url,
      },
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!res.ok) return { error: `HTTP ${res.status}`, html: null, finalUrl: url };

    const html = await res.text();
    return { error: null, html, finalUrl: res.url || url };
  } catch (e) {
    return { error: e.message, html: null, finalUrl: url };
  } finally {
    clearTimeout(timeout);
  }
}

/* ══════════════════════════════
   API HANDLER
   ══════════════════════════════ */
module.exports = async function handler(req, res) {
  /* CORS headers */
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    let url;
    if (req.method === 'POST') {
      url = req.body?.url;
    } else {
      url = req.query?.url;
    }

    if (!url) {
      return res.status(400).json({ error: 'Parameter "url" diperlukan' });
    }

    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

    /* Fetch the page */
    const { error, html, finalUrl } = await fetchPage(url);

    if (error || !html) {
      return res.status(502).json({
        error: `Gagal mengambil halaman: ${error || 'empty response'}`,
        url,
      });
    }

    /* Parse with cheerio */
    const $ = cheerio.load(html);

    /* Extract metadata */
    const meta = extractMeta($, finalUrl);

    /* Extract media */
    const { urls: rawUrls, log } = extractMedia($, html, finalUrl);

    /* Filter & dedupe */
    const mediaUrls = filterJunk(dedupeMedia(rawUrls));

    /* Build result */
    const media = mediaUrls.map(u => ({
      url: u,
      kind: kindFromUrl(u),
    }));

    /* Also scan iframes (up to 3) */
    const iframeSrcs = [];
    $('iframe[src]').each((_, f) => {
      const src = $(f).attr('src');
      if (src && !/^(about:|javascript:|data:)/i.test(src)) {
        const resolved = resolveUrl(src, finalUrl);
        if (resolved) iframeSrcs.push(resolved);
      }
    });

    for (const iSrc of iframeSrcs.slice(0, 3)) {
      try {
        const { html: iHtml } = await fetchPage(iSrc);
        if (iHtml) {
          const i$ = cheerio.load(iHtml);
          const { urls: iUrls } = extractMedia(i$, iHtml, iSrc);
          const existing = new Set(media.map(m => m.url));
          const newUrls = filterJunk(dedupeMedia(iUrls)).filter(u => !existing.has(u));
          newUrls.forEach(u => media.push({ url: u, kind: kindFromUrl(u) }));
          log.push(`iframe ${new URL(iSrc).hostname}: ${newUrls.length} URL baru`);
        }
      } catch {}
    }

    return res.status(200).json({
      success: true,
      url: finalUrl,
      meta,
      media,
      total: media.length,
      log,
    });

  } catch (e) {
    return res.status(500).json({ error: 'Server error: ' + e.message });
  }
};
