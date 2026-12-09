(function () {
  'use strict';

  var DATA = window.WRAPPED_DATA;
  if (!DATA || !window.W26) return;

  var RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var pagerEl = document.getElementById('cw-pager');
  var stageEl = document.getElementById('cw-stage');
  var toastEl = document.getElementById('cw-toast');
  var rootEl = document.documentElement;

  /* ---------- Utilities ---------- */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString('pt-BR');
  }

  var toastTimer = 0;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('is-visible');
    }, 2600);
  }

  /* ---------- Mobile-first Responsive 402x874 Scaler ---------- */
  function setupViewportScale() {
    function rescale() {
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var isDesktop = vw >= 560 && vh >= 680;
      var pad = isDesktop ? 40 : 0;
      var scale = Math.min((vw - pad) / 402, (vh - pad) / 874);
      if (isDesktop) scale = Math.min(scale, 1.04);
      stageEl.style.transform = 'scale(' + Math.max(0.45, scale).toFixed(4) + ')';
    }
    window.addEventListener('resize', rescale);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', rescale);
    rescale();
  }

  function getChapterTrackIndex(chapterIdx, totalTracks) {
    if (!totalTracks || totalTracks <= 0) return -1;
    if (totalTracks === 1) return 0;
    if (chapterIdx >= 5) return totalTracks - 1;
    return chapterIdx % (totalTracks - 1);
  }

  /* ---------- Dual-Deck Audio Controller with Crossfade ---------- */
  function createAudioController(tracks, nowPlayingApi) {
    var decks = [new Audio(), new Audio()];
    decks.forEach(function (a) {
      a.loop = true;
      a.preload = 'auto';
      a.crossOrigin = 'anonymous';
    });

    var activeDeck = 0;
    var currentTrackIdx = -1;
    var unlocked = false;
    var muted = false;
    var fadeInterval = 0;
    var TARGET_VOL = 0.72;

    function clearFade() {
      if (fadeInterval) {
        clearInterval(fadeInterval);
        fadeInterval = 0;
      }
    }

    function updateNowPlaying(idx) {
      if (!tracks.length || muted || !unlocked || idx < 0) {
        nowPlayingApi.close();
        return;
      }
      var tr = tracks[idx % tracks.length];
      nowPlayingApi.open(tr.title, tr.artist);
    }

    function playTrack(idx) {
      if (!tracks.length) return;
      var normIdx = ((idx % tracks.length) + tracks.length) % tracks.length;
      if (normIdx === currentTrackIdx && unlocked && !decks[activeDeck].paused) {
        updateNowPlaying(normIdx);
        return;
      }
      currentTrackIdx = normIdx;
      updateNowPlaying(normIdx);

      if (!unlocked || muted) return;

      var prev = decks[activeDeck];
      var nextIdx = 1 - activeDeck;
      var next = decks[nextIdx];
      activeDeck = nextIdx;

      next.src = tracks[normIdx].src;
      next.volume = 0;
      var p = next.play();
      if (p && p.catch) p.catch(function () {});

      clearFade();
      var step = 0;
      var steps = 12;
      fadeInterval = setInterval(function () {
        step++;
        var ratio = step / steps;
        next.volume = Math.min(TARGET_VOL, TARGET_VOL * ratio);
        if (!prev.paused) {
          prev.volume = Math.max(0, TARGET_VOL * (1 - ratio));
        }
        if (step >= steps) {
          clearFade();
          prev.pause();
          prev.volume = 0;
        }
      }, 45);
    }

    return {
      unlock: function (withSound, chapterTrackIdx) {
        unlocked = true;
        muted = !withSound;
        if (!tracks.length) {
          if (withSound) showToast('Nenhuma música em input/audio/ — modo visual ativo.');
          return !muted;
        }
        if (withSound) {
          playTrack(chapterTrackIdx || 0);
        } else {
          nowPlayingApi.close();
        }
        return !muted;
      },
      onChapterChange: function (chapterTrackIdx) {
        if (!tracks.length) return;
        playTrack(chapterTrackIdx);
      },
      playUserTrack: function (trackIdx) {
        if (!tracks.length) {
          showToast('Adicione músicas em input/audio/ para ouvir as faixas.');
          return true;
        }
        unlocked = true;
        muted = false;
        currentTrackIdx = -1;
        playTrack(trackIdx);
        return false;
      },
      toggleMute: function (currentChapterIdx) {
        if (!tracks.length) {
          showToast('Adicione músicas em input/audio/ para ativar a trilha.');
          return true;
        }
        if (!unlocked) unlocked = true;
        muted = !muted;
        if (muted) {
          clearFade();
          decks.forEach(function (d) {
            d.pause();
          });
          nowPlayingApi.close();
        } else {
          var target = currentTrackIdx >= 0 ? currentTrackIdx : currentChapterIdx || 0;
          currentTrackIdx = -1;
          playTrack(target);
        }
        return muted;
      },
      isMuted: function () {
        return muted || !tracks.length;
      }
    };
  }

  /* ---------- Slide Builder Helpers ---------- */
  function photoStyle(src) {
    return src ? ' style="background-image:url(\'' + esc(src) + '\')"' : '';
  }

  function avatarHtml(participant, idx) {
    var phClass = 'w26-ph w26-ph--' + (idx === 0 ? '4' : '2');
    if (participant.avatar) {
      return '<div class="w26-avatar"><img src="' + esc(participant.avatar) + '" alt="' + esc(participant.name) + '"></div>';
    }
    var initial = esc((participant.name || '?').charAt(0).toUpperCase());
    return '<div class="w26-avatar"><span class="cw-avatar-fallback ' + phClass + '">' + initial + '</span></div>';
  }

  function heroSizeClass(num) {
    var len = String(Math.round(num)).length;
    if (len >= 4) return ' w26-hero--4d';
    if (len >= 3) return ' w26-hero--3d';
    return '';
  }

  function mediaSummaryRows(media) {
    if (media.hasDetailedTypes) {
      return [
        { label: 'Fotos', value: fmtNum(media.images) },
        { label: 'Figurinhas', value: fmtNum(media.stickers) },
        { label: 'Áudios', value: fmtNum(media.audios) },
        { label: 'Vídeos', value: fmtNum(media.videos) }
      ];
    }
    return [
      { label: 'Mídias trocadas', value: fmtNum(media.total) },
      { label: 'Links enviados', value: fmtNum(media.links.total) },
      { label: 'Instagram / Reels', value: fmtNum(media.links.instagram) },
      { label: 'YouTube / TikTok', value: fmtNum(media.links.youtube + media.links.tiktok) }
    ];
  }

  /* ---------- Build Slides Definition ---------- */
  function buildSlideSpecs(onRankSelect) {
    var m = DATA.meta;
    var t = DATA.totals;
    var p = DATA.participants;
    var fc = DATA.firstConversation;
    var sil = DATA.longestSilence;
    var pk = DATA.peakDay;
    var qt = DATA.quietestDay;
    var tp = DATA.timeProfile;
    var el = DATA.emojisAndLaughs;
    var media = DATA.media;
    var eq = DATA.equivalents;
    var gallery = DATA.mediaAssets.gallery || [];
    var isCouple = m.mode !== 'amigos';

    var slides = [];

    // 0. SPLASH (Chapter 0)
    slides.push({
      theme: 'lilac',
      chapter: 0,
      art: 'arcs',
      grain: true,
      noChrome: true,
      html:
        '<div class="w26-story__body">' +
        '<p class="cw-splash-meta" data-reveal>' + esc(m.periodLabel) + '</p>' +
        '<h1 class="w26-h w26-h--lg" data-reveal="title">' + esc(m.title) + '</h1>' +
        '<p class="w26-body" data-reveal="fade" style="margin-top:14px">' + esc(m.subtitle) + '</p>' +
        '<div class="cw-splash-actions" data-reveal="fade" data-delay="950">' +
        '<button class="w26-pill" id="cw-start-sound">Começar com som</button>' +
        '<button class="cw-text-btn" id="cw-start-silent">Entrar sem som</button>' +
        '</div>' +
        '</div>'
    });

    // CHAPTER 1: O COMEÇO (lilac, track 0)
    slides.push({
      theme: 'lilac',
      chapter: 0,
      art: 'arcs',
      grain: true,
      timer: 2600,
      next: true,
      html:
        '<div class="w26-story__body">' +
        '<h2 class="w26-h" data-reveal="title">Uma história escrita<br>mensagem por mensagem</h2>' +
        '<p class="w26-body" data-reveal="fade">Vamos rebobinar até o início.</p>' +
        '</div>'
    });

    // Slide 2: Primeira conversa + Clock Roll
    var firstBubbles = (fc.messages || [])
      .slice(0, 3)
      .map(function (msg, idx) {
        var alt = msg.author === p[1].name ? ' cw-bubble--alt' : '';
        return (
          '<div class="cw-bubble' + alt + '" data-reveal data-delay="' + (650 + idx * 180) + '">' +
          '<div class="cw-bubble__meta"><span>' + esc(msg.author) + '</span><span>' + esc(msg.time) + '</span></div>' +
          '<div>' + esc(msg.text) + '</div>' +
          '</div>'
        );
      })
      .join('');

    slides.push({
      theme: 'lilac',
      chapter: 0,
      art: 'rings',
      grain: true,
      timer: 4200,
      next: true,
      onEnter: function (storyEl) {
        var hEl = storyEl.querySelector('[data-clock-h]');
        var mEl = storyEl.querySelector('[data-clock-m]');
        if (hEl && mEl) {
          hEl.textContent = '00';
          mEl.textContent = '00';
          setTimeout(function () {
            W26.Roll(hEl, String(fc.hour).padStart(2, '0'));
          }, 350);
          setTimeout(function () {
            W26.Roll(mEl, String(fc.minute).padStart(2, '0'));
          }, 470);
        }
      },
      html:
        '<div class="w26-story__body">' +
        '<p class="w26-eyebrow" data-reveal>A primeira conversa</p>' +
        '<h2 class="w26-h w26-h--sm" data-reveal style="margin-top:8px">' + esc(fc.dateFormatted) + '</h2>' +
        '<div class="cw-clock" data-reveal><span class="w26-roll" data-clock-h>00</span><span>:</span><span class="w26-roll" data-clock-m>00</span></div>' +
        '<div class="cw-chatbox">' + firstBubbles + '</div>' +
        '</div>'
    });

    // Slide 3: Hero Count #1 — Dias trocando mensagens
    slides.push({
      theme: 'lilac',
      chapter: 0,
      art: 'blobs',
      grain: true,
      next: true,
      html:
        '<div class="w26-story__body w26-story__body--count">' +
        '<div class="w26-count">' +
        '<p class="w26-label" data-reveal>Dias trocando mensagens</p>' +
        '<p class="w26-hero' + heroSizeClass(t.activeDays) + '" data-w26-count="' + t.activeDays + '" data-reveal>0</p>' +
        '</div>' +
        '<p class="w26-body" data-reveal="fade" data-delay="1400">' +
        'Vocês conversaram em <b>' + t.activeDaysPercent + '%</b> dos dias<br>e bateram <b>' + t.longestStreakDays + ' dias seguidos</b> sem falhar.' +
        '</p>' +
        '</div>'
    });

    // CHAPTER 2: O VOLUME (coral, track 1)
    slides.push({
      theme: 'coral',
      chapter: 1,
      art: 'fan',
      grain: true,
      timer: 2600,
      next: true,
      html:
        '<div class="w26-story__body">' +
        '<h2 class="w26-h" data-reveal="title">Vocês tinham assunto.<br>Muito assunto</h2>' +
        '<p class="w26-body" data-reveal="fade">Em média, <b>' + fmtNum(t.avgMessagesPerActiveDay) + ' mensagens</b> por dia ativo.</p>' +
        '</div>'
    });

    // Slide 5: Total de mensagens (4-tier escalation)
    slides.push({
      theme: 'coral',
      chapter: 1,
      edgeglow: true,
      next: true,
      html:
        '<div class="w26-story__body w26-story__body--count">' +
        '<div class="w26-count">' +
        '<p class="w26-label" data-count-label data-reveal>Esquentando</p>' +
        '<p class="w26-stat" data-w26-count="' + t.messages + '" data-preset="minutes" data-labels="Esquentando|Conversa boa|Inseparáveis|Sem limites" data-reveal>0</p>' +
        '</div>' +
        '<p class="w26-body" data-reveal="fade" data-delay="4400">' +
        '<b>' + fmtNum(t.messages) + ' mensagens</b> trocadas<br>e ' + fmtNum(t.words) + ' palavras escritas.' +
        '</p>' +
        '</div>'
    });

    // Slide 6: O que dava pra escrever
    var eqHtml = eq
      .slice(0, 4)
      .map(function (item) {
        return '<div><dt>' + esc(item.label) + '</dt><dd>' + esc(item.value) + '</dd></div>';
      })
      .join('');

    slides.push({
      theme: 'coral',
      chapter: 1,
      art: 'rings',
      grain: true,
      timer: 4200,
      next: true,
      html:
        '<div class="w26-story__body">' +
        '<h2 class="w26-h w26-h--light" data-reveal="title">Com tudo isso, dava<br>para escrever <b>muito</b></h2>' +
        '<dl class="w26-stats" data-reveal="fade" style="margin-top:34px">' + eqHtml + '</dl>' +
        '</div>'
    });

    // Slide 7: Quem fala mais (Avatars)
    var starterP = p[0].starterDays >= p[1].starterDays ? p[0] : p[1];
    var burstP = p[0].longestBurst >= p[1].longestBurst ? p[0] : p[1];
    var morningP = p[0].goodMorning >= p[1].goodMorning ? p[0] : p[1];
    var nightP = p[0].goodNight >= p[1].goodNight ? p[0] : p[1];

    slides.push({
      theme: 'coral',
      chapter: 1,
      glows: true,
      grain: true,
      timer: 4400,
      next: true,
      html:
        '<div class="w26-story__body">' +
        '<p class="w26-eyebrow" data-reveal>Equilíbrio da conversa</p>' +
        '<h2 class="w26-h w26-h--sm" data-reveal style="margin-top:8px">Quem manda mais</h2>' +
        '<div class="cw-duet" data-reveal>' +
        '<div class="cw-duet__person">' + avatarHtml(p[0], 0) + '<p class="cw-duet__name">' + esc(p[0].name) + '</p><p class="cw-duet__pct">' + p[0].percent + '%</p></div>' +
        '<div class="cw-duet__person">' + avatarHtml(p[1], 1) + '<p class="cw-duet__name">' + esc(p[1].name) + '</p><p class="cw-duet__pct">' + p[1].percent + '%</p></div>' +
        '</div>' +
        '<dl class="w26-stats" data-reveal="fade">' +
        '<div><dt>Puxa assunto</dt><dd>' + esc(starterP.name) + ' (' + starterP.starterDays + 'd)</dd></div>' +
        '<div><dt>Maior rajada</dt><dd>' + esc(burstP.name) + ' (' + burstP.longestBurst + 'x)</dd></div>' +
        '<div><dt>Mais "Bom dia"</dt><dd>' + esc(morningP.name) + ' (' + morningP.goodMorning + ')</dd></div>' +
        '<div><dt>Mais "Boa noite"</dt><dd>' + esc(nightP.name) + ' (' + nightP.goodNight + ')</dd></div>' +
        '</dl>' +
        '</div>'
    });

    // CHAPTER 3: ALTOS, BAIXOS E SILÊNCIOS (lime, track 2)
    slides.push({
      theme: 'lime',
      chapter: 2,
      art: 'arcs',
      grain: true,
      timer: 2600,
      next: true,
      html:
        '<div class="w26-story__body">' +
        '<h2 class="w26-h" data-reveal="title">Teve dia sem pausa.<br>E teve silêncio também</h2>' +
        '<p class="w26-body" data-reveal="fade">Os extremos da linha do tempo.</p>' +
        '</div>'
    });

    // Slide 9: Dia em que mais falaram
    var peakPhoto = gallery[0]?.src || null;
    slides.push({
      theme: 'lime',
      chapter: 2,
      art: peakPhoto ? null : 'blobs',
      grain: !peakPhoto,
      timer: 4000,
      next: true,
      html:
        (peakPhoto
          ? '<div class="w26-story__media" style="background:url(\'' + esc(peakPhoto) + '\') center/cover"></div><div class="w26-scrim"></div>'
          : '') +
        '<div class="w26-story__body">' +
        '<p class="w26-eyebrow" data-reveal>O dia em que mais falaram</p>' +
        '<p class="w26-stat" data-w26-count="' + pk.count + '" data-reveal style="margin-top:14px">0</p>' +
        '<h2 class="w26-h w26-h--sm" data-reveal style="margin-top:10px">' + esc(pk.dateFormatted) + '</h2>' +
        '<p class="w26-body" data-reveal="fade">O pico foi às <b>' + esc(pk.peakHourLabel) + '</b>.<br>' + esc(pk.topAuthor) + ' liderou com <b>' + fmtNum(pk.topAuthorCount) + '</b> msgs.</p>' +
        '</div>'
    });

    // Slide 10: Dia em que menos falaram
    var quietBubbles = (qt.messages || [])
      .slice(0, 2)
      .map(function (msg, idx) {
        var alt = msg.author === p[1].name ? ' cw-bubble--alt' : '';
        return (
          '<div class="cw-bubble' + alt + '" data-reveal data-delay="' + (700 + idx * 180) + '">' +
          '<div class="cw-bubble__meta"><span>' + esc(msg.author) + '</span><span>' + esc(msg.time) + '</span></div>' +
          '<div>' + esc(msg.text) + '</div>' +
          '</div>'
        );
      })
      .join('');

    slides.push({
      theme: 'lime',
      chapter: 2,
      art: 'rings',
      grain: true,
      timer: 4200,
      next: true,
      html:
        '<div class="w26-story__body">' +
        '<p class="w26-eyebrow" data-reveal>O dia em que menos falaram</p>' +
        '<h2 class="w26-h" data-reveal style="margin-top:10px">' + esc(qt.dateFormatted) + '</h2>' +
        '<p class="w26-body" data-reveal="fade">Apenas <b>' + qt.count + (qt.count === 1 ? ' mensagem' : ' mensagens') + '</b> o dia inteiro.</p>' +
        '<div class="cw-chatbox">' + quietBubbles + '</div>' +
        '</div>'
    });

    // Slide 11: Hero Count #2 — Maior tempo sem se falar
    var silenceSub =
      sil.days >= 1
        ? 'Cerca de <b>' + sil.days + (sil.days === 1 ? ' dia' : ' dias') + ' e ' + sil.remainingHours + 'h</b> de silêncio'
        : 'O maior intervalo sem mensagens';

    slides.push({
      theme: 'lime',
      chapter: 2,
      edgeglow: true,
      next: true,
      html:
        '<div class="w26-story__body w26-story__body--count">' +
        '<div class="w26-count">' +
        '<p class="w26-label" data-reveal>Maior tempo sem se falar (horas)</p>' +
        '<p class="w26-hero' + heroSizeClass(sil.hours) + '" data-w26-count="' + sil.hours + '" data-reveal>0</p>' +
        '</div>' +
        '<p class="w26-body" data-reveal="fade" data-delay="1400">' +
        silenceSub + ' (' + esc(sil.fromFormatted) + ' → ' + esc(sil.toFormatted) + ').<br>' +
        '<b>' + esc(sil.breakerAuthor) + '</b> quebrou o gelo.' +
        '</p>' +
        '</div>'
    });

    // Slide 12: Relógio da conversa
    slides.push({
      theme: 'lime',
      chapter: 2,
      art: 'fan',
      grain: true,
      timer: 4000,
      next: true,
      html:
        '<div class="w26-story__body">' +
        '<p class="w26-eyebrow" data-reveal>Perfil horário</p>' +
        '<h2 class="w26-h" data-reveal style="margin-top:10px">' + esc(tp.personaTitle) + '</h2>' +
        '<p class="w26-body" data-reveal="fade" style="margin-top:10px">' + esc(tp.personaSubtitle) + '</p>' +
        '<dl class="w26-stats" data-reveal="fade" style="margin-top:34px">' +
        '<div><dt>Horário de pico</dt><dd>' + esc(tp.peakHourLabel) + '</dd></div>' +
        '<div><dt>Dia favorito</dt><dd>' + esc(tp.busiestWeekday) + '</dd></div>' +
        '<div><dt>Na madrugada</dt><dd>' + fmtNum(tp.nightOwlCount) + ' msgs</dd></div>' +
        '<div><dt>Corujice</dt><dd>' + tp.nightOwlPercent + '% do chat</dd></div>' +
        '</dl>' +
        '</div>'
    });

    // CHAPTER 4: NOSSO IDIOMA (lilac, track 3)
    // Slide 13: PORTAL (único da história)
    slides.push({
      theme: 'lilac',
      chapter: 3,
      art: 'portal',
      portal: true,
      grain: true,
      timer: 3000,
      next: true,
      html:
        '<div class="w26-story__body" style="padding:0 54px">' +
        '<h2 class="w26-h" data-reveal="title">Aos poucos,<br>vocês criaram<br>quase um idioma<br>próprio</h2>' +
        '<p class="w26-body" data-reveal="fade">Apelidos, vícios e assuntos.</p>' +
        '</div>'
    });

    // Slide 14: Como mais se chamam (Apelidos)
    var nickItems = DATA.topNicknames.slice(0, 5);
    var nickListHtml = nickItems.length
      ? nickItems
          .map(function (nk, idx) {
            var active = idx === 0 ? ' class="is-active"' : '';
            var eqOrPlay =
              idx === 0
                ? '<span class="w26-eq w26-eq--row"></span><span class="w26-ranklist__hint">' + fmtNum(nk.count) + ' vezes na conversa</span>'
                : '<svg class="w26-ranklist__icon" viewBox="0 0 15 17.3" aria-hidden="true"><path d="M0 0l15 8.65L0 17.3z"/></svg><span class="w26-ranklist__hint">' + fmtNum(nk.count) + ' vezes na conversa</span>';
            return (
              '<li' + active + ' data-reveal>' +
              '<span class="w26-ranklist__n">' + (idx + 1) + '</span>' +
              '<span class="w26-ranklist__t">' + esc(nk.label) + '</span>' +
              eqOrPlay +
              '</li>'
            );
          })
          .join('')
      : '<li class="is-active" data-reveal><span class="w26-ranklist__n">1</span><span class="w26-ranklist__t">' + esc(p[0].name) + '</span><span class="w26-eq w26-eq--row"></span><span class="w26-ranklist__hint">Vocês usam os próprios nomes</span></li>';

    slides.push({
      theme: 'lilac',
      chapter: 3,
      glows: true,
      grain: true,
      timer: 3800,
      next: true,
      onMount: function (storyEl) {
        wireInteractiveRanklist(storyEl, onRankSelect);
      },
      html:
        '<div class="w26-story__body">' +
        '<h2 class="w26-h w26-h--sm" data-reveal="title" style="margin-bottom:22px">Como mais se chamam</h2>' +
        '<ol class="w26-ranklist w26-ranklist--compact">' + nickListHtml + '</ol>' +
        '<p class="cw-rank-sub" data-reveal="fade">Toque em um apelido para trocar a música e ver o total.</p>' +
        '</div>'
    });

    // Slide 15: Palavras mais faladas
    var top5Words = DATA.topWords.slice(0, 5);
    var extraWords = DATA.topWords.slice(5, 10).map(function (w) { return w.word; }).join(' · ');
    var wordListHtml = top5Words
      .map(function (w, idx) {
        var active = idx === 0 ? ' class="is-active"' : '';
        var icon =
          idx === 0
            ? '<span class="w26-eq w26-eq--row"></span>'
            : '<svg class="w26-ranklist__icon" viewBox="0 0 15 17.3" aria-hidden="true"><path d="M0 0l15 8.65L0 17.3z"/></svg>';
        return (
          '<li' + active + ' data-reveal>' +
          '<span class="w26-ranklist__n">' + (idx + 1) + '</span>' +
          '<span class="w26-ranklist__t">' + esc(w.word) + '</span>' +
          icon +
          '<span class="w26-ranklist__hint">' + fmtNum(w.count) + ' menções</span>' +
          '</li>'
        );
      })
      .join('');

    slides.push({
      theme: 'lilac',
      chapter: 3,
      glows: true,
      grain: true,
      timer: 3800,
      next: true,
      onMount: function (storyEl) {
        wireInteractiveRanklist(storyEl, onRankSelect);
      },
      html:
        '<div class="w26-story__body">' +
        '<h2 class="w26-h w26-h--sm" data-reveal="title" style="margin-bottom:22px">Palavras mais faladas</h2>' +
        '<ol class="w26-ranklist w26-ranklist--compact">' + wordListHtml + '</ol>' +
        (extraWords ? '<p class="cw-rank-sub" data-reveal="fade">Também no topo: ' + esc(extraWords) + '</p>' : '') +
        '</div>'
    });

    // Slide 16: Assuntos mais falados + Emojis & Risômetro
    var topicsHtml = DATA.topTopics
      .slice(0, 5)
      .map(function (tpItem, idx) {
        return (
          '<li data-reveal>' +
          '<i>' + (idx + 1) + '</i>' +
          '<div><b>' + esc(tpItem.label) + '</b><span>' + fmtNum(tpItem.count) + ' mensagens (' + tpItem.percent + '%)</span></div>' +
          '</li>'
        );
      })
      .join('');

    var emojisHtml = el.topEmojis
      .slice(0, 4)
      .map(function (em) {
        return '<span class="cw-emoji-pill"><span>' + esc(em.emoji) + '</span><span>' + fmtNum(em.count) + '</span></span>';
      })
      .join('');

    slides.push({
      theme: 'lilac',
      chapter: 3,
      art: 'rings',
      grain: true,
      timer: 4400,
      next: true,
      html:
        '<div class="w26-story__body">' +
        '<h2 class="w26-h w26-h--sm" data-reveal="title" style="margin-bottom:20px">Assuntos mais falados</h2>' +
        '<ol class="w26-pairs cw-topics">' + topicsHtml + '</ol>' +
        '<div class="cw-emoji-row" data-reveal="fade">' + emojisHtml + '</div>' +
        (el.longestLaugh.length > 0
          ? '<p class="cw-rank-sub" data-reveal="fade">Maior risada: <b>' + esc(el.longestLaugh.text) + '</b> (' + esc(el.longestLaugh.author) + ', ' + el.longestLaugh.length + ' letras)</p>'
          : '') +
        '</div>'
    });

    // CHAPTER 5: MÍDIAS & MEMÓRIAS (coral, track 4)
    // Slide 17: CoverGrid + Contagem detalhada de Mídias & Links
    var mRows = mediaSummaryRows(media)
      .map(function (r) {
        return '<div><dt>' + esc(r.label) + '</dt><dd>' + esc(r.value) + '</dd></div>';
      })
      .join('');

    var linkLine = media.links.total
      ? 'Mais <b>' + fmtNum(media.links.total) + ' links</b> compartilhados (' +
        fmtNum(media.links.instagram) + ' do Instagram).'
      : 'Cada foto, figurinha e áudio guardados.';

    slides.push({
      theme: 'coral',
      chapter: 4,
      extraClass: 'cw-media-slide',
      glows: true,
      timer: 4400,
      next: true,
      coverGrid: true,
      html:
        '<div class="w26-covergrid" data-cw-covergrid></div>' +
        '<div class="cw-grid-backdrop"></div>' +
        '<i class="w26-grain"></i>' +
        '<div class="w26-story__body">' +
        '<p class="w26-eyebrow" data-reveal>Mídias trocadas</p>' +
        '<p class="w26-stat" data-w26-count="' + media.total + '" data-reveal style="margin-top:8px">0</p>' +
        '<dl class="w26-stats" data-reveal="fade" style="margin-top:26px">' + mRows + '</dl>' +
        '<p class="w26-body" data-reveal="fade" style="margin-top:22px">' + linkLine + '</p>' +
        '</div>'
    });

    // Slide 18: Crate — Caixa de Memórias
    var crateItems = gallery.length
      ? gallery.slice(0, 7)
      : [
          { src: null, caption: 'Adicione suas fotos em input/images/' },
          { src: null, caption: 'Cada foto vira uma capa interativa' },
          { src: null, caption: 'Arraste para o lado para folhear' }
        ];

    var crateSleeves = crateItems
      .slice()
      .reverse()
      .map(function (it, idx) {
        var ph = 'w26-ph w26-ph--' + ((idx % 6) + 1);
        return '<div class="' + ph + '"' + photoStyle(it.src) + '></div>';
      })
      .join('');

    slides.push({
      theme: 'coral',
      chapter: 4,
      glows: true,
      grain: true,
      noPagerSwipe: true,
      timer: 3200,
      next: true,
      onMount: function (storyEl) {
        var crateEl = storyEl.querySelector('.w26-crate');
        var metaEl = storyEl.querySelector('.w26-songmeta');
        if (!crateEl || !metaEl) return;
        var crate = W26.Crate(crateEl, {
          meta: metaEl,
          onChange: function (i) {
            var item = crateItems[i % crateItems.length];
            metaEl.querySelector('.w26-h').textContent = item.caption;
            metaEl.querySelector('.w26-body').textContent = 'Memória ' + (i + 1) + ' de ' + crateItems.length;
          }
        });
        storyEl.__cwCrate = crate;
      },
      onEnter: function (storyEl) {
        if (storyEl.__cwCrate) {
          setTimeout(function () {
            storyEl.__cwCrate.nudge();
          }, 900);
        }
      },
      html:
        '<div class="w26-story__body cw-crate-wrap">' +
        '<p class="w26-eyebrow" data-reveal style="margin-bottom:16px">Caixa de memórias</p>' +
        '<div class="w26-crate" data-no-pager-swipe data-reveal>' + crateSleeves + '</div>' +
        '<p class="w26-hint w26-hint--sm" data-reveal="fade" style="margin-top:16px">Arraste a foto para o lado</p>' +
        '<div class="w26-songmeta" data-reveal="fade">' +
        '<h3 class="w26-h w26-h--sm">' + esc(crateItems[0].caption) + '</h3>' +
        '<p class="w26-body w26-body--strong">Memória 1 de ' + crateItems.length + '</p>' +
        '</div>' +
        '</div>'
    });

    // Slide 19: Mês a Mês (YearChips + Streaks Warp)
    var months = DATA.months || [];
    if (months.length > 0) {
      var startIdx = Math.floor(months.length / 2);
      var firstMo = months[startIdx];
      var chipsHtml = months
        .map(function (mo, idx) {
          return '<button class="w26-chip" aria-pressed="' + (idx === startIdx ? 'true' : 'false') + '">' + esc(mo.chipLabel) + '</button>';
        })
        .join('');

      slides.push({
        theme: 'coral',
        chapter: 4,
        streaks: true,
        edgeglow: true,
        noPagerSwipe: true,
        timer: 3600,
        next: true,
        onMount: function (storyEl) {
          var chipsEl = storyEl.querySelector('.w26-chips');
          var labelEl = storyEl.querySelector('[data-mo-label]');
          var countEl = storyEl.querySelector('[data-mo-count]');
          var photoEl = storyEl.querySelector('[data-mo-photo]');
          var topicEl = storyEl.querySelector('[data-mo-topic]');
          var box = [labelEl, countEl, photoEl, topicEl];

          W26.YearChips(chipsEl, {
            start: startIdx,
            themeTarget: storyEl,
            onChange: function (i, chip, instant) {
              var mo = months[i];
              function fill() {
                labelEl.textContent = mo.fullLabel;
                countEl.textContent = fmtNum(mo.count) + ' mensagens';
                topicEl.textContent = 'Palavra: "' + mo.topWord + '" · ' + mo.topTopic;
                for (var ph = 1; ph <= 6; ph++) photoEl.classList.remove('w26-ph--' + ph);
                photoEl.classList.add('w26-ph--' + ((i % 6) + 1));
                photoEl.style.backgroundImage = mo.photo ? "url('" + mo.photo + "')" : '';
              }
              if (instant || RM) {
                fill();
                return;
              }
              box.forEach(function (el) {
                el.style.transition = 'opacity 83ms linear';
                el.style.opacity = 0;
              });
              if (storyEl.__cwStreaks) {
                storyEl.__cwStreaks.warp(true);
                setTimeout(function () {
                  if (storyEl.__cwStreaks) storyEl.__cwStreaks.warp(false);
                }, 470);
              }
              setTimeout(function () {
                fill();
                box.forEach(function (el) {
                  el.style.transition = 'opacity 420ms linear';
                  el.style.opacity = 1;
                });
              }, 260);
            }
          });
        },
        html:
          '<canvas class="w26-story__art w26-story__art--sharp" data-cw-streaks aria-hidden="true"></canvas>' +
          '<i class="w26-edgeglow"></i>' +
          '<div class="cw-months-stage">' +
          '<p class="w26-eyebrow" data-reveal>Linha do tempo</p>' +
          '<p class="w26-hero w26-hero--year" data-mo-label data-reveal style="font-size:34px;line-height:40px;margin-top:8px">' + esc(firstMo.fullLabel) + '</p>' +
          '<div class="cw-months-photo w26-ph w26-ph--1" data-mo-photo' + photoStyle(firstMo.photo) + ' data-reveal></div>' +
          '<h3 class="w26-h w26-h--sm" data-mo-count data-reveal>' + fmtNum(firstMo.count) + ' mensagens</h3>' +
          '<p class="w26-body" data-mo-topic data-reveal="fade" style="margin-top:8px">Palavra: "' + esc(firstMo.topWord) + '" · ' + esc(firstMo.topTopic) + '</p>' +
          '</div>' +
          '<div class="cw-months-chips-wrap" data-no-pager-swipe><div class="w26-chips"><div class="w26-chips__row">' + chipsHtml + '</div></div></div>'
      });
    }

    // CHAPTER 6: CARTAS & PÔSTER FINAL (lime, track 5)
    // Slide 20: CardPack + TradingCard Stack
    var cardsHtml = (DATA.cards || [])
      .map(function (c, idx) {
        var nameWords = esc(c.name).split(' ');
        var backName = nameWords.slice(0, 2).join('<br>');
        var fs = c.name.length > 12 ? ' style="font-size:' + Math.max(28, Math.floor((60 * 10) / c.name.length)) + 'px;line-height:1.05"' : '';
        var phClass = 'w26-ph w26-ph--' + ((idx % 6) + 1);
        var spine =
          '<div class="w26-card__spine">' +
          '<span class="w26-card__disc"></span>' +
          '<span class="w26-card__lockup">' + esc(m.yearLabel) + ' <em>RECAP</em></span>' +
          '<span class="w26-card__role">' + esc(c.role) + '</span>' +
          '<span class="w26-card__score">' + esc(c.score) + '</span>' +
          '</div>';

        var frontStats = (c.frontStats || [])
          .map(function (s) {
            return '<div><dt>' + esc(s.label) + '</dt><dd>' + esc(s.value) + '</dd></div>';
          })
          .join('');
        var backStats = (c.backStats || [])
          .map(function (s) {
            return '<div><dt>' + esc(s.label) + '</dt><dd>' + esc(s.value) + '</dd></div>';
          })
          .join('');

        return (
          '<div class="w26-card" role="button" tabindex="0" aria-label="Carta ' + esc(c.name) + '">' +
          '<div class="w26-card__face">' +
          '<div class="w26-card__photo"><span class="' + phClass + '"' + photoStyle(c.photo) + '></span></div>' +
          spine +
          '<h3 class="w26-card__name"' + fs + '>' + esc(c.name) + '</h3>' +
          '<i class="w26-card__rule"></i>' +
          '<dl class="w26-card__stats">' + frontStats + '</dl>' +
          (idx === 0 ? '<i class="w26-card__glitter"></i>' : '') +
          '</div>' +
          '<div class="w26-card__face w26-card__face--back">' +
          spine +
          '<h3 class="w26-card__name"' + (c.name.length > 10 ? ' style="font-size:38px;line-height:40px"' : '') + '>' + backName + '</h3>' +
          '<i class="w26-card__rule"></i>' +
          '<dl class="w26-card__stats">' + backStats + '</dl>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    slides.push({
      theme: 'lime',
      chapter: 5,
      glows: true,
      grain: true,
      noPagerSwipe: true,
      timer: 2000,
      next: true,
      onMount: function (storyEl) {
        var pack = storyEl.querySelector('.w26-pack');
        var stackLayer = storyEl.querySelector('.cw-stack-layer');
        var packLayer = storyEl.querySelector('.cw-pack-layer');
        var scene = storyEl.querySelector('.w26-cardscene');
        var stackApi = W26.CardStack(scene, {});
        var ripped = false;

        function ripPack() {
          if (ripped) return;
          ripped = true;
          pack.classList.add('is-ripped');
          setTimeout(function () {
            packLayer.style.pointerEvents = 'none';
            stackLayer.classList.add('is-open');
          }, RM ? 50 : 980);
        }

        // Support both swipe on strip and tap
        var px0 = null;
        pack.addEventListener('pointerdown', function (e) {
          px0 = e.clientX;
        });
        pack.addEventListener('pointerup', function (e) {
          if (px0 == null) return;
          var dx = e.clientX - px0;
          px0 = null;
          if (Math.abs(dx) > 28) ripPack();
        });
        pack.addEventListener('click', ripPack);

        var resetBtn = storyEl.querySelector('[data-reset-cards]');
        if (resetBtn) {
          resetBtn.addEventListener('click', function () {
            stackApi.reset();
          });
        }
      },
      html:
        '<div class="w26-story__body">' +
        '<div class="cw-pack-stage" data-no-pager-swipe>' +
        '<div class="cw-pack-layer">' +
        '<div class="w26-pack" role="button" tabindex="0" aria-label="Abrir pacote de cartas">' +
        '<div class="w26-pack__strip"></div>' +
        '<div class="w26-pack__body">' +
        '<h3 class="w26-pack__title">' + (isCouple ? 'Nosso<br>Top 4<br>Cartas' : 'Nossas<br>Top 4<br>Cartas') + '</h3>' +
        '<span class="w26-pack__lockup">' + esc(m.yearLabel) + ' <em>RECAP</em></span>' +
        '<p class="w26-pack__caption">Card pack<span>#1-4</span></p>' +
        '</div>' +
        '</div>' +
        '<p class="w26-hint w26-hint--sm" style="margin-top:0">Toque ou arraste a fita para rasgar</p>' +
        '</div>' +
        '<div class="cw-stack-layer">' +
        '<div class="w26-cardscene w26-cardscene--stack">' +
        '<i class="w26-sparkle" style="left:-24px;top:140px;z-index:60"></i>' +
        '<i class="w26-sparkle" style="right:-26px;top:310px;z-index:60;transform:scale(0.7)"></i>' +
        cardsHtml +
        '</div>' +
        '<p class="cw-card-hint">Toque para girar · Arraste p/ esquerda para passar</p>' +
        '<button class="cw-text-btn" data-reset-cards style="margin-top:4px">Rever todas as cartas</button>' +
        '</div>' +
        '</div>' +
        '</div>'
    });

    // Slide 21: ShareCard Final + Exportar PNG 1080x1920
    var col1Items = DATA.topWords.slice(0, 5).map(function (w, i) {
      return '<li>' + (i + 1) + ' ' + esc(w.word) + '</li>';
    }).join('');
    var col2Source = DATA.topNicknames.length >= 3
      ? DATA.topNicknames.slice(0, 5).map(function (n) { return n.label; })
      : DATA.topTopics.slice(0, 5).map(function (tpItem) { return tpItem.label.split('&')[0].trim(); });
    var col2Title = DATA.topNicknames.length >= 3 ? 'Top Apelidos' : 'Top Assuntos';
    var col2Items = col2Source.map(function (txt, i) {
      return '<li>' + (i + 1) + ' ' + esc(txt) + '</li>';
    }).join('');

    var coverPhoto = DATA.mediaAssets.cover || gallery[0]?.src || null;

    slides.push({
      theme: 'coral',
      chapter: 5,
      glows: true,
      grain: true,
      noChrome: false,
      html:
        '<div class="w26-story__body cw-share-wrap" data-share-root>' +
        '<div class="w26-sharecard" id="cw-sharecard" data-theme="coral">' +
        '<canvas class="w26-sharecard__art" data-cw-shareart aria-hidden="true"></canvas>' +
        '<i class="w26-grain"></i>' +
        '<div class="w26-sharecard__photo w26-ph w26-ph--4"' + photoStyle(coverPhoto) + '></div>' +
        '<div class="w26-sharecard__cols">' +
        '<div><h4>Top Palavras</h4><ol>' + col1Items + '</ol></div>' +
        '<div><h4>' + esc(col2Title) + '</h4><ol>' + col2Items + '</ol></div>' +
        '</div>' +
        '<div class="w26-sharecard__stats">' +
        '<div><h4>Mensagens</h4><p class="w26-sharecard__big">' + fmtNum(t.messages) + '</p></div>' +
        '<div><h4>Dias Ativos</h4><p class="w26-sharecard__big">' + fmtNum(t.activeDays) + '</p></div>' +
        '</div>' +
        '<span class="w26-sharecard__foot"><span>' + esc(m.title) + ' · ' + esc(m.yearLabel) + '</span></span>' +
        '</div>' +
        '<div class="cw-theme-dots" aria-label="Escolher tema do pôster">' +
        '<button class="cw-theme-dot" data-pick-theme="lilac" style="background:var(--lilac)" aria-pressed="false" aria-label="Tema Lilás"></button>' +
        '<button class="cw-theme-dot" data-pick-theme="coral" style="background:var(--coral)" aria-pressed="true" aria-label="Tema Coral"></button>' +
        '<button class="cw-theme-dot" data-pick-theme="lime" style="background:var(--lime)" aria-pressed="false" aria-label="Tema Lima"></button>' +
        '</div>' +
        '<div class="cw-share-actions">' +
        '<button class="cw-btn-primary" id="cw-download-poster">Baixar pôster (PNG)</button>' +
        '<button class="cw-btn-secondary" id="cw-restart">Recomeçar</button>' +
        '</div>' +
        '</div>',
      onMount: function (storyEl) {
        var shareCard = storyEl.querySelector('#cw-sharecard');
        var artCanvas = storyEl.querySelector('[data-cw-shareart]');
        var shareArtInst = null;
        var currentTheme = 'coral';

        storyEl.__cwActivateShare = function () {
          if (!shareArtInst && artCanvas) {
            shareArtInst = W26.FieldArt(artCanvas, { kind: 'rings', res: 80 });
          }
        };
        storyEl.__cwDeactivateShare = function () {
          if (shareArtInst) {
            shareArtInst.stop();
            shareArtInst = null;
          }
        };

        var dots = storyEl.querySelectorAll('[data-pick-theme]');
        dots.forEach(function (btn) {
          btn.addEventListener('click', function () {
            currentTheme = btn.getAttribute('data-pick-theme');
            shareCard.setAttribute('data-theme', currentTheme);
            storyEl.setAttribute('data-theme', currentTheme);
            dots.forEach(function (d) {
              d.setAttribute('aria-pressed', d === btn ? 'true' : 'false');
            });
            if (shareArtInst) shareArtInst.redraw();
          });
        });

        var dlBtn = storyEl.querySelector('#cw-download-poster');
        if (dlBtn) {
          dlBtn.addEventListener('click', function () {
            exportShareCardPng(currentTheme, coverPhoto, col2Title, col2Source);
          });
        }
      }
    });

    return slides;
  }

  /* ---------- Interactive RankList Helper ---------- */
  function wireInteractiveRanklist(storyEl, onSelectRow) {
    var rows = storyEl.querySelectorAll('.w26-ranklist li');
    rows.forEach(function (li, idx) {
      li.addEventListener('click', function () {
        rows.forEach(function (other) {
          var isTarget = other === li;
          other.classList.toggle('is-active', isTarget);
          var eq = other.querySelector('.w26-eq');
          var svg = other.querySelector('.w26-ranklist__icon');
          if (isTarget && !eq) {
            if (svg) svg.remove();
            var eqSpan = document.createElement('span');
            eqSpan.className = 'w26-eq w26-eq--row';
            var hint = other.querySelector('.w26-ranklist__hint');
            other.insertBefore(eqSpan, hint);
            W26.Equalizer(eqSpan);
          } else if (!isTarget && eq) {
            eq.remove();
            var play = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            play.setAttribute('class', 'w26-ranklist__icon');
            play.setAttribute('viewBox', '0 0 15 17.3');
            play.innerHTML = '<path d="M0 0l15 8.65L0 17.3z"/>';
            var hint2 = other.querySelector('.w26-ranklist__hint');
            other.insertBefore(play, hint2);
          }
        });
        if (onSelectRow) onSelectRow(idx);
      });
    });
  }

  /* ---------- High-Res 1080x1920 ShareCard PNG Exporter ---------- */
  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) return resolve(null);
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function exportShareCardPng(themeName, coverPhoto, col2Title, col2List) {
    var THEMES = {
      lilac: { key: '#968ef1', r1: '#2b234b', r2: '#5138c7', r7: '#bdefe8' },
      coral: { key: '#eb7d81', r1: '#4f262a', r2: '#a03936', r7: '#4891ee' },
      lime: { key: '#c9f56c', r1: '#2c4423', r2: '#4e792a', r7: '#a1bcf8' }
    };
    var pal = THEMES[themeName] || THEMES.coral;
    var W = 1080;
    var H = 1920;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    loadImage(coverPhoto).then(function (img) {
      // Ground
      ctx.fillStyle = '#1c1c1c';
      ctx.fillRect(0, 0, W, H);

      // Soft rings aura top & bottom (matching W26 ShareCard art)
      var g1 = ctx.createRadialGradient(120, -140, 120, 120, -140, 980);
      g1.addColorStop(0, pal.r7);
      g1.addColorStop(0.45, pal.r2);
      g1.addColorStop(0.85, pal.r1);
      g1.addColorStop(1, 'rgba(28,28,28,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      var g2 = ctx.createRadialGradient(W + 80, H + 80, 80, W + 80, H + 80, 860);
      g2.addColorStop(0, pal.r7);
      g2.addColorStop(0.45, pal.r2);
      g2.addColorStop(0.9, 'rgba(28,28,28,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);

      // Middle clear ground band
      var mid = ctx.createLinearGradient(0, 560, 0, 1460);
      mid.addColorStop(0, 'rgba(28,28,28,0.35)');
      mid.addColorStop(0.25, 'rgba(28,28,28,0.88)');
      mid.addColorStop(0.75, 'rgba(28,28,28,0.88)');
      mid.addColorStop(1, 'rgba(28,28,28,0.35)');
      ctx.fillStyle = mid;
      ctx.fillRect(0, 560, W, 900);

      // Square photo (171.3 / 293.4 ratio -> ~630px square)
      var pSize = 630;
      var px = (W - pSize) / 2;
      var py = 165;
      if (img) {
        var scale = Math.max(pSize / img.width, pSize / img.height);
        var sw = img.width * scale;
        var sh = img.height * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(px, py, pSize, pSize);
        ctx.clip();
        ctx.drawImage(img, px + (pSize - sw) / 2, py + (pSize - sh) / 2, sw, sh);
        ctx.restore();
      } else {
        var ph = ctx.createLinearGradient(px, py, px + pSize, py + pSize);
        ph.addColorStop(0, pal.r2);
        ph.addColorStop(1, pal.r1);
        ctx.fillStyle = ph;
        ctx.fillRect(px, py, pSize, pSize);
      }

      ctx.fillStyle = pal.key;
      ctx.textAlign = 'left';

      // Columns
      var col1X = 82;
      var col2X = 568;
      var colY = 965;
      ctx.font = '400 46px Figtree, system-ui, sans-serif';
      ctx.fillText('Top Palavras', col1X, colY);
      ctx.fillText(col2Title, col2X, colY);

      ctx.font = '700 46px Figtree, system-ui, sans-serif';
      var words = DATA.topWords.slice(0, 5);
      for (var i = 0; i < 5; i++) {
        var y = colY + 72 + i * 58;
        if (words[i]) ctx.fillText((i + 1) + '  ' + words[i].word, col1X, y);
        if (col2List[i]) ctx.fillText((i + 1) + '  ' + col2List[i], col2X, y);
      }

      // Stats
      var statY = 1470;
      ctx.font = '400 46px Figtree, system-ui, sans-serif';
      ctx.fillText('Mensagens', col1X, statY);
      ctx.fillText('Dias Ativos', col2X, statY);

      ctx.font = '800 82px Archivo, Figtree, system-ui, sans-serif';
      ctx.fillText(fmtNum(DATA.totals.messages), col1X, statY + 96);
      ctx.fillText(fmtNum(DATA.totals.activeDays), col2X, statY + 96);

      // Footer
      ctx.beginPath();
      ctx.arc(col1X + 30, H - 84, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'right';
      ctx.font = '900 34px Archivo, system-ui, sans-serif';
      ctx.fillText((DATA.meta.title + ' · ' + DATA.meta.yearLabel).toUpperCase(), W - 82, H - 72);

      canvas.toBlob(function (blob) {
        if (!blob) return;
        var file = new File([blob], 'nosso-wrapped.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: DATA.meta.title }).catch(function () {
            triggerDownload(blob);
          });
        } else {
          triggerDownload(blob);
        }
      }, 'image/png');
    });
  }

  function triggerDownload(blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'nosso-wrapped.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
    showToast('Pôster PNG baixado!');
  }

  /* ---------- Mount Story Deck, Active-Only Lifecycle & Mobile Pager ---------- */
  function initApp() {
    setupViewportScale();

    var tracks = DATA.mediaAssets.tracks || [];
    var audioCtrl = null;
    var soundBtn = null;

    function selectRankTrack(rowIdx) {
      if (!audioCtrl || !tracks.length) return;
      var poolCount = tracks.length > 1 ? tracks.length - 1 : tracks.length;
      var targetIdx = rowIdx % poolCount;
      var isMuted = audioCtrl.playUserTrack(targetIdx);
      if (soundBtn) soundBtn.classList.toggle('is-muted', isMuted);
    }

    var specs = buildSlideSpecs(selectRankTrack);
    var slideEls = [];

    specs.forEach(function (spec, idx) {
      var sec = document.createElement('section');
      sec.className = 'w26-story' + (spec.extraClass ? ' ' + spec.extraClass : '');
      sec.setAttribute('data-theme', spec.theme || 'lilac');
      sec.setAttribute('data-chapter', String(spec.chapter || 0));

      var prefix = '';
      if (spec.glows) prefix += '<div class="w26-glows"></div>';
      if (spec.edgeglow) prefix += '<i class="w26-edgeglow"></i>';
      if (spec.art) prefix += '<canvas class="w26-story__art" data-kind="' + spec.art + '" aria-hidden="true"></canvas>';
      if (spec.portal) prefix += '<div class="w26-portal"></div>';
      if (spec.grain) prefix += '<i class="w26-grain"></i>';

      var suffix = '';
      if (spec.timer) suffix += '<div class="w26-timer" data-duration="' + spec.timer + '"></div>';
      if (spec.next) {
        suffix +=
          '<div class="w26-controls">' +
          '<div class="w26-next"><span class="w26-next__label">Próximo</span>' +
          '<button class="w26-iconbtn" aria-label="Próximo">' + W26.icons.down + '</button></div>' +
          '</div>';
      }

      sec.innerHTML = prefix + spec.html + suffix;
      pagerEl.appendChild(sec);
      slideEls.push(sec);

      sec.querySelectorAll('.w26-eq').forEach(function (eq) {
        W26.Equalizer(eq);
      });
      if (spec.onMount) spec.onMount(sec);
    });

    // Shared TopBar + Progress Bars
    var topBar = W26.TopBar();
    var backBtn = topBar.el.querySelector('[aria-label="Back"]');
    soundBtn = topBar.el.querySelector('[aria-label="Sound"]');
    soundBtn.classList.add('cw-sound-btn');
    backBtn.setAttribute('aria-label', 'Voltar');
    soundBtn.setAttribute('aria-label', 'Som');

    var progressBar = document.createElement('div');
    progressBar.className = 'cw-topbar-progress';
    for (var s = 0; s < specs.length; s++) {
      progressBar.appendChild(document.createElement('i'));
    }

    pagerEl.appendChild(topBar.el);
    pagerEl.appendChild(progressBar);

    audioCtrl = createAudioController(tracks, topBar.nowPlaying);
    if (!tracks.length) soundBtn.classList.add('is-muted');

    // Active-only background art & grain lifecycle (60fps mobile optimization)
    function activateVisuals(idx) {
      var el = slideEls[idx];
      var spec = specs[idx];
      if (!el) return;

      var artCanvas = el.querySelector('.w26-story__art[data-kind]');
      if (artCanvas && !el.__cwFieldArt) {
        el.__cwFieldArt = W26.FieldArt(artCanvas, { kind: artCanvas.getAttribute('data-kind'), res: 90 });
      }
      var grainEl = el.querySelector('.w26-grain');
      if (grainEl && !el.__cwGrain) {
        el.__cwGrain = W26.Grain(grainEl);
      }
      var streaksCanvas = el.querySelector('[data-cw-streaks]');
      if (streaksCanvas && !el.__cwStreaks) {
        el.__cwStreaks = W26.Streaks(streaksCanvas, { count: 24 });
      }
      if (spec.coverGrid && !el.__cwCoverGrid) {
        var cgEl = el.querySelector('[data-cw-covergrid]');
        var imgs = (DATA.mediaAssets.gallery || []).map(function (g) { return g.src; });
        var spread = [];
        if (imgs.length) {
          for (var r = 0; r < 11; r++) {
            for (var c = 0; c < 5; c++) {
              spread.push(imgs[(3 * c + r) % imgs.length]);
            }
          }
        }
        el.__cwCoverGrid = W26.CoverGrid(cgEl, { covers: spread });
      }
      if (el.__cwActivateShare) el.__cwActivateShare();
    }

    function deactivateVisuals(idx) {
      var el = slideEls[idx];
      if (!el) return;
      if (el.__cwFieldArt) { el.__cwFieldArt.stop(); el.__cwFieldArt = null; }
      if (el.__cwGrain) { el.__cwGrain.stop(); el.__cwGrain = null; }
      if (el.__cwStreaks) { el.__cwStreaks.stop(); el.__cwStreaks = null; }
      if (el.__cwCoverGrid) { el.__cwCoverGrid.stop(); el.__cwCoverGrid = null; }
      if (el.__cwDeactivateShare) el.__cwDeactivateShare();
    }

    // Mobile-hardened Pager
    var cur = -1;
    var lock = 0;

    function go(i) {
      i = Math.max(0, Math.min(slideEls.length - 1, i));
      if (i === cur) return;
      var prev = cur;
      cur = i;

      var spec = specs[i];
      rootEl.setAttribute('data-theme', spec.theme || 'lilac');
      topBar.el.style.display = spec.noChrome ? 'none' : '';
      progressBar.style.display = spec.noChrome ? 'none' : '';

      var progDots = progressBar.children;
      for (var k = 0; k < progDots.length; k++) {
        progDots[k].className = k < i ? 'is-past' : k === i ? 'is-now' : '';
      }

      slideEls.forEach(function (el, j) {
        el.classList.toggle('is-above', j < i);
        el.classList.toggle('is-below', j > i);
      });

      W26.rest(slideEls[i]);
      activateVisuals(i);

      if (i > 0) {
        audioCtrl.onChapterChange(getChapterTrackIndex(spec.chapter, tracks.length));
      } else {
        topBar.nowPlaying.close();
      }

      setTimeout(
        function () {
          if (cur !== i) return;
          W26.play(slideEls[i]);
          if (spec.onEnter) spec.onEnter(slideEls[i]);
          if (prev >= 0 && prev !== i) {
            W26.rest(slideEls[prev]);
            deactivateVisuals(prev);
          }
        },
        prev < 0 || RM ? 0 : 200
      );
    }

    function step(delta) {
      var now = Date.now();
      if (now - lock < 430) return;
      lock = now;
      go(cur + delta);
    }

    // Initial placement
    slideEls.forEach(function (el, j) {
      el.style.transition = 'none';
      el.classList.toggle('is-below', j > 0);
    });
    void pagerEl.offsetWidth;
    slideEls.forEach(function (el) {
      el.style.transition = '';
    });

    // Navigation bindings
    backBtn.addEventListener('click', function () {
      step(-1);
    });
    soundBtn.addEventListener('click', function () {
      var nowMuted = audioCtrl.toggleMute(getChapterTrackIndex(specs[cur].chapter, tracks.length));
      soundBtn.classList.toggle('is-muted', nowMuted);
    });

    pagerEl.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.w26-next')) {
        step(1);
      }
    });

    var startBtn = document.getElementById('cw-start-sound');
    var silentBtn = document.getElementById('cw-start-silent');
    if (startBtn) {
      startBtn.addEventListener('click', function () {
        var unmuted = audioCtrl.unlock(true, getChapterTrackIndex(specs[1].chapter, tracks.length));
        soundBtn.classList.toggle('is-muted', !unmuted);
        step(1);
      });
    }
    if (silentBtn) {
      silentBtn.addEventListener('click', function () {
        audioCtrl.unlock(false, 0);
        soundBtn.classList.add('is-muted');
        step(1);
      });
    }

    var restartBtn = document.getElementById('cw-restart');
    if (restartBtn) {
      restartBtn.addEventListener('click', function () {
        go(1);
      });
    }

    // Wheel & Keyboard
    pagerEl.addEventListener(
      'wheel',
      function (e) {
        if (cur === 0 && e.deltaY < 0) return;
        if (Math.abs(e.deltaY) < 14) return;
        e.preventDefault();
        step(e.deltaY > 0 ? 1 : -1);
      },
      { passive: false }
    );

    window.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        step(-1);
      }
    });

    // Mobile-hardened Vertical Touch/Pointer Swipe
    var pStartX = null;
    var pStartY = null;
    var pBlocked = false;

    pagerEl.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('button, a, [data-no-pager-swipe]')) {
        // Still allow vertical swipes outside horizontal interactive zones
        pBlocked = !!(e.target.closest && e.target.closest('[data-no-pager-swipe]'));
      } else {
        pBlocked = false;
      }
      pStartX = e.clientX;
      pStartY = e.clientY;
    });

    pagerEl.addEventListener('pointerup', function (e) {
      if (pStartY == null) return;
      var dx = e.clientX - pStartX;
      var dy = e.clientY - pStartY;
      pStartX = null;
      pStartY = null;

      if (pBlocked && Math.abs(dx) >= Math.abs(dy) * 0.85) return;
      if (Math.abs(dy) > 42 && Math.abs(dy) > Math.abs(dx) * 1.25) {
        if (cur === 0 && dy < 0) {
          audioCtrl.unlock(false, 0);
          soundBtn.classList.add('is-muted');
        }
        step(dy < 0 ? 1 : -1);
      }
    });

    go(0);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(initApp, initApp);
  } else {
    initApp();
  }
})();
