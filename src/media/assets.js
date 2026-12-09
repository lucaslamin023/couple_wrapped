import fs from 'node:fs';
import path from 'node:path';

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.ogg', '.wav', '.aac', '.opus']);

function formatCaption(rawBase, fallbackIndex) {
  let clean = rawBase
    .replace(/(?:\.(?:jpe?g|png|webp|gif|avif))+$/i, '')
    .replace(/^\d{4}-\d{2}[_-]?/, '')
    .replace(/^(?:capa|cover|avatar-?[12])[_-]?/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  if (
    !clean ||
    !/[a-zA-ZÀ-ÿ]{2,}/.test(clean) ||
    /^(?:img|vid|dsc|pxl|dcim|mvimg|screenshot|whatsapp\s*image|photo|foto|image|pic|snap|received|fb\s*img|wp)\b/i.test(clean)
  ) {
    return `Memória #${fallbackIndex}`;
  }

  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function parseTrackName(filename, index) {
  const ext = path.extname(filename);
  const base = path.basename(filename, ext)
    .replace(/^\d+[\s._-]+/, '')
    .trim();

  const parts = base.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim(),
      title: parts.slice(1).join(' - ').trim()
    };
  }

  return {
    artist: `Faixa ${index + 1}`,
    title: base || `Música ${index + 1}`
  };
}

/**
 * Scans input/images and input/audio and prepares clean asset mappings for dist/.
 */
export function scanMediaAssets(rootDir, config = {}) {
  const imagesDir = path.join(rootDir, 'input', 'images');
  const audioDir = path.join(rootDir, 'input', 'audio');

  const imageFiles = fs.existsSync(imagesDir)
    ? fs
        .readdirSync(imagesDir)
        .filter((f) => IMAGE_EXTS.has(path.extname(f).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    : [];

  let cover = null;
  const avatars = [null, null];
  const byMonth = {};
  const gallery = [];
  const copyJobs = [];

  imageFiles.forEach((file, idx) => {
    const ext = path.extname(file).toLowerCase();
    const base = path.basename(file, path.extname(file));
    const low = base.toLowerCase();
    const outName = `img-${String(idx + 1).padStart(3, '0')}${ext}`;
    const srcRel = `assets/images/${outName}`;

    copyJobs.push({
      from: path.join(imagesDir, file),
      toRel: srcRel
    });

    const isAvatar1 = /^avatar[-_]?1\b/i.test(low);
    const isAvatar2 = /^avatar[-_]?2\b/i.test(low);
    const isCover = /^(?:capa|cover)\b/i.test(low);
    const monthMatch = /^(\d{4}-\d{2})\b/.exec(low);

    if (isAvatar1) {
      avatars[0] = srcRel;
      return;
    }
    if (isAvatar2) {
      avatars[1] = srcRel;
      return;
    }
    if (isCover && !cover) {
      cover = srcRel;
    }

    const item = {
      src: srcRel,
      originalName: file,
      caption: formatCaption(base, gallery.length + 1),
      monthKey: monthMatch ? monthMatch[1] : null
    };

    if (monthMatch && !byMonth[monthMatch[1]]) {
      byMonth[monthMatch[1]] = item;
    }

    gallery.push(item);
  });

  if (!cover && gallery.length > 0) {
    cover = gallery[0].src;
  }
  if (!avatars[0] && gallery.length > 0) {
    avatars[0] = gallery[0].src;
  }
  if (!avatars[1] && gallery.length > 1) {
    avatars[1] = gallery[1].src;
  } else if (!avatars[1] && gallery.length > 0) {
    avatars[1] = gallery[0].src;
  }

  let audioFiles = fs.existsSync(audioDir)
    ? fs
        .readdirSync(audioDir)
        .filter((f) => AUDIO_EXTS.has(path.extname(f).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    : [];

  if (Array.isArray(config?.tracksOrder) && config.tracksOrder.length > 0 && audioFiles.length > 0) {
    const remaining = [...audioFiles];
    const ordered = [];
    for (const pattern of config.tracksOrder) {
      const needle = String(pattern || '').trim().toLowerCase();
      if (!needle) continue;
      const idx = remaining.findIndex((f) => f.toLowerCase() === needle) !== -1
        ? remaining.findIndex((f) => f.toLowerCase() === needle)
        : remaining.findIndex((f) => f.toLowerCase().includes(needle));
      if (idx !== -1) {
        ordered.push(remaining.splice(idx, 1)[0]);
      }
    }
    audioFiles = [...ordered, ...remaining];
  }

  const tracks = audioFiles.map((file, idx) => {
    const ext = path.extname(file).toLowerCase();
    const outName = `track-${String(idx + 1).padStart(2, '0')}${ext}`;
    const srcRel = `assets/audio/${outName}`;
    const meta = parseTrackName(file, idx);

    copyJobs.push({
      from: path.join(audioDir, file),
      toRel: srcRel
    });

    return {
      src: srcRel,
      originalName: file,
      title: meta.title,
      artist: meta.artist
    };
  });

  return {
    cover,
    avatars,
    byMonth,
    gallery,
    tracks,
    copyJobs
  };
}
