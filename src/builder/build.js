import fs from 'node:fs';
import path from 'node:path';

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function emptyDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  fs.mkdirSync(dir, { recursive: true });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Resolves the W26 Design System asset paths (local src/vendor/w26 first, sibling repo as fallback).
 */
function resolveW26Files(rootDir) {
  const vendorDir = path.join(rootDir, 'src', 'vendor', 'w26');
  const vendorFiles = {
    tokens: path.join(vendorDir, 'tokens.css'),
    css: path.join(vendorDir, 'bundle.css'),
    js: path.join(vendorDir, 'bundle.js')
  };
  if (fs.existsSync(vendorFiles.tokens) && fs.existsSync(vendorFiles.css) && fs.existsSync(vendorFiles.js)) {
    return vendorFiles;
  }

  const candidates = [
    path.resolve(rootDir, '..', 'spotify-wrapped-design-language', 'project'),
    path.resolve(rootDir, 'spotify-wrapped-design-language', 'project')
  ];
  for (const c of candidates) {
    const f = {
      tokens: path.join(c, 'tokens.css'),
      css: path.join(c, 'components', 'bundle.css'),
      js: path.join(c, 'components', 'bundle.js')
    };
    if (fs.existsSync(f.tokens) && fs.existsSync(f.css) && fs.existsSync(f.js)) {
      return f;
    }
  }
  throw new Error(
    'Não foi possível localizar os arquivos do Design System W26 (tokens.css, bundle.css, bundle.js) em src/vendor/w26/.'
  );
}

/**
 * Merges fresh mediaAssets into an existing/edited data object without clobbering manual card/month/track overrides
 * if they already have custom values, while refreshing gallery/tracks/avatars when missing.
 */
export function syncMediaIntoData(data, mediaAssets) {
  const next = structuredClone(data);

  let mergedTracks = mediaAssets.tracks;
  if (Array.isArray(data.mediaAssets?.tracks) && data.mediaAssets.tracks.length > 0) {
    const byName = new Map();
    const bySrc = new Map();
    for (const tr of mediaAssets.tracks) {
      if (tr.originalName) byName.set(tr.originalName.toLowerCase(), tr);
      if (tr.src) bySrc.set(tr.src, tr);
    }

    const used = new Set();
    const ordered = [];

    for (const saved of data.mediaAssets.tracks) {
      const nameKey = saved.originalName ? String(saved.originalName).toLowerCase() : '';
      let match = (nameKey && byName.get(nameKey)) || (saved.src && bySrc.get(saved.src)) || null;
      if (match && !used.has(match)) {
        used.add(match);
        ordered.push({
          src: match.src,
          originalName: match.originalName,
          title: saved.title || match.title,
          artist: saved.artist || match.artist
        });
      }
    }

    for (const tr of mediaAssets.tracks) {
      if (!used.has(tr)) ordered.push(tr);
    }

    mergedTracks = ordered;
  }

  next.mediaAssets = {
    cover: mediaAssets.cover,
    avatars: mediaAssets.avatars,
    gallery: mediaAssets.gallery,
    tracks: mergedTracks
  };

  if (Array.isArray(next.participants)) {
    next.participants.forEach((p, idx) => {
      p.avatar = mediaAssets.avatars[idx] || null;
    });
  }

  if (Array.isArray(next.months)) {
    next.months.forEach((m, idx) => {
      const matched = mediaAssets.byMonth[m.key]?.src;
      const fallback = mediaAssets.gallery.length ? mediaAssets.gallery[idx % mediaAssets.gallery.length].src : null;
      m.photo = matched || fallback || null;
    });
  }

  if (Array.isArray(next.cards)) {
    next.cards.forEach((c, idx) => {
      if (idx === 0) {
        c.photo = mediaAssets.cover || mediaAssets.gallery[0]?.src || null;
        return;
      }

      let pIdx = typeof c.participantIdx === 'number' ? c.participantIdx : -1;
      if (pIdx < 0 && Array.isArray(next.participants) && c.name) {
        pIdx = next.participants.findIndex((p) => p.name === c.name || p.rawName === c.name);
      }

      if (pIdx === 0 || pIdx === 1) {
        c.photo =
          mediaAssets.avatars[pIdx] ||
          mediaAssets.gallery[idx % Math.max(1, mediaAssets.gallery.length)]?.src ||
          null;
      } else {
        c.photo = mediaAssets.gallery[idx % Math.max(1, mediaAssets.gallery.length)]?.src || null;
      }
    });
  }

  return next;
}

/**
 * Generates the static deployable site inside dist/.
 */
export function buildSite(rootDir, data, mediaAssets) {
  const distDir = path.join(rootDir, 'dist');
  const w26Files = resolveW26Files(rootDir);
  const w26Dest = path.join(distDir, 'assets', 'w26');

  emptyDir(distDir);
  ensureDir(w26Dest);
  ensureDir(path.join(distDir, 'assets', 'images'));
  ensureDir(path.join(distDir, 'assets', 'audio'));

  // 1. Copy W26 Design System files
  fs.copyFileSync(w26Files.tokens, path.join(w26Dest, 'tokens.css'));
  fs.copyFileSync(w26Files.css, path.join(w26Dest, 'bundle.css'));
  fs.copyFileSync(w26Files.js, path.join(w26Dest, 'bundle.js'));

  // 2. Copy user images and audio tracks
  for (const job of mediaAssets.copyJobs) {
    const dest = path.join(distDir, job.toRel);
    ensureDir(path.dirname(dest));
    fs.copyFileSync(job.from, dest);
  }

  // 3. Copy web frontend files
  const webSrc = path.join(rootDir, 'src', 'web');
  fs.copyFileSync(path.join(webSrc, 'app.css'), path.join(distDir, 'app.css'));
  fs.copyFileSync(path.join(webSrc, 'app.js'), path.join(distDir, 'app.js'));

  // 4. Write dist/data.js (keeps JSON safe even if opened via file:// or any static server)
  const finalData = syncMediaIntoData(data, mediaAssets);
  const dataJs = `window.WRAPPED_DATA = ${JSON.stringify(finalData, null, 2)};\n`;
  fs.writeFileSync(path.join(distDir, 'data.js'), dataJs, 'utf8');

  // 5. Write dist/index.html (Mobile-first meta + W26 stylesheets)
  const pageTitle = escapeHtml(`${finalData.meta?.title || 'Nosso Wrapped'} — ${finalData.meta?.subtitle || 'Wrapped'}`);
  const html = `<!doctype html>
<html lang="pt-BR" data-theme="lilac">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
  <meta name="theme-color" content="#1c1c1c">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <title>${pageTitle}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="assets/w26/tokens.css">
  <link rel="stylesheet" href="assets/w26/bundle.css">
  <link rel="stylesheet" href="app.css">
</head>
<body>
  <main class="cw-viewport" id="cw-viewport">
    <div class="cw-stage" id="cw-stage">
      <div class="w26-pager" id="cw-pager" aria-label="Wrapped"></div>
    </div>
    <aside class="cw-desktop-hint" aria-hidden="true">
      <span>Use ↑ ↓, scroll ou arraste para navegar</span>
    </aside>
  </main>

  <div class="cw-toast" id="cw-toast" role="status" aria-live="polite"></div>

  <script src="assets/w26/bundle.js"></script>
  <script src="data.js"></script>
  <script src="app.js"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');

  return {
    distDir,
    data: finalData
  };
}
