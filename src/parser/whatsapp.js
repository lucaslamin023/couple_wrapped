/**
 * Universal 2-person WhatsApp .txt parser.
 * Supports Android (PT-BR / EN, 24h / 12h) and iOS ([DD/MM/YYYY, HH:MM:SS]),
 * both "with media" (filename + extension) and "without media" (<Mídia oculta>).
 */

const DIR_MARKS_RE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const ANDROID_HEADER_RE = /^(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?)\s*-\s*(.+)$/i;
const IOS_HEADER_RE = /^\[(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?)\]\s*(.+)$/i;

const ATTACH_ANDROID_RE = /^(.+?\.([a-zA-Z0-9]{2,5}))\s*\((?:arquivo anexado|file attached)\)$/i;
const ATTACH_IOS_RE = /^<(?:anexado|attached):\s*(.+?\.([a-zA-Z0-9]{2,5}))>$/i;
const OMITTED_RE = /^(?:<(?:Mídia oculta|Media omitted)>|(?:imagem ocultada|vídeo omitido|video omitido|áudio ocultado|audio ocultado|figurinha omitida|GIF omitido|documento omitido|cartão de contato omitido|image omitted|video omitted|audio omitted|sticker omitted|GIF omitted|document omitted|Contact card omitted))$/i;

const EDITED_MARKER_RE = /\s*<(?:Mensagem editada|This message was edited)>\s*/gi;

const DELETED_OR_CALL_RE = /^(?:Mensagem apagada|Você apagou esta mensagem|This message was deleted|You deleted this message|Ligação de voz perdida|Ligação de vídeo perdida|Chamada de voz perdida|Chamada de vídeo perdida|Missed voice call|Missed video call|null)$/i;

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'heic', 'heif', 'bmp', 'gif', 'avif']);
const VIDEO_EXTS = new Set(['mp4', 'mov', 'mkv', 'avi', '3gp', 'webm', 'm4v']);
const AUDIO_EXTS = new Set(['opus', 'ogg', 'm4a', 'mp3', 'aac', 'wav', 'amr', 'wma']);
const STICKER_EXTS = new Set(['webp', 'was']);

function stripDir(str) {
  return String(str || '').replace(DIR_MARKS_RE, '');
}

function classifyMedia(filename, ext) {
  const e = (ext || '').toLowerCase();
  const upper = (filename || '').toUpperCase();
  if (STICKER_EXTS.has(e) || upper.startsWith('STK-')) return 'sticker';
  if (IMAGE_EXTS.has(e) || upper.startsWith('IMG-')) return 'image';
  if (VIDEO_EXTS.has(e) || upper.startsWith('VID-')) return 'video';
  if (AUDIO_EXTS.has(e) || upper.startsWith('PTT-') || upper.startsWith('AUD-')) return 'audio';
  return 'document';
}

function inferDateOrder(rawLines) {
  let sawFirstOver12 = false;
  let sawSecondOver12 = false;
  let sawAmPm = false;

  for (let i = 0; i < rawLines.length; i++) {
    const clean = stripDir(rawLines[i]).trim();
    const m = ANDROID_HEADER_RE.exec(clean) || IOS_HEADER_RE.exec(clean);
    if (!m) continue;
    if (/[ap]\.?m\.?/i.test(m[2])) sawAmPm = true;
    const parts = m[1].split('/');
    const a = parseInt(parts[0], 10);
    const b = parseInt(parts[1], 10);
    if (a > 12) sawFirstOver12 = true;
    if (b > 12) sawSecondOver12 = true;
    if (sawFirstOver12 && !sawSecondOver12) return 'DMY';
    if (sawSecondOver12 && !sawFirstOver12) return 'MDY';
  }

  if (sawSecondOver12) return 'MDY';
  if (sawFirstOver12) return 'DMY';
  return sawAmPm ? 'MDY' : 'DMY';
}

function parseTimestamp(dateStr, timeStr, order) {
  const [p1, p2, p3] = dateStr.split('/').map((n) => parseInt(n, 10));
  const day = order === 'DMY' ? p1 : p2;
  const month = order === 'DMY' ? p2 : p1;
  const year = p3 < 100 ? 2000 + p3 : p3;

  const tm = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i);
  if (!tm) return null;

  let hour = parseInt(tm[1], 10);
  const minute = parseInt(tm[2], 10);
  const second = tm[3] ? parseInt(tm[3], 10) : 0;
  const ampm = tm[4] ? tm[4].toLowerCase().replace(/\./g, '') : '';

  if (ampm === 'pm' && hour < 12) hour += 12;
  if (ampm === 'am' && hour === 12) hour = 0;

  const d = new Date(year, month - 1, day, hour, minute, second, 0);
  if (Number.isNaN(d.getTime())) return null;

  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = `${year}-${pad(month)}-${pad(day)}`;
  const monthKey = `${year}-${pad(month)}`;

  return {
    date: d,
    timestamp: d.getTime(),
    year,
    month,
    day,
    hour,
    minute,
    weekday: d.getDay(),
    dateKey,
    monthKey,
    timeLabel: `${pad(hour)}:${pad(minute)}`
  };
}

