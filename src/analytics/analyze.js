import {
  STOPWORDS,
  NICKNAME_DICT,
  MO_SLANG_FOLLOWERS,
  TOPIC_CLUSTERS,
  WEEKDAYS_PT,
  MONTHS_SHORT_PT,
  MONTHS_FULL_PT,
  buildEquivalents
} from './dictionaries.js';

const URL_RE = /https?:\/\/[^\s]+/gi;
const LAUGH_TOKEN_RE = /^(?:k{2,}|(?:ha){2,}|(?:he){2,}|(?:hi){2,}|(?:hu){2,}|(?:rs){2,}|a+h+a+h+a*|k+a+k+a+k*)$/i;
const LAUGH_FIND_RE = /\b(k{3,}|(?:ha){2,}|(?:rs){2,})\b/gi;
const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const LONG_NUMBER_RE = /\b\d{8,}\b/g;

function normalizeAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function formatDatePt(dateKey) {
  if (!dateKey) return '';
  const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

function formatDateVerbosePt(dateKey) {
  if (!dateKey) return '';
  const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
  return `${d} de ${MONTHS_FULL_PT[m - 1]} de ${y}`;
}

function sanitizeText(text, sanitizeNumbers = true) {
  if (!text) return '';
  let out = text.replace(/\s+/g, ' ').trim();
  if (sanitizeNumbers) {
    out = out.replace(LONG_NUMBER_RE, '••••••');
  }
  return out;
}

function truncateText(text, maxLen = 110) {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1).trimEnd() + '…';
}

function isPureNoiseLine(text) {
  if (!text) return true;
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^\d{5,}$/.test(trimmed)) return true;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return true;
  return false;
}

function tokenizeWords(text) {
  if (!text) return [];
  const noUrls = text.replace(URL_RE, ' ');
  const cleaned = noUrls
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ');
  return cleaned.split(/\s+/).filter(Boolean);
}

function computeStreaks(sortedDateKeys) {
  if (!sortedDateKeys.length) return { days: 0, start: null, end: null };
  let bestLen = 1;
  let bestStart = sortedDateKeys[0];
  let bestEnd = sortedDateKeys[0];
  let curLen = 1;
  let curStart = sortedDateKeys[0];

  const toDayNum = (k) => {
    const [y, m, d] = k.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };

  for (let i = 1; i < sortedDateKeys.length; i++) {
    const prevNum = toDayNum(sortedDateKeys[i - 1]);
    const currNum = toDayNum(sortedDateKeys[i]);
    if (currNum - prevNum === 1) {
      curLen++;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
        bestEnd = sortedDateKeys[i];
      }
    } else {
      curLen = 1;
      curStart = sortedDateKeys[i];
    }
  }

  return { days: bestLen, start: bestStart, end: bestEnd };
}

function getPersona(peakHour, nightOwlPercent) {
  if (nightOwlPercent >= 15 || peakHour >= 23 || peakHour <= 3) {
    return {
      title: 'Corujas da Madrugada',
      subtitle: 'O melhor assunto sempre chega depois da meia-noite.'
    };
  }
  if (peakHour >= 19 && peakHour <= 22) {
    return {
      title: 'Plantão Noturno',
      subtitle: 'O resumo do dia acontece quando a noite cai.'
    };
  }
  if (peakHour >= 12 && peakHour <= 18) {
    return {
      title: 'Companhia da Tarde',
      subtitle: 'Conversa constante no meio da correria do dia.'
    };
  }
  return {
    title: 'Time do Café',
    subtitle: 'Vocês já começam o dia trocando ideia cedo.'
  };
}

/**
 * Computes full Wrapped analytics from parsed WhatsApp data + config + media assets.
 */
