(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }

  /* ================= saved state ================= */
  var KEY = 'gta6-hub';
  var S = { cash: 0, m: {}, regions: [], sound: true, quizBest: 0 };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) for (var k in saved) S[k] = saved[k]; } catch (e) {}
  function save(quiet) {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    if (!quiet) document.dispatchEvent(new Event('gta6:changed'));
  }

  /* ================= sound (synthesised, no game audio) ================= */
  var AC = null;
  function audio() {
    if (!S.sound) return null;
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(freq, dur, type, vol, when) {
    var a = audio(); if (!a) return;
    var t = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  var lastTick = 0;
  var sfx = {
    tick: function () { if (!AC) return; var n = Date.now(); if (n - lastTick < 70) return; lastTick = n; tone(1800, 0.03, 'square', 0.012); },
    select: function () { tone(880, 0.07, 'triangle', 0.05); tone(1320, 0.09, 'triangle', 0.04, 0.05); },
    cash: function () { tone(1568, 0.06, 'square', 0.03); tone(2093, 0.12, 'square', 0.03, 0.06); },
    wrong: function () { tone(180, 0.25, 'sawtooth', 0.05); },
    passed: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.5, 'triangle', 0.06, i * 0.12); }); tone(1568, 0.9, 'sine', 0.04, 0.5); },
    start: function () {
      var a = audio(); if (!a) return;
      var t = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(80, t); o.frequency.exponentialRampToValueAtTime(640, t + 0.9);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 1.05);
    }
  };
  var soundBtn = $('#soundBtn');
  function paintSound() { soundBtn.setAttribute('aria-pressed', S.sound ? 'true' : 'false'); soundBtn.setAttribute('aria-label', S.sound ? 'Sound effects on' : 'Sound effects off'); }
  soundBtn.addEventListener('click', function () { S.sound = !S.sound; save(); paintSound(); if (S.sound) sfx.select(); });
  paintSound();

  /* ================= toast ================= */
  var toastEl = $('#toast'), toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  /* ================= title screen + loading screen ================= */
  var boot = $('#boot');
  var tips = [
    'Tip: Complete missions on this site to earn cash and raise your wanted level.',
    'Tip: Visit all six regions of Leonida to pass the "Road Trip" mission.',
    'Tip: Score 8 or more in GTA trivia to pass "Quiz Master".',
    'Tip: Your 100% tracker saves on this device, so come back after every session.',
    'Tip: Add this site to your home screen to open it like an app.',
    'Tip: Grassrivers is Leonida\'s wetlands. Watch out for gators.'
  ];
  var arts = ['rz1B4B2yBZY', 'VQRLujxTm3c', 'QdBZY2fkU-0'];
  function endBoot() {
    root.classList.remove('booting'); root.classList.add('booted');
    try { sessionStorage.setItem('gta6-booted', '1'); } catch (e) {}
    if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
  }
  if (!boot || root.classList.contains('booted') || reduce) {
    endBoot();
  } else {
    root.classList.add('booting');
    var titleImgs = $$('#bootTitle .boot-art img'), ti = 0;
    var titleTimer = setInterval(function () {
      titleImgs[ti].classList.remove('on'); ti = (ti + 1) % titleImgs.length; titleImgs[ti].classList.add('on');
    }, 4000);
    var started = false;
    var startGame = function (e) {
      if (started) return;
      if (e && e.type === 'keydown' && (e.key === 'Tab' || e.key === 'Shift')) return;
      started = true; clearInterval(titleTimer);
      sfx.start();
      $('#bootTitle').hidden = true;
      var load = $('#bootLoad'); load.hidden = false;
      $('#loadArt').src = 'https://i.ytimg.com/vi/' + arts[Math.floor(Math.random() * arts.length)] + '/maxresdefault.jpg';
      $('#loadTip').textContent = tips[Math.floor(Math.random() * tips.length)];
      var p = 0, lbar = $('#loadBar');
      var iv = setInterval(function () {
        p = Math.min(100, p + 4 + Math.random() * 9); lbar.style.width = p + '%';
        if (p >= 100) {
          clearInterval(iv);
          setTimeout(function () { boot.classList.add('leaving'); setTimeout(endBoot, 700); }, 250);
        }
      }, 120);
      document.removeEventListener('keydown', startGame);
    };
    $('#pressStart').addEventListener('click', startGame);
    $('#bootTitle').addEventListener('click', startGame);
    document.addEventListener('keydown', startGame);
    setTimeout(function () { try { $('#pressStart').focus({ preventScroll: true }); } catch (e) {} }, 100);
  }

  /* ================= top bar, hero, clock ================= */
  var bar = $('#topbar');
  function onScroll() { bar.classList.toggle('solid', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  var slides = $$('.hero-slide'), dots = $$('#heroDots i'), cur = 0;
  if (!reduce && slides.length > 1) {
    setInterval(function () {
      slides[cur].classList.remove('is-on'); if (dots[cur]) dots[cur].classList.remove('on');
      cur = (cur + 1) % slides.length;
      slides[cur].classList.add('is-on'); if (dots[cur]) dots[cur].classList.add('on');
    }, 7000);
  }
  var launch = new Date(2026, 10, 19);
  var days = Math.floor((Date.now() - launch.getTime()) / 864e5);
  $('#days').textContent = days >= 0 ? days.toLocaleString() : 'Soon';
  function tick() {
    var now = new Date();
    $('#vcTime').textContent = now.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
    var h = +now.toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }) % 24;
    $('#vcIcon').textContent = h >= 6 && h < 18 ? '☀' : '☾';
  }
  tick(); setInterval(tick, 30000);
  $('#yr').textContent = new Date().getFullYear();

  /* ================= HUD: cash + wanted stars ================= */
  var cashEl = $('#cash'), shown = S.cash, cashAnim;
  cashEl.textContent = money(shown);
  function paintCash() {
    cancelAnimationFrame(cashAnim);
    var from = shown, to = S.cash, t0 = performance.now();
    cashEl.classList.remove('bump'); void cashEl.offsetWidth; cashEl.classList.add('bump');
    (function step(t) {
      var k = Math.min(1, Math.max(0, (t - t0) / 700)); shown = from + (to - from) * (1 - Math.pow(1 - k, 3));
      cashEl.textContent = money(shown); if (k < 1) cashAnim = requestAnimationFrame(step);
    })(t0);
  }
  function addCash(n, x, y) {
    S.cash += n; save(); paintCash();
    if (x != null) {
      var p = document.createElement('div'); p.className = 'cash-pop'; p.textContent = '+' + money(n);
      p.style.left = x + 'px'; p.style.top = (y - 20) + 'px';
      document.body.appendChild(p); setTimeout(function () { p.remove(); }, 1000);
    }
  }
  var starSvg = '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/></svg>';
  var hudStars = $('#hudStars'); hudStars.innerHTML = new Array(6).join(starSvg);

  /* ================= missions ================= */
  var missions = [
    { id: 'join', n: 'New Identity', d: 'Get your Leonida license: create a free account.', pay: 2500, go: '#account' },
    { id: 'watch', n: 'The Reveal', d: 'Play any official trailer.', pay: 1000, go: '#trailers' },
    { id: 'roadtrip', n: 'Road Trip', d: 'Visit all six regions of Leonida.', pay: 2500, go: '#map' },
    { id: 'crew', n: 'Meet the Crew', d: 'Find Lucia and Jason.', pay: 500, go: '#crew' },
    { id: 'quiz', n: 'Quiz Master', d: 'Score 8 or more in GTA trivia.', pay: 5000, go: '#quiz' },
    { id: 'wanted', n: 'Most Wanted', d: 'Tick 5 goals in the 100% tracker.', pay: 2000, go: '#tracker' },
    { id: 'history', n: 'History Buff', d: 'Scroll through the GTA timeline.', pay: 500, go: '#history' },
    { id: 'share', n: 'Spread the Word', d: 'Share or copy this site\'s link.', pay: 1000, go: '#shareFoot' }
  ];
  var mList = $('#missionList');
  function paintMissions() {
    var done = missions.filter(function (m) { return S.m[m.id]; }).length;
    mList.innerHTML = missions.map(function (m, i) {
      var d = !!S.m[m.id];
      return '<li class="mission' + (d ? ' done' : '') + '"><span class="m-blip">' + (d ? '✓' : i + 1) + '</span>' +
        '<div><h4>' + esc(m.n) + '</h4><p>' + esc(m.d) + (d ? '' : ' <a href="' + m.go + '">Go →</a>') + '</p></div>' +
        '<span class="m-pay">' + money(m.pay) + '</span></li>';
    }).join('');
    $('#mCount').textContent = done + '/' + missions.length;
    $('#mBar').style.width = (done / missions.length * 100) + '%';
    $('#mNote').textContent = done === missions.length ? 'All missions passed. You\'re Leonida\'s most wanted.' :
      done ? (missions.length - done) + ' to go. Keep exploring.' : 'Pick any mission to start.';
    var lvl = Math.round(done / missions.length * 5);
    $$('svg', hudStars).forEach(function (s, i) { s.classList.toggle('lit', i < lvl); });
    hudStars.setAttribute('aria-label', 'Wanted level ' + lvl + ' of 5');
  }
  var queue = [], showing = false, passedEl = $('#passed');
  function showNext() {
    if (showing || !queue.length) return;
    showing = true; var m = queue.shift();
    $('#passedName').textContent = m.n; $('#passedCash').textContent = '+' + money(m.pay);
    passedEl.classList.remove('show'); void passedEl.offsetWidth; passedEl.classList.add('show');
    sfx.passed();
    hudStars.classList.remove('flash'); void hudStars.offsetWidth; hudStars.classList.add('flash');
    setTimeout(function () { showing = false; passedEl.classList.remove('show'); showNext(); }, 3300);
  }
  function celebrate(id) {
    var m = missions.filter(function (x) { return x.id === id; })[0]; if (!m) return;
    queue.push(m); showNext();
  }
  function complete(id) {
    if (id === 'join') return; // only the server can award this one
    if (S.m[id]) return;
    var m = missions.filter(function (x) { return x.id === id; })[0]; if (!m) return;
    S.m[id] = true; addCash(m.pay); paintMissions();
    queue.push(m); showNext();
  }
  paintMissions();

  /* ================= game-style hover + click effects ================= */
  if (finePointer) {
    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest('.btn, .reel-item, .region-tabs button, .q-opt, .desk-nav a, .link-card, .icon-btn, .ph-btn, .app-tile, .opt, .chip-tab');
      if (t && !t.contains(e.relatedTarget)) sfx.tick();
      var c = e.target.closest('.reel-item, .link-card, .person, .region-card, .era, .mission');
      if (c && !c.contains(e.relatedTarget) && !reduce) {
        var r = c.getBoundingClientRect(), p = document.createElement('span');
        p.className = 'ping'; p.style.left = (e.clientX - r.left) + 'px'; p.style.top = (e.clientY - r.top) + 'px';
        c.appendChild(p); setTimeout(function () { p.remove(); }, 900);
      }
    });
    if (!reduce) $$('.tilt').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'perspective(900px) rotateY(' + (x * 8) + 'deg) rotateX(' + (-y * 8) + 'deg) scale(1.01)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }
  // button presses pay out a little, like picking up cash
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.btn, .reel-item, .region-tabs button');
    if (!b || b.id === 'reset' || b.id === 'resetYes') return;
    sfx.cash(); addCash(10, e.clientX || window.innerWidth / 2, e.clientY || 80);
  });

  /* ================= trailers ================= */
  var player = $('#player');
  function play(id, title) {
    player.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + id +
      '?autoplay=1&rel=0&playsinline=1&modestbranding=1" title="' + esc(title) +
      '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    complete('watch');
  }
  player.addEventListener('click', function (e) {
    var b = e.target.closest('.yt'); if (b) { sfx.select(); play(b.dataset.id, $('#pmTitle').textContent); }
  });
  $$('.reel-item').forEach(function (it) {
    it.addEventListener('click', function () {
      $$('.reel-item').forEach(function (x) { x.classList.toggle('is-on', x === it); });
      $('#pmTag').textContent = it.dataset.tag;
      $('#pmTitle').textContent = it.dataset.title;
      $('#pmDesc').textContent = it.dataset.desc;
      $('#pmYt').href = 'https://www.youtube.com/watch?v=' + it.dataset.id;
      play(it.dataset.id, it.dataset.title);
      player.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    });
  });

  /* ================= regions ================= */
  var regions = [
    { k: 'vice', n: 'Vice City', t: 'The neon metropolis', img: 'rz1B4B2yBZY', pos: '50% 50%', z: 1.05,
      d: "Art-deco hotels, beach clubs, yacht money and nightlife that never clocks off. Ground zero for Lucia and Jason's story.",
      f: [['Vibe', 'Glamour & excess'], ['Known for', 'Beaches, clubs, yachts']] },
    { k: 'keys', n: 'Leonida Keys', t: 'Island chain', img: 'QdBZY2fkU-0', pos: '30% 50%', z: 1.05,
      d: "A string of islands joined by long bridges over turquoise water. Fishing towns, smugglers, and Jason's home turf.",
      f: [['Vibe', 'Laid-back, shady'], ['Known for', 'Bridges, boats, smuggling']] },
    { k: 'grass', n: 'Grassrivers', t: 'The wetlands', img: 'VQRLujxTm3c', pos: '50% 60%', z: 1.05,
      d: "Leonida's answer to the Everglades. Airboats, alligators and things people would rather stayed buried.",
      f: [['Vibe', 'Wild & humid'], ['Known for', 'Airboats, gators']] },
    { k: 'gell', n: 'Port Gellhorn', t: 'Gulf coast port', img: 'QdBZY2fkU-0', pos: '80% 40%', z: 1.35,
      d: 'A faded seaside town with an industrial port and plenty of people who stopped asking questions.',
      f: [['Vibe', 'Rust & neon motels'], ['Known for', 'Docks, industry']] },
    { k: 'ambro', n: 'Ambrosia', t: 'Sugar country', img: 'VQRLujxTm3c', pos: '20% 70%', z: 1.35,
      d: 'Small-town Leonida built around a sugar refinery, biker clubs and long backroads.',
      f: [['Vibe', 'Small town, big trouble'], ['Known for', 'Refinery, bikers']] },
    { k: 'kalaga', n: 'Mount Kalaga', t: 'National park', img: 'rz1B4B2yBZY', pos: '90% 30%', z: 1.35,
      d: 'Forests, trails and rivers in the north. The quietest place in the state, until you show up.',
      f: [['Vibe', 'Remote & green'], ['Known for', 'Trails, wildlife']] }
  ];
  var tabs = $('#regionTabs'), card = $('#regionCard');
  regions.forEach(function (r, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'tab-' + r.k; b.textContent = r.n;
    b.addEventListener('click', function () { showRegion(i, true); });
    tabs.appendChild(b);
  });
  var curRegion = 0;
  function showRegion(i, byUser) {
    var r = regions[i]; curRegion = i;
    if (byUser) {
      sfx.select();
      if (S.regions.indexOf(r.k) < 0) { S.regions.push(r.k); save(); }
      if (S.regions.length >= regions.length) complete('roadtrip');
    }
    $$('button', tabs).forEach(function (b, j) {
      b.setAttribute('aria-selected', j === i ? 'true' : 'false');
      b.classList.toggle('visited', S.regions.indexOf(regions[j].k) > -1);
    });
    card.innerHTML =
      '<div class="bg"><img src="https://i.ytimg.com/vi/' + r.img + '/maxresdefault.jpg" alt="" style="object-position:' + r.pos + ';transform:scale(' + r.z + ')"></div>' +
      '<div class="region-body"><div><span class="kicker hot">' + esc(r.t) + ' · ' + S.regions.length + '/6 visited</span><h3>' + esc(r.n) + '</h3><p>' + esc(r.d) + '</p></div>' +
      '<dl class="facts">' + r.f.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl></div>';
  }
  showRegion(0, false);

  /* ================= GTA trivia ================= */
  var bank = [
    ['Which fictional state is GTA VI set in?', 'Leonida', ['San Andreas', 'Liberty State', 'Lone Star']],
    ['Who are GTA VI\'s two protagonists?', 'Lucia & Jason', ['Michael & Trevor', 'Niko & Roman', 'Tommy & Lance']],
    ['When did GTA VI launch?', '19 November 2026', ['26 May 2026', 'Fall 2025', '17 September 2013']],
    ['Which classic city returns in GTA VI?', 'Vice City', ['Liberty City', 'Los Santos', 'San Fierro']],
    ['Who is the protagonist of GTA: Vice City (2002)?', 'Tommy Vercetti', ['Carl Johnson', 'Claude', 'Niko Bellic']],
    ['Who is the protagonist of GTA: San Andreas?', 'Carl "CJ" Johnson', ['Tommy Vercetti', 'Franklin Clinton', 'Toni Cipriani']],
    ['Which trio leads GTA V?', 'Michael, Franklin & Trevor', ['Niko, Luis & Johnny', 'CJ, Sweet & Ryder', 'Tommy, Lance & Ken']],
    ['Who is the protagonist of GTA IV?', 'Niko Bellic', ['Roman Bellic', 'Claude', 'Victor Vance']],
    ['In which year was GTA III released?', '2001', ['1997', '1999', '2004']],
    ['What is the main city in GTA V?', 'Los Santos', ['Vice City', 'Liberty City', 'Las Venturas']],
    ['Which decade is GTA: Vice City set in?', 'The 1980s', ['The 1970s', 'The 1990s', 'The 2000s']],
    ['What is Leonida\'s swampy wetlands region called?', 'Grassrivers', ['Ambrosia', 'Port Gellhorn', 'Mount Kalaga']],
    ['Which consoles did GTA VI launch on?', 'PS5 & Xbox Series X|S', ['PS4 & Xbox One', 'PS5, Xbox & PC', 'Nintendo Switch 2']],
    ['What is Leonida\'s island chain called?', 'Leonida Keys', ['Vice Keys', 'Gulf Islands', 'Sunshine Keys']],
    ['Which city is GTA IV set in?', 'Liberty City', ['Vice City', 'Los Santos', 'San Fierro']]
  ];
  var quizBox = $('#quizBox'), qs = [], qi = 0, score = 0;
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function quizStart() { qs = shuffle(bank).slice(0, 10); qi = 0; score = 0; quizRender(); }
  function quizIntro() {
    quizBox.innerHTML = '<div class="q-end"><b>10</b><h3>Questions. One shot at "Quiz Master".</h3>' +
      '<p>' + (S.quizBest ? 'Your best: ' + S.quizBest + '/10' : 'Every right answer pays $100.') + '</p>' +
      '<button class="btn btn-hot" id="qGo" type="button">Start trivia</button></div>';
    $('#qGo').addEventListener('click', quizStart);
  }
  function quizRender() {
    var q = qs[qi], opts = shuffle([q[1]].concat(q[2]));
    quizBox.innerHTML = '<div class="q-top"><span>Question ' + (qi + 1) + ' of 10</span><span>Score ' + score + '</span></div>' +
      '<div class="q-prog"><i style="width:' + (qi / 10 * 100) + '%"></i></div><h3>' + esc(q[0]) + '</h3>' +
      '<div class="q-opts">' + opts.map(function (o) { return '<button class="q-opt" type="button">' + esc(o) + '</button>'; }).join('') + '</div>';
    $$('.q-opt', quizBox).forEach(function (b) {
      b.addEventListener('click', function (e) {
        var ok = b.textContent === q[1];
        $$('.q-opt', quizBox).forEach(function (x) { x.disabled = true; if (x.textContent === q[1]) x.classList.add('right'); });
        if (ok) { score++; sfx.cash(); addCash(100, e.clientX, e.clientY); } else { b.classList.add('wrong'); sfx.wrong(); }
        setTimeout(function () { qi++; if (qi < 10) quizRender(); else quizEnd(); }, ok ? 700 : 1300);
      });
    });
  }
  function quizEnd() {
    if (score > (S.quizBest || 0)) { S.quizBest = score; save(); }
    var pass = score >= 8, wasted = score < 5;
    quizBox.innerHTML = '<div class="q-end"><b class="' + (wasted ? 'wasted' : '') + '">' + (wasted ? 'WASTED' : score + '/10') + '</b>' +
      '<h3>' + (pass ? 'Quiz Master. Rockstar would be proud.' : wasted ? score + '/10. Respawn and try again.' : score + '/10. So close. You need 8 to pass.') + '</h3>' +
      '<p>Best score: ' + S.quizBest + '/10</p><button class="btn btn-hot" id="qAgain" type="button">Play again</button></div>';
    $('#qAgain').addEventListener('click', quizStart);
    if (pass) complete('quiz');
  }
  quizIntro();

  /* ================= 100% tracker ================= */
  var items = [
    ['Finish the main story', 'Story'], ['Play as both Lucia and Jason', 'Story'],
    ['Visit all six regions', 'Explore'], ['Ride an airboat through Grassrivers', 'Explore'],
    ['Cross every bridge in the Keys', 'Explore'], ['Hike to the top of Mount Kalaga', 'Explore'],
    ['Pull off a heist without a wanted star', 'Crime'], ['Escape a 5-star chase', 'Crime'],
    ['Buy a property in Vice City', 'Life'], ['Go viral on in-game social media', 'Life'],
    ['Win a street race', 'Driving'], ['Own a boat and a supercar', 'Driving'],
    ['Take a photo-mode shot at sunset', 'Photo'], ['Catch a gator on camera', 'Photo']
  ];
  var TKEY = 'gta6-hub-100', done = [];
  try { done = JSON.parse(localStorage.getItem(TKEY) || localStorage.getItem('leonida-nights-100') || '[]'); } catch (e) { done = []; }
  var list = $('#checks'), starsEl = $('#stars'), filter = $('#filter');
  starsEl.innerHTML = new Array(6).join(starSvg);
  var cats = [];
  items.forEach(function (it, i) {
    if (cats.indexOf(it[1]) < 0) cats.push(it[1]);
    var li = document.createElement('li'); li.dataset.cat = it[1];
    li.innerHTML = '<label for="c' + i + '"><input type="checkbox" id="c' + i + '"' + (done.indexOf(i) > -1 ? ' checked' : '') +
      '><span><span class="t">' + esc(it[0]) + '</span><span class="g">' + esc(it[1]) + '</span></span></label>';
    list.appendChild(li);
  });
  cats.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; filter.appendChild(o); });
  filter.addEventListener('change', function () {
    $$('li', list).forEach(function (li) { li.hidden = filter.value !== 'all' && li.dataset.cat !== filter.value; });
  });
  var heat = ['Clean record', 'Someone noticed', 'Cops are curious', 'Helicopters inbound', 'SWAT on the bridge', 'Most wanted in Leonida'];
  var lastLvl = -1;
  function update(fromUser) {
    done = items.map(function (_, i) { return i; }).filter(function (i) { return $('#c' + i).checked; });
    var p = Math.round(done.length / items.length * 100);
    var lvl = Math.round(done.length / items.length * 5);
    $('#pct').textContent = p + '%';
    $('#ringFg').style.strokeDashoffset = (326.7 * (1 - p / 100)).toFixed(1);
    $$('svg', starsEl).forEach(function (s, i) { s.classList.toggle('lit', i < lvl); });
    $('#heat').textContent = 'Wanted level ' + lvl + ' · ' + heat[lvl];
    if (fromUser && lvl > lastLvl) sfx.select();
    if (fromUser && p === 100) toast('100% complete. Leonida is yours.');
    if (fromUser && done.length >= 5) complete('wanted');
    lastLvl = lvl;
    try { localStorage.setItem(TKEY, JSON.stringify(done)); } catch (e) {}
    if (fromUser) document.dispatchEvent(new Event('gta6:changed'));
  }
  list.addEventListener('change', function () { update(true); });
  var rc = $('#resetConfirm');
  $('#reset').addEventListener('click', function () { rc.hidden = false; });
  $('#resetNo').addEventListener('click', function () { rc.hidden = true; });
  $('#resetYes').addEventListener('click', function () {
    $$('input', list).forEach(function (c) { c.checked = false; }); rc.hidden = true; update(false); toast('Progress cleared');
  });
  update(false);

  /* ================= share ================= */
  var shareData = { title: 'GTA VI Fan Hub', text: 'GTA VI trailers, Leonida guide, missions, trivia and a 100% tracker', url: location.href.split('#')[0] };
  function copy() {
    var ok = function () { toast('Link copied'); complete('share'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareData.url).then(ok, function () { window.prompt('Copy this link:', shareData.url); complete('share'); });
    } else { window.prompt('Copy this link:', shareData.url); complete('share'); }
  }
  function share() {
    if (navigator.share) navigator.share(shareData).then(function () { complete('share'); }, function () {});
    else copy();
  }
  $('#shareTop').addEventListener('click', share);
  $('#shareFoot').addEventListener('click', share);
  $('#copyLink').addEventListener('click', copy);

  /* ================= bridge for the account layer (js/account.js) ================= */
  window.GTA6 = {
    sfx: sfx,
    toast: toast,
    money: money,
    celebrate: celebrate,
    starSvg: starSvg,
    state: function () {
      return { cash: S.cash, progress: { m: Object.assign({}, S.m), regions: S.regions.slice(), tracker: done.slice(), quizBest: S.quizBest || 0 } };
    },
    apply: function (remote) {
      var p = remote.progress || {};
      S.cash = Number(remote.cash) || 0;
      S.m = Object.assign({}, p.m || {});
      S.regions = (p.regions || []).slice();
      S.quizBest = p.quizBest || 0;
      save(true); paintCash(); paintMissions(); showRegion(curRegion, false);
      var t = p.tracker || [];
      items.forEach(function (_, i) { $('#c' + i).checked = t.indexOf(i) > -1; });
      update(false);
      if ($('#qGo')) quizIntro();
    },
    resetLocal: function () {
      try { localStorage.removeItem(KEY); localStorage.removeItem(TKEY); } catch (e) {}
    }
  };

  /* ================= scroll: active nav, section missions, reveal ================= */
  var navLinks = $$('.desk-nav a, .tabbar a');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id); });
        if (root.classList.contains('booted')) {
          if (en.target.id === 'crew') complete('crew');
          if (en.target.id === 'history') complete('history');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main .sec').forEach(function (s) { io.observe(s); });

    if (!reduce) {
      var rv = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.remove('pre'); rv.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -8% 0px' });
      $$('.sec-head, .player, .reel, .regions, .person, .tracker, .era, .timeline li, .link-card, .mission-wrap, .quiz, .creator').forEach(function (el) {
        var r = el.getBoundingClientRect();
        el.classList.add('reveal');
        if (r.top > window.innerHeight) { el.classList.add('pre'); rv.observe(el); }
      });
    }
  }
})();
