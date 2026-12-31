(function () {
  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var THEMES = ['light', 'dark', 'retro', 'marginalia'];
  var store = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var saved = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };

  /* ---- analytics: one helper, named events only (see README, "Website events") ----
     A no-op when PostHog isn't loaded (local preview, blockers), so nothing here can break the page. */
  var track = window.bwTrack = function (name, props) {
    if (window.posthog && window.posthog.capture) window.posthog.capture(name, props || {});
  };
  // every App Store button says where it sat; links without a tag are reported by their section
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="apps.apple.com"]');
    if (!a) return;
    var spot = a.getAttribute('data-placement') || ((a.closest('section, header, footer') || {}).id) || 'other';
    track('website_app_store_clicked', { placement: spot, theme: root.getAttribute('data-theme') });
  });
  // the Product Hunt badge (hero or footer)
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-ph]');
    if (a) track('website_producthunt_clicked', { placement: a.getAttribute('data-ph'), theme: root.getAttribute('data-theme') });
  });
  // printable reading log downloads
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-printable]');
    if (a) track('website_printable_downloaded', { size: a.getAttribute('data-printable') });
  });
  // which questions people open
  document.querySelectorAll('details').forEach(function (d, i) {
    d.addEventListener('toggle', function () { if (d.open) track('website_faq_opened', { question: i + 1 }); });
  });

  /* ---- screenshots follow the theme ---- */
  function srcset(img, theme) {
    return img.getAttribute('data-w').split(' ').map(function (w) {
      return '/assets/shots/' + theme + '/' + img.getAttribute('data-shot') + '-' + w + '.webp ' + w + 'w';
    }).join(', ');
  }
  function paintShots(theme, animate) {
    document.querySelectorAll('img[data-shot]').forEach(function (img) {
      // the hero ships with light/dark sources so it can load before this script; once the theme is known, the script owns it
      if (img.parentNode.tagName === 'PICTURE') img.parentNode.querySelectorAll('source').forEach(function (s) { s.remove(); });
      var next = srcset(img, theme);
      if (img.getAttribute('srcset') === next) return;
      if (!animate || reduce || !img.complete) { img.setAttribute('srcset', next); return; }
      img.classList.add('swapping');
      var pre = new Image(); pre.sizes = img.sizes; pre.srcset = next;
      var done = function () { img.setAttribute('srcset', next); img.classList.remove('swapping'); };
      (pre.decode ? pre.decode() : Promise.resolve()).then(done, done);
    });
    // the cropped phone screens of the home page (assets/screens/<theme>/<name>.webp)
    document.querySelectorAll('img[data-screen]').forEach(function (img) {
      var next = '/assets/screens/' + theme + '/' + img.getAttribute('data-screen') + '.webp';
      if (img.getAttribute('src') === next) return;
      if (!animate || reduce || !img.complete) { img.src = next; return; }
      img.classList.add('swapping');
      var pre = new Image(); pre.src = next;
      var done = function () { img.src = next; img.classList.remove('swapping'); };
      (pre.decode ? pre.decode() : Promise.resolve()).then(done, done);
    });
  }

  /* ---- one theme for the whole page ---- */
  var swatch = document.getElementById('theme-swatch');
  var desc = document.getElementById('look-desc');
  function setTheme(theme, opts) {
    opts = opts || {};
    root.setAttribute('data-theme', theme);
    swatch.className = 'swatch sw-' + theme;
    document.querySelectorAll('[data-set-theme]').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-set-theme') === theme)); });
    var picked = document.querySelector('.look[data-set-theme="' + theme + '"]');
    if (picked && desc) desc.textContent = picked.getAttribute('data-desc');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--paper').trim());
    paintShots(theme, opts.animate);
    if (opts.save) store('bw-theme', theme);
  }
  setTheme(root.getAttribute('data-theme'), {});
  // whatever changes the theme, the screenshots follow it, so a page can never show the app in the wrong look
  new MutationObserver(function () { paintShots(root.getAttribute('data-theme'), true); })
    .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  // until someone picks a look, follow the system's light or dark
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
    if (!saved('bw-theme')) setTheme(e.matches ? 'dark' : 'light', { animate: true });
  });
  document.querySelectorAll('[data-set-theme]').forEach(function (b) {
    b.addEventListener('click', function () {
      var from = root.getAttribute('data-theme'), to = b.getAttribute('data-set-theme');
      setTheme(to, { animate: true, save: true });
      if (from !== to) track('website_theme_changed', { theme: to, from: from, source: b.closest('.menu') ? 'nav' : 'section' });
      if (b.closest('.menu')) closeMenus(true);
    });
  });
  // the looks are a radio group: arrow keys move and choose
  var looks = Array.prototype.slice.call(document.querySelectorAll('.look'));
  looks.forEach(function (b, i) {
    b.addEventListener('keydown', function (e) {
      var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
      if (!d) return; e.preventDefault();
      var n = looks[(i + d + looks.length) % looks.length]; n.focus(); n.click();
    });
  });

  /* ---- nav menus ---- */
  var menus = [['theme-btn', 'theme-menu'], ['lang-btn', 'lang-menu']];
  function closeMenus(refocus) {
    menus.forEach(function (m) {
      var btn = document.getElementById(m[0]), menu = document.getElementById(m[1]);
      if (btn.getAttribute('aria-expanded') === 'true' && refocus) btn.focus();
      btn.setAttribute('aria-expanded', 'false'); menu.classList.remove('open');
    });
  }
  menus.forEach(function (m) {
    var btn = document.getElementById(m[0]), menu = document.getElementById(m[1]);
    var items = function () { return Array.prototype.slice.call(menu.querySelectorAll('button, a')); };
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = btn.getAttribute('aria-expanded') === 'true';
      closeMenus(false);
      if (!open) {
        btn.setAttribute('aria-expanded', 'true'); menu.classList.add('open');
        var cur = menu.querySelector('[aria-checked="true"], [aria-current="page"]') || items()[0];
        setTimeout(function () { cur.focus(); }, 30);
      }
    });
    menu.addEventListener('keydown', function (e) {
      var list = items(), i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
      if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
      if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
      if (e.key === 'Tab') closeMenus(false);
    });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.menu-wrap')) closeMenus(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenus(true); });
  document.querySelectorAll('#lang-menu a').forEach(function (a) {
    a.addEventListener('click', function () {
      store('bw-lang', a.getAttribute('hreflang'));
      track('website_language_changed', { to: a.getAttribute('hreflang'), from: root.lang });
    });
  });

  /* ---- nav tightens once the page moves; marks the section in view ---- */
  var nav = document.getElementById('nav');
  var lastY = window.scrollY;
  var onScroll = function () {
    var y = window.scrollY;
    nav.classList.toggle('compact', y > 40);
    // the phone link row steps aside while reading down and comes back on any scroll up
    if (y > 160 && y > lastY + 6) nav.classList.add('tuck');
    else if (y < lastY - 6 || y <= 160) nav.classList.remove('tuck');
    if (Math.abs(y - lastY) > 6) lastY = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  // a link to another page is "current" while you are on it (or inside it, for guides);
  // a link to a section of this page is current while that section fills the middle of the screen
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
  var here = location.pathname;
  var pageLinks = links.filter(function (a) { return a.hash === ''; });
  var sectionLinks = links.filter(function (a) { return a.hash !== '' && a.pathname === here; });
  pageLinks.forEach(function (a) { if (here.indexOf(a.pathname) === 0) a.setAttribute('aria-current', 'page'); });
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      sectionLinks.forEach(function (a) { a.setAttribute('aria-current', String(a.hash === '#' + e.target.id)); });
    });
  }, { rootMargin: '-50% 0px -50% 0px' });
  sectionLinks.forEach(function (a) { var s = document.getElementById(a.hash.slice(1)); if (s) spy.observe(s); });

  /* ---- reveal on scroll ---- */
  var reveal = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.reveal').forEach(function (el) { reveal.observe(el); });

  /* the reviews book on phones: a tap on the folded corner turns the page, as a swipe does */
  var corner = document.querySelector('.corner');
  if (corner) corner.addEventListener('click', function () {
    var book = corner.closest('.leaves');
    book.scrollTo({ left: book.scrollWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  /* ---- the hero: three moments of a reading day; the tabs swap the phone's screen and the cards around it ---- */
  var stage = document.querySelector('.hero-stage');
  if (stage) {
    var tabs = Array.prototype.slice.call(stage.querySelectorAll('[role="tab"]'));
    var shot = document.getElementById('journey-shot');
    var alts = shot.getAttribute('data-alts').split('|');
    var sets = stage.querySelectorAll('.moments');
    var show = function (i) {
      tabs.forEach(function (t, k) { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      sets.forEach(function (m, k) { m.hidden = k !== i; });
      shot.setAttribute('data-screen', tabs[i].getAttribute('data-screen'));
      shot.alt = alts[i];
      paintShots(root.getAttribute('data-theme'), false);
    };
    var pick = function (i) {
      if (tabs[i].getAttribute('aria-selected') === 'true') return;
      track('website_journey_tab', { tab: i });
      if (reduce) return show(i);
      stage.classList.add('swap');
      setTimeout(function () { show(i); stage.classList.remove('swap'); }, 200);
    };
    tabs.forEach(function (t, i) {
      t.tabIndex = i === 0 ? 0 : -1;
      t.addEventListener('click', function () { pick(i); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return; e.preventDefault();
        var n = (i + d + tabs.length) % tabs.length; tabs[n].focus(); pick(n);
      });
    });
  }

  /* ---- the library card: the format buttons reshape it, and the stamp lands again ---- */
  var libCard = document.querySelector('.checkout');
  var formats = Array.prototype.slice.call(document.querySelectorAll('[data-format]')).filter(function (b) { return b.tagName === 'BUTTON'; });
  formats.forEach(function (b, i) {
    b.addEventListener('click', function () {
      var f = b.getAttribute('data-format');
      if (libCard.getAttribute('data-format') === f) return;
      formats.forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); o.tabIndex = o === b ? 0 : -1; });
      libCard.setAttribute('data-format', f);
      track('website_card_format', { format: f });
      var stamp = libCard.querySelector('.stamp');
      if (!reduce && stamp.animate) stamp.animate([{ scale: 1.6, opacity: 0 }, { scale: 1, opacity: .9 }], { duration: 260, delay: 380, easing: 'cubic-bezier(.3, 1.6, .5, 1)', fill: 'backwards' });
    });
    b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1;
    b.addEventListener('keydown', function (e) {
      var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
      if (!d) return; e.preventDefault();
      var n = formats[(i + d + formats.length) % formats.length]; n.focus(); n.click();
    });
  });

  /* ---- the river of covers: a second copy makes the loop seamless ---- */
  var river = document.querySelector('.track');
  if (river) {
    Array.prototype.slice.call(river.children).forEach(function (img) { river.appendChild(img.cloneNode()); });
    river.classList.add('loop');
  }

  /* ---- the calendar tile: October in the page's language, laid out as in 2026 (no year shown, so it never ages), weeks from Monday ---- */
  var cal = document.getElementById('cal');
  if (cal) {
    var lang = root.lang || 'en';
    document.getElementById('cal-month').textContent = new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(2026, 9, 1));
    var day = new Intl.DateTimeFormat(lang, { weekday: 'narrow' });
    var html = '';
    for (var w = 0; w < 7; w++) html += '<i>' + day.format(new Date(2026, 9, 5 + w)) + '</i>';   // 5 October 2026 is a Monday
    html += '<span class="x"></span><span class="x"></span><span class="x"></span>';             // the 1st is a Thursday
    for (var d = 1; d <= 31; d++) {
      var cls = (d === 22 ? 't ' : '') + (d === 3 || d === 17 ? 'f' : d >= 5 && d <= 22 ? 'r' : '');
      html += '<span class="' + cls + '">' + d + '</span>';
    }
    cal.innerHTML = html;
  }

  /* ---- the Live Activity clock keeps running while the section is on screen ---- */
  var ticks = document.querySelectorAll('.tick-time');
  if (!reduce && ticks.length && document.querySelector('.lockscreen')) {
    var secs = 24 * 60 + 17, timer = null;
    var fmt = function (s) { return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && !timer) timer = setInterval(function () { secs++; ticks.forEach(function (t) { t.textContent = fmt(secs); }); }, 1000);
        if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; }
      });
    }).observe(document.querySelector('.lockscreen'));
  }

  /* ---- 11 November: Poland's Independence Day rosette above the page's headline, that day only (visitor's own date).
     ?nov11=1 shows it on any day, for review. */
  var holiday = document.getElementById('holiday');
  var now = new Date();
  if (holiday && ((now.getMonth() === 10 && now.getDate() === 11) || /[?&]nov11=1\b/.test(location.search))) {
    var top = document.querySelector('main > .hero, main > .page-head, main > article > .page-head');
    if (top) {
      var row = holiday.content.firstElementChild.cloneNode(true);
      var when = row.querySelector('.holiday-date');
      when.textContent = new Intl.DateTimeFormat(root.lang, { day: 'numeric', month: 'long' }).format(new Date(now.getFullYear(), 10, 11));
      when.setAttribute('datetime', now.getFullYear() + '-11-11');
      top.insertBefore(row, top.firstElementChild);
      var note = row.querySelector('.independence');
      note.classList.add('enter');
      requestAnimationFrame(function () { requestAnimationFrame(function () { note.classList.remove('enter'); }); });
      setTimeout(function () { note.classList.add('landed'); }, 900);
    }
  }

  /* ---- session replay, only with consent (README, "Session replay") ----
     Unanswered: the card asks once per visit, a few seconds in. Allow: storage and recording start now,
     and the snippet in the head starts recording on later visits. No thanks: never asked again.
     "Recording choices" in the footer reopens the card; saying no there stops recording and forgets the session. */
  var card = document.getElementById('consent');
  var choices = document.getElementById('replay-choices');
  var ph = function () { return window.posthog && window.posthog.__loaded ? window.posthog : null; };
  function openCard() {
    if (!card || !card.hidden) return;
    card.hidden = false; card.classList.add('enter');
    requestAnimationFrame(function () { requestAnimationFrame(function () { card.classList.remove('enter'); }); });
  }
  function closeCard() { if (card) card.hidden = true; }
  function answer(yes) {
    var was = saved('bw-replay');
    store('bw-replay', yes ? 'yes' : 'no');
    track('website_replay_consent', { choice: yes ? 'allow' : 'decline' });
    closeCard();
    var p = ph();
    if (yes && p) {
      p.set_config({ persistence: 'localStorage+cookie' });
      p.register({ replay: 'on' });
      p.startSessionRecording();
    } else if (!yes && was === 'yes') {
      // forget the session: stop recording, stop PostHog writing, and reload; the head snippet then
      // clears whatever PostHog stored before it starts again, cookieless
      if (p) { p.stopSessionRecording(); p.set_config({ persistence: 'memory' }); }
      location.reload();
    }
  }
  if (card) {
    card.querySelectorAll('[data-replay]').forEach(function (b) {
      b.addEventListener('click', function () { answer(b.getAttribute('data-replay') === 'yes'); });
    });
    card.addEventListener('keydown', function (e) { if (e.key === 'Escape') { answer(false); if (choices) choices.focus(); } });
    if (choices) choices.addEventListener('click', function () { openCard(); card.querySelector('.consent-allow').focus(); });
    // ask only where analytics actually runs, and only someone who hasn't answered
    if (!saved('bw-replay') && (location.hostname === 'ilovebookworm.com' || /[?&]ph=1\b/.test(location.search))) {
      var asked = false, ask = function () { if (asked) return; asked = true; window.removeEventListener('scroll', onFirstScroll); openCard(); };
      var onFirstScroll = function () { if (window.scrollY > 200) ask(); };
      setTimeout(ask, 6000);
      window.addEventListener('scroll', onFirstScroll, { passive: true });
    }
  }
})();