export function analyzeChat(parsed, config, mediaAssets) {
  const { rawAuthors, messages } = parsed;
  if (!messages.length) {
    throw new Error('Nenhuma mensagem válida encontrada após aplicar os filtros.');
  }

  const displayNameOf = (raw) => {
    if (config.participants && config.participants[raw]) {
      return String(config.participants[raw]).trim();
    }
    return raw.trim();
  };

  const pNames = rawAuthors.map(displayNameOf);
  const pIndexMap = new Map(rawAuthors.map((raw, i) => [raw, i]));

  const participantStats = rawAuthors.map((raw, idx) => ({
    rawName: raw,
    name: pNames[idx],
    messages: 0,
    percent: 0,
    words: 0,
    avgWords: 0,
    media: 0,
    longestBurst: 0,
    starterDays: 0,
    goodMorning: 0,
    goodNight: 0,
    laughs: 0,
    avatar: mediaAssets?.avatars?.[idx] || null
  }));

  const ignoreSet = new Set(
    [...STOPWORDS, ...(config.ignoreWords || []).map((w) => normalizeAccents(w))]
  );

  // Build nickname matchers
  const baseDict = NICKNAME_DICT[config.mode] || NICKNAME_DICT.casal;
  const extraEntries = (config.extraNicknames || []).map((nick, i) => ({
    id: `extra_${i}`,
    label: nick,
    forms: [nick.toLowerCase()],
    strictMo: false
  }));
  const allNicknames = [...baseDict, ...extraEntries];
  const nicknameCounts = allNicknames.map((entry) => ({
    id: entry.id,
    label: entry.label,
    count: 0,
    byParticipant: [0, 0]
  }));

  // Precompile topic keyword lookup
  const topicMatchers = TOPIC_CLUSTERS.map((t) => ({
    id: t.id,
    label: t.label,
    count: 0,
    wordHits: new Map(),
    singleWords: new Set(),
    phrases: []
  }));
  for (let i = 0; i < TOPIC_CLUSTERS.length; i++) {
    for (const kw of TOPIC_CLUSTERS[i].keywords) {
      const norm = normalizeAccents(kw);
      if (norm.includes(' ')) topicMatchers[i].phrases.push(norm);
      else topicMatchers[i].singleWords.add(norm);
    }
  }

  // Aggregation containers
  let totalWords = 0;
  let totalChars = 0;
  const dayMap = new Map();
  const monthMap = new Map();
  const hourBuckets = new Array(24).fill(0);
  const weekdayBuckets = new Array(7).fill(0);
  const wordCounts = new Map();
  const emojiCounts = new Map();
  let totalEmojis = 0;
  let totalLaughMessages = 0;
  let longestLaugh = { text: '', length: 0, author: pNames[0], dateFormatted: '' };

  const mediaTotals = {
    total: 0,
    hasDetailedTypes: false,
    images: 0,
    videos: 0,
    audios: 0,
    stickers: 0,
    documents: 0,
    omitted: 0,
    links: { total: 0, instagram: 0, tiktok: 0, youtube: 0, spotify: 0, other: 0 }
  };

  let curBurstAuthor = -1;
  let curBurstLen = 0;
  let longestSilence = {
    gapMs: 0,
    fromTs: messages[0].timestamp,
    toTs: messages[0].timestamp,
    fromDate: messages[0].dateKey,
    toDate: messages[0].dateKey,
    breakerIdx: 0,
    breakerText: ''
  };

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const pIdx = pIndexMap.get(m.author);
    const pStat = participantStats[pIdx];
    pStat.messages++;

    // Consecutive burst
    if (pIdx === curBurstAuthor) {
      curBurstLen++;
    } else {
      curBurstAuthor = pIdx;
      curBurstLen = 1;
    }
    if (curBurstLen > pStat.longestBurst) pStat.longestBurst = curBurstLen;

    // Silence gap check
    if (i > 0) {
      const prev = messages[i - 1];
      const gapMs = m.timestamp - prev.timestamp;
      if (gapMs > longestSilence.gapMs) {
        longestSilence = {
          gapMs,
          fromTs: prev.timestamp,
          toTs: m.timestamp,
          fromDate: prev.dateKey,
          toDate: m.dateKey,
          breakerIdx: pIdx,
          breakerText: m.text || (m.media ? '[Mídia enviada]' : '')
        };
      }
    }

    // Day & Month aggregation
    let dEntry = dayMap.get(m.dateKey);
    if (!dEntry) {
      dEntry = {
        dateKey: m.dateKey,
        count: 0,
        hours: new Array(24).fill(0),
        byAuthor: [0, 0],
        readableMessages: []
      };
      dayMap.set(m.dateKey, dEntry);
      pStat.starterDays++;
    }
    dEntry.count++;
    dEntry.hours[m.hour]++;
    dEntry.byAuthor[pIdx]++;

    let moEntry = monthMap.get(m.monthKey);
    if (!moEntry) {
      moEntry = {
        key: m.monthKey,
        year: m.year,
        month: m.month,
        count: 0,
        words: new Map(),
        topicHits: new Array(topicMatchers.length).fill(0)
      };
      monthMap.set(m.monthKey, moEntry);
    }
    moEntry.count++;

    hourBuckets[m.hour]++;
    weekdayBuckets[m.weekday]++;

    // Media accounting
    if (m.media) {
      mediaTotals.total++;
      pStat.media++;
      if (m.media.detailed) mediaTotals.hasDetailedTypes = true;
      if (m.media.kind === 'image') mediaTotals.images++;
      else if (m.media.kind === 'video') mediaTotals.videos++;
      else if (m.media.kind === 'audio') mediaTotals.audios++;
      else if (m.media.kind === 'sticker') mediaTotals.stickers++;
      else if (m.media.kind === 'document') mediaTotals.documents++;
      else mediaTotals.omitted++;
    }

    // Text analytics
    if (m.text) {
      totalChars += m.text.length;

      if (!isPureNoiseLine(m.text) && dEntry.readableMessages.length < 10) {
        dEntry.readableMessages.push({
          author: pStat.name,
          text: truncateText(sanitizeText(m.text, config.sanitizeNumbers), 120),
          time: m.timeLabel
        });
      }

      // Links
      const urls = m.text.match(URL_RE);
      if (urls) {
        for (const u of urls) {
          mediaTotals.links.total++;
          const lu = u.toLowerCase();
          if (lu.includes('instagram.com') || lu.includes('instagr.am')) mediaTotals.links.instagram++;
          else if (lu.includes('tiktok.com')) mediaTotals.links.tiktok++;
          else if (lu.includes('youtube.com') || lu.includes('youtu.be')) mediaTotals.links.youtube++;
          else if (lu.includes('spotify.com') || lu.includes('spoti.fi')) mediaTotals.links.spotify++;
          else mediaTotals.links.other++;
        }
      }

      // Emojis
      const emojis = m.text.match(EMOJI_RE);
      if (emojis) {
        totalEmojis += emojis.length;
        for (const em of emojis) {
          emojiCounts.set(em, (emojiCounts.get(em) || 0) + 1);
        }
      }

      // Laughs
      const laughs = m.text.match(LAUGH_FIND_RE);
      if (laughs) {
        totalLaughMessages++;
        pStat.laughs++;
        for (const lf of laughs) {
          if (lf.length > longestLaugh.length) {
            longestLaugh = {
              text: lf.length > 26 ? lf.slice(0, 26) + '…' : lf,
              length: lf.length,
              author: pStat.name,
              dateFormatted: formatDatePt(m.dateKey)
            };
          }
        }
      }

      // Bom dia / Boa noite
      const normText = normalizeAccents(m.text);
      if (/\bbom dia\b/.test(normText)) pStat.goodMorning++;
      if (/\bboa noite\b/.test(normText)) pStat.goodNight++;

      // Tokenize words
      const rawTokens = tokenizeWords(m.text);
      const normTokens = rawTokens.map(normalizeAccents);
      let msgWordCount = 0;

      for (let t = 0; t < rawTokens.length; t++) {
        const rawTok = rawTokens[t];
        const normTok = normTokens[t];
        if (!normTok) continue;
        msgWordCount++;

        if (
          normTok.length >= 2 &&
          !/^\d+$/.test(normTok) &&
          !LAUGH_TOKEN_RE.test(normTok) &&
          !ignoreSet.has(normTok) &&
          !STOPWORDS.has(rawTok)
        ) {
          wordCounts.set(normTok, (wordCounts.get(normTok) || 0) + 1);
          moEntry.words.set(normTok, (moEntry.words.get(normTok) || 0) + 1);
        }
      }

      totalWords += msgWordCount;
      pStat.words += msgWordCount;

      // Nicknames check
      for (let nIdx = 0; nIdx < allNicknames.length; nIdx++) {
        const entry = allNicknames[nIdx];
        let hits = 0;

        if (entry.strictMo) {
          for (let t = 0; t < rawTokens.length; t++) {
            const rawTok = rawTokens[t];
            if (rawTok === 'mó') continue; // explicitly exclude slang "mó"
            if (/^m[oô]{1,4}$/i.test(rawTok)) {
              const nextNorm = normTokens[t + 1] || '';
              if (!MO_SLANG_FOLLOWERS.has(nextNorm)) {
                hits++;
              }
            }
          }
        } else {
          for (const form of entry.forms) {
            const normForm = normalizeAccents(form);
            if (normForm.includes(' ')) {
              if (normText.includes(normForm)) hits++;
            } else {
              for (let t = 0; t < normTokens.length; t++) {
                if (normTokens[t] === normForm) hits++;
              }
            }
          }
        }

        if (hits > 0) {
          nicknameCounts[nIdx].count += hits;
          nicknameCounts[nIdx].byParticipant[pIdx] += hits;
        }
      }

      // Topic clusters (unique message match per topic)
      const tokenSet = new Set(normTokens);
      for (let tc = 0; tc < topicMatchers.length; tc++) {
        const matcher = topicMatchers[tc];
        let matchedWord = null;

        for (const w of tokenSet) {
          if (matcher.singleWords.has(w)) {
            matchedWord = w;
            break;
          }
        }
        if (!matchedWord) {
          for (const ph of matcher.phrases) {
            if (normText.includes(ph)) {
              matchedWord = ph;
              break;
            }
          }
        }

        if (matchedWord) {
          matcher.count++;
          matcher.wordHits.set(matchedWord, (matcher.wordHits.get(matchedWord) || 0) + 1);
          moEntry.topicHits[tc]++;
        }
      }
    }
  }

  // Finalize participant metrics
  const totalMessages = messages.length;
  for (const p of participantStats) {
    p.percent = Math.round((p.messages / totalMessages) * 100);
    p.avgWords = p.messages ? Number((p.words / p.messages).toFixed(1)) : 0;
  }

  // Active days, span & streak
  const sortedDateKeys = Array.from(dayMap.keys()).sort();
  const firstDateKey = sortedDateKeys[0];
  const lastDateKey = sortedDateKeys[sortedDateKeys.length - 1];
  const firstMs = new Date(firstDateKey + 'T00:00:00').getTime();
  const lastMs = new Date(lastDateKey + 'T00:00:00').getTime();
  const totalSpanDays = Math.max(1, Math.round((lastMs - firstMs) / 86400000) + 1);
  const activeDays = sortedDateKeys.length;
  const activeDaysPercent = Math.min(100, Math.round((activeDays / totalSpanDays) * 100));
  const streak = computeStreaks(sortedDateKeys);

  // First conversation (pick first day with readable text messages)
  let firstConvDay = dayMap.get(firstDateKey);
  for (const dk of sortedDateKeys) {
    const d = dayMap.get(dk);
    if (d.readableMessages.length > 0) {
      firstConvDay = d;
      break;
    }
  }
  const firstRealMsg = messages.find((m) => m.dateKey === firstConvDay.dateKey && !isPureNoiseLine(m.text)) || messages[0];

  // Peak day & Quietest day
  let peakDayEntry = null;
  let quietestCandidates = [];
  for (const dk of sortedDateKeys) {
    const d = dayMap.get(dk);
    if (!peakDayEntry || d.count > peakDayEntry.count) peakDayEntry = d;
    if (d.readableMessages.length > 0) quietestCandidates.push(d);
  }
  quietestCandidates.sort((a, b) => {
    if (a.count !== b.count) return a.count - b.count;
    // Prefer middle days over very first/last day if tied
    const aEdge = a.dateKey === firstDateKey || a.dateKey === lastDateKey ? 1 : 0;
    const bEdge = b.dateKey === firstDateKey || b.dateKey === lastDateKey ? 1 : 0;
    return aEdge - bEdge;
  });
  const quietestEntry = quietestCandidates[0] || dayMap.get(sortedDateKeys[0]);

  let peakDayHour = 0;
  for (let h = 1; h < 24; h++) {
    if (peakDayEntry.hours[h] > peakDayEntry.hours[peakDayHour]) peakDayHour = h;
  }
  const peakTopAuthorIdx = peakDayEntry.byAuthor[0] >= peakDayEntry.byAuthor[1] ? 0 : 1;

  // Longest silence formatting
  const silenceTotalHours = Math.max(1, Math.round(longestSilence.gapMs / 3600000));
  const silenceDays = Math.floor(silenceTotalHours / 24);
  const silenceRemHours = silenceTotalHours % 24;

  // Time profile
  let peakHour = 0;
  for (let h = 1; h < 24; h++) {
    if (hourBuckets[h] > hourBuckets[peakHour]) peakHour = h;
  }
  let busiestWeekdayIdx = 0;
  for (let w = 1; w < 7; w++) {
    if (weekdayBuckets[w] > weekdayBuckets[busiestWeekdayIdx]) busiestWeekdayIdx = w;
  }
  const nightOwlCount = hourBuckets[0] + hourBuckets[1] + hourBuckets[2] + hourBuckets[3] + hourBuckets[4] + hourBuckets[5];
  const nightOwlPercent = Math.round((nightOwlCount / totalMessages) * 100);
  const persona = getPersona(peakHour, nightOwlPercent);

  // Top lists
  const topWords = Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));

  const topNicknames = nicknameCounts
    .filter((n) => n.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const totalTopicMatches = topicMatchers.reduce((acc, t) => acc + t.count, 0) || 1;
  const topTopics = topicMatchers
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((t) => ({
      id: t.id,
      label: t.label,
      count: t.count,
      percent: Math.round((t.count / totalTopicMatches) * 100),
      sampleWords: Array.from(t.wordHits.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([w]) => w)
    }));

  const topEmojis = Array.from(emojiCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([emoji, count]) => ({ emoji, count }));

  const topLaugherIdx = participantStats[0].laughs >= participantStats[1].laughs ? 0 : 1;

  // Months timeline
  const sortedMonthKeys = Array.from(monthMap.keys()).sort();
  const gallery = mediaAssets?.gallery || [];
  const months = sortedMonthKeys.map((mk, idx) => {
    const mo = monthMap.get(mk);
    const topWordEntry = Array.from(mo.words.entries()).sort((a, b) => b[1] - a[1])[0];
    let bestTopicIdx = 0;
    for (let t = 1; t < mo.topicHits.length; t++) {
      if (mo.topicHits[t] > mo.topicHits[bestTopicIdx]) bestTopicIdx = t;
    }
    const matchedPhoto =
      mediaAssets?.byMonth?.[mk]?.src ||
      (gallery.length ? gallery[idx % gallery.length].src : null);

    const shortYear = String(mo.year).slice(-2);
    return {
      key: mk,
      chipLabel: `${MONTHS_SHORT_PT[mo.month - 1]}/${shortYear}`,
      fullLabel: `${MONTHS_FULL_PT[mo.month - 1]} ${mo.year}`,
      count: mo.count,
      topWord: topWordEntry ? topWordEntry[0] : '—',
      topTopic: mo.topicHits[bestTopicIdx] > 0 ? topicMatchers[bestTopicIdx].label : 'Conversa livre',
      photo: matchedPhoto
    };
  });

  // Meta labels
  const lastYear = String(messages[messages.length - 1].year);
  const yearLabel = config.yearLabel || lastYear;
  const autoTitle = `${pNames[0]} & ${pNames[1]}`;
  const title = config.title || autoTitle;
  const subtitle =
    config.subtitle ||
    (config.mode === 'amigos' ? `Wrapped da Amizade ${yearLabel}` : `Nosso Wrapped ${yearLabel}`);

  // Cards for TradingCard stack (4 editable cards)
  const talkerIdx = participantStats[0].messages >= participantStats[1].messages ? 0 : 1;
  const otherIdx = 1 - talkerIdx;
  const talker = participantStats[talkerIdx];
  const other = participantStats[otherIdx];

  let otherRole = 'INSEPARÁVEL';
  let otherFront = [
    { label: 'Do total', value: `${other.percent}%` },
    { label: 'Apelido #1', value: topNicknames[0]?.label || topWords[0]?.word || '—' }
  ];
  if (other.longestBurst > talker.longestBurst) {
    otherRole = 'METRALHADORA';
    otherFront = [
      { label: 'Rajada máx.', value: `${other.longestBurst}x` },
      { label: 'Do total', value: `${other.percent}%` }
    ];
  } else if (other.laughs > talker.laughs) {
    otherRole = 'MAIS RISADAS';
    otherFront = [
      { label: 'Risadas', value: other.laughs.toLocaleString('pt-BR') },
      { label: 'Do total', value: `${other.percent}%` }
    ];
  } else if (other.starterDays >= talker.starterDays) {
    otherRole = 'PUXA ASSUNTO';
    otherFront = [
      { label: 'Abriu o dia', value: `${other.starterDays}x` },
      { label: 'Apelido #1', value: topNicknames[0]?.label || topWords[0]?.word || '—' }
    ];
  } else if (other.avgWords > talker.avgWords) {
    otherRole = 'TEXTÃO';
    otherFront = [
      { label: 'Palavras/msg', value: String(other.avgWords) },
      { label: 'Do total', value: `${other.percent}%` }
    ];
  }

  const cards = [
    {
      role: config.mode === 'amigos' ? 'A DUPLA' : 'O CASAL',
      score: 'NO. 1',
      name: title,
      photo: mediaAssets?.cover || gallery[0]?.src || null,
      frontStats: [
        { label: 'Mensagens', value: totalMessages.toLocaleString('pt-BR') },
        { label: 'Dias ativos', value: String(activeDays) }
      ],
      backStats: [
        { label: 'Início', value: formatDatePt(firstDateKey) },
        { label: 'Sequência', value: `${streak.days} dias` },
        { label: 'Mídias', value: mediaTotals.total.toLocaleString('pt-BR') },
        { label: 'Mês pico', value: months.slice().sort((a, b) => b.count - a.count)[0]?.chipLabel || '—' }
      ]
    },
    {
      role: 'TAGARELA',
      score: 'NO. 2',
      participantIdx: talkerIdx,
      name: talker.name,
      photo: talker.avatar || gallery[1 % Math.max(1, gallery.length)]?.src || null,
      frontStats: [
        { label: 'Do total', value: `${talker.percent}%` },
        { label: 'Rajada máx.', value: `${talker.longestBurst}x` }
      ],
      backStats: [
        { label: 'Mensagens', value: talker.messages.toLocaleString('pt-BR') },
        { label: 'Palavras', value: talker.words.toLocaleString('pt-BR') },
        { label: 'Bom dia', value: String(talker.goodMorning) },
        { label: 'Risadas', value: String(talker.laughs) }
      ]
    },
    {
      role: 'DIA RECORDE',
      score: 'NO. 3',
      name: formatDatePt(peakDayEntry.dateKey),
      photo: gallery[2 % Math.max(1, gallery.length)]?.src || null,
      frontStats: [
        { label: 'Mensagens', value: peakDayEntry.count.toLocaleString('pt-BR') },
        { label: 'Horário pico', value: `${String(peakDayHour).padStart(2, '0')}h` }
      ],
      backStats: [
        { label: 'Quem liderou', value: participantStats[peakTopAuthorIdx].name },
        { label: 'Enviadas', value: String(peakDayEntry.byAuthor[peakTopAuthorIdx]) },
        { label: 'Dia favorito', value: WEEKDAYS_PT[busiestWeekdayIdx].split('-')[0] },
        { label: 'Madrugada', value: `${nightOwlPercent}%` }
      ]
    },
    {
      role: otherRole,
      score: 'NO. 4',
      participantIdx: otherIdx,
      name: other.name,
      photo: other.avatar || gallery[3 % Math.max(1, gallery.length)]?.src || null,
      frontStats: otherFront,
      backStats: [
        { label: 'Mensagens', value: other.messages.toLocaleString('pt-BR') },
        { label: 'Rajada máx.', value: `${other.longestBurst}x` },
        { label: 'Bom dia', value: String(other.goodMorning) },
        { label: 'Risadas', value: String(other.laughs) }
      ]
    }
  ];

  return {
    meta: {
      mode: config.mode,
      title,
      subtitle,
      yearLabel,
      periodLabel: `${formatDatePt(firstDateKey)} — ${formatDatePt(lastDateKey)}`,
      firstDate: firstDateKey,
      lastDate: lastDateKey,
      generatedAt: new Date().toISOString()
    },
    participants: participantStats,
    totals: {
      messages: totalMessages,
      words: totalWords,
      chars: totalChars,
      activeDays,
      totalSpanDays,
      activeDaysPercent,
      longestStreakDays: streak.days,
      streakStart: formatDatePt(streak.start),
      streakEnd: formatDatePt(streak.end),
      avgMessagesPerActiveDay: Math.round(totalMessages / activeDays)
    },
    firstConversation: {
      date: firstConvDay.dateKey,
      dateFormatted: formatDateVerbosePt(firstConvDay.dateKey),
      hour: firstRealMsg.hour,
      minute: firstRealMsg.minute,
      messages: firstConvDay.readableMessages.slice(0, 4)
    },
    longestSilence: {
      hours: silenceTotalHours,
      days: silenceDays,
      remainingHours: silenceRemHours,
      displayValue: silenceTotalHours,
      displayUnit: silenceTotalHours === 1 ? 'hora' : 'horas',
      fromDate: longestSilence.fromDate,
      toDate: longestSilence.toDate,
      fromFormatted: formatDatePt(longestSilence.fromDate),
      toFormatted: formatDatePt(longestSilence.toDate),
      breakerAuthor: participantStats[longestSilence.breakerIdx].name,
      breakerMessage: truncateText(sanitizeText(longestSilence.breakerText, config.sanitizeNumbers), 95)
    },
    peakDay: {
      date: peakDayEntry.dateKey,
      dateFormatted: formatDateVerbosePt(peakDayEntry.dateKey),
      count: peakDayEntry.count,
      peakHour: peakDayHour,
      peakHourLabel: `${String(peakDayHour).padStart(2, '0')}:00`,
      topAuthor: participantStats[peakTopAuthorIdx].name,
      topAuthorCount: peakDayEntry.byAuthor[peakTopAuthorIdx]
    },
    quietestDay: {
      date: quietestEntry.dateKey,
      dateFormatted: formatDateVerbosePt(quietestEntry.dateKey),
      count: quietestEntry.count,
      messages: quietestEntry.readableMessages.slice(0, 3)
    },
    timeProfile: {
      peakHour,
      peakHourLabel: `${String(peakHour).padStart(2, '0')}h`,
      busiestWeekday: WEEKDAYS_PT[busiestWeekdayIdx],
      busiestWeekdayCount: weekdayBuckets[busiestWeekdayIdx],
      nightOwlCount,
      nightOwlPercent,
      personaTitle: persona.title,
      personaSubtitle: persona.subtitle,
      hourlyDistribution: hourBuckets
    },
    topWords,
    topNicknames,
    topTopics,
    emojisAndLaughs: {
      topEmojis,
      totalEmojis,
      totalLaughMessages,
      topLaugher: participantStats[topLaugherIdx].name,
      topLaugherCount: participantStats[topLaugherIdx].laughs,
      longestLaugh
    },
    media: mediaTotals,
    equivalents: buildEquivalents(totalWords, totalChars),
    months,
    cards,
    mediaAssets: {
      cover: mediaAssets?.cover || null,
      avatars: mediaAssets?.avatars || [null, null],
      gallery: gallery,
      tracks: mediaAssets?.tracks || []
    }
  };
}