function parseBodyAndMedia(rawBody) {
  const lines = rawBody.split('\n');
  const firstClean = stripDir(lines[0]).trim();

  let media = null;
  let textLines = lines;

  const androidMatch = ATTACH_ANDROID_RE.exec(firstClean);
  const iosMatch = !androidMatch ? ATTACH_IOS_RE.exec(firstClean) : null;

  if (androidMatch || iosMatch) {
    const m = androidMatch || iosMatch;
    const filename = m[1].trim();
    const ext = m[2].toLowerCase();
    media = {
      kind: classifyMedia(filename, ext),
      ext,
      filename,
      detailed: true
    };
    textLines = lines.slice(1);
  } else if (OMITTED_RE.test(firstClean)) {
    let kind = 'omitted';
    const low = firstClean.toLowerCase();
    if (low.includes('imagem') || low.includes('image')) kind = 'image';
    else if (low.includes('vídeo') || low.includes('video')) kind = 'video';
    else if (low.includes('áudio') || low.includes('audio')) kind = 'audio';
    else if (low.includes('figurinha') || low.includes('sticker')) kind = 'sticker';
    else if (low.includes('documento') || low.includes('document')) kind = 'document';

    media = {
      kind,
      ext: null,
      filename: null,
      detailed: kind !== 'omitted'
    };
    textLines = lines.slice(1);
  }

  const text = stripDir(textLines.join('\n'))
    .replace(EDITED_MARKER_RE, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const isDeletedOrCall = !media && DELETED_OR_CALL_RE.test(text);

  return {
    text: isDeletedOrCall ? '' : text,
    media,
    isDeletedOrCall
  };
}

/**
 * Parses raw WhatsApp exported .txt text into structured messages & participant list.
 */
export function parseWhatsAppChat(rawText, options = {}) {
  const normalized = rawText.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const rawLines = normalized.split('\n');
  const dateOrder = inferDateOrder(rawLines);

  const records = [];
  let current = null;

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const cleanLine = stripDir(line);
    const match = ANDROID_HEADER_RE.exec(cleanLine) || IOS_HEADER_RE.exec(cleanLine);

    if (match) {
      if (current) records.push(current);

      const ts = parseTimestamp(match[1], match[2], dateOrder);
      const rest = match[3];
      const colonIdx = rest.indexOf(': ');

      if (!ts) {
        current = null;
        continue;
      }

      if (colonIdx === -1) {
        current = {
          ...ts,
          isSystem: true,
          author: null,
          rawBody: rest
        };
      } else {
        const author = stripDir(rest.slice(0, colonIdx)).trim();
        const body = rest.slice(colonIdx + 2);
        current = {
          ...ts,
          isSystem: false,
          author,
          rawBody: body
        };
      }
    } else if (current) {
      current.rawBody += '\n' + line;
    }
  }
  if (current) records.push(current);

  const startBound = options.dateRange?.start || null;
  const endBound = options.dateRange?.end || null;

  const authorCounts = new Map();
  const parsed = [];

  for (const rec of records) {
    if (rec.isSystem || !rec.author) continue;
    if (startBound && rec.dateKey < startBound) continue;
    if (endBound && rec.dateKey > endBound) continue;

    const { text, media, isDeletedOrCall } = parseBodyAndMedia(rec.rawBody);
    if (isDeletedOrCall && !media) continue;

    authorCounts.set(rec.author, (authorCounts.get(rec.author) || 0) + 1);
    parsed.push({
      timestamp: rec.timestamp,
      dateKey: rec.dateKey,
      monthKey: rec.monthKey,
      year: rec.year,
      month: rec.month,
      day: rec.day,
      hour: rec.hour,
      minute: rec.minute,
      weekday: rec.weekday,
      timeLabel: rec.timeLabel,
      author: rec.author,
      text,
      media
    });
  }

  const sortedAuthors = Array.from(authorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  if (sortedAuthors.length < 2) {
    throw new Error(
      `Foram encontrados apenas ${sortedAuthors.length} participante(s) no arquivo .txt. Esta versão requer uma conversa entre 2 pessoas.`
    );
  }

  const topTwo = sortedAuthors.slice(0, 2);
  const topTwoSet = new Set(topTwo);
  const messages = parsed.filter((m) => topTwoSet.has(m.author));

  return {
    dateOrder,
    rawAuthors: topTwo,
    totalRawLines: rawLines.length,
    messages
  };
}
