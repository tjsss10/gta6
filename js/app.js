(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- intro: once per session ---------- */
  try {
    if (sessionStorage.getItem('ln-intro')) document.documentElement.classList.add('no-intro');
    sessionStorage.setItem('ln-intro', '1');
  } catch (e) {}
  var intro = document.getElementById('intro');
  if (intro) setTimeout(function () { intro.remove(); }, 2000);

  /* ---------- Vice City clock (Miami time) ---------- */
  function tick() {
    var now = new Date();
    var t = now.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
    var h = +now.toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }) % 24;
    $('#vcTime').textContent = t;
    $('#vcIcon').textContent = h >= 6 && h < 18 ? '☀' : '☾';
  }
  tick(); setInterval(tick, 30000);
  $('#yr').textContent = new Date().getFullYear();

  /* ---------- toast ---------- */
  var toastEl = $('#toast'), toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }

  /* ---------- top bar ---------- */
  var bar = $('#topbar');
  function onScroll() { bar.classList.toggle('solid', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- hero slideshow ---------- */
  var slides = $$('.hero-slide'), dots = $$('#heroDots i'), cur = 0;
  if (!reduce && slides.length > 1) {
    setInterval(function () {
      slides[cur].classList.remove('is-on'); dots[cur] && dots[cur].classList.remove('on');
      cur = (cur + 1) % slides.length;
      slides[cur].classList.add('is-on'); dots[cur] && dots[cur].classList.add('on');
    }, 7000);
  }

  /* ---------- days since launch ---------- */
  var launch = new Date(2026, 10, 19);
  var days = Math.floor((Date.now() - launch.getTime()) / 864e5);
  $('#days').textContent = days >= 0 ? days.toLocaleString() : 'Soon';

  /* ---------- trailers ---------- */
  var player = $('#player');
  function facade(id, title) {
    player.innerHTML =
      '<button class="yt" type="button" data-id="' + id + '" aria-label="Play ' + title + '">' +
      '<img src="https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg" alt="Still from ' + title + '">' +
      '<span class="play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></button>';
  }
  function play(id, title) {
    player.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + id +
      '?autoplay=1&rel=0&playsinline=1&modestbranding=1" title="' + title +
      '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
  }
  player.addEventListener('click', function (e) {
    var b = e.target.closest('.yt'); if (b) play(b.dataset.id, $('#pmTitle').textContent);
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

  /* ---------- regions ---------- */
  var regions = [
    { k: 'vice', n: 'Vice City', t: 'The neon metropolis', img: 'rz1B4B2yBZY',
      d: "Art-deco hotels, beach clubs, yacht money and nightlife that never clocks off. Ground zero for Lucia and Jason's story.",
      f: [['Vibe', 'Glamour & excess'], ['Known for', 'Beaches, clubs, yachts']] },
    { k: 'keys', n: 'Leonida Keys', t: 'Island chain', img: 'QdBZY2fkU-0',
      d: "A string of islands joined by long bridges over turquoise water. Fishing towns, smugglers, and Jason's home turf.",
      f: [['Vibe', 'Laid-back, shady'], ['Known for', 'Bridges, boats, smuggling']] },
    { k: 'grass', n: 'Grassrivers', t: 'The wetlands', img: 'VQRLujxTm3c',
      d: "Leonida's answer to the Everglades. Airboats, alligators and things people would rather stayed buried.",
      f: [['Vibe', 'Wild & humid'], ['Known for', 'Airboats, gators']] },
    { k: 'gell', n: 'Port Gellhorn', t: 'Gulf coast port', img: 'QdBZY2fkU-0',
      d: 'A faded seaside town with an industrial port and plenty of people who stopped asking questions.',
      f: [['Vibe', 'Rust & neon motels'], ['Known for', 'Docks, industry']] },
    { k: 'ambro', n: 'Ambrosia', t: 'Sugar country', img: 'VQRLujxTm3c',
      d: 'Small-town Leonida built around a sugar refinery, biker clubs and long backroads.',
      f: [['Vibe', 'Small town, big trouble'], ['Known for', 'Refinery, bikers']] },
    { k: 'kalaga', n: 'Mount Kalaga', t: 'National park', img: 'rz1B4B2yBZY',
      d: 'Forests, trails and rivers in the north. The quietest place in the state, until you show up.',
      f: [['Vibe', 'Remote & green'], ['Known for', 'Trails, wildlife']] }
  ];
  var tabs = $('#regionTabs'), card = $('#regionCard');
  regions.forEach(function (r, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.role = 'tab'; b.id = 'tab-' + r.k; b.textContent = r.n;
    b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    b.addEventListener('click', function () { showRegion(i); });
    tabs.appendChild(b);
  });
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function showRegion(i) {
    var r = regions[i];
    $$('button', tabs).forEach(function (b, j) { b.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
    card.innerHTML =
      '<div class="bg"><img src="https://i.ytimg.com/vi/' + r.img + '/maxresdefault.jpg" alt="" style="object-position:' + ['50% 50%','30% 50%','50% 60%','80% 40%','20% 70%','90% 30%'][i] + ';transform:scale(' + (i > 2 ? 1.35 : 1.05) + ')"></div>' +
      '<div class="region-body"><div><span class="kicker hot">' + esc(r.t) + '</span><h3>' + esc(r.n) + '</h3><p>' + esc(r.d) + '</p></div>' +
      '<dl class="facts">' + r.f.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl></div>';
  }
  showRegion(0);

  /* ---------- 100% tracker ---------- */
  var items = [
    ['Finish the main story', 'Story'], ['Play as both Lucia and Jason', 'Story'],
    ['Visit all six regions', 'Explore'], ['Ride an airboat through Grassrivers', 'Explore'],
    ['Cross every bridge in the Keys', 'Explore'], ['Hike to the top of Mount Kalaga', 'Explore'],
    ['Pull off a heist without a wanted star', 'Crime'], ['Escape a 5-star chase', 'Crime'],
    ['Buy a property in Vice City', 'Life'], ['Go viral on in-game social media', 'Life'],
    ['Win a street race', 'Driving'], ['Own a boat and a supercar', 'Driving'],
    ['Take a photo-mode shot at sunset', 'Photo'], ['Catch a gator on camera', 'Photo']
  ];
  var KEY = 'leonida-nights-100', done = [];
  try { done = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { done = []; }
  var list = $('#checks'), starsEl = $('#stars'), filter = $('#filter');
  var star = '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/></svg>';
  starsEl.innerHTML = new Array(6).join(star);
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
  function update() {
    done = items.map(function (_, i) { return i; }).filter(function (i) { return $('#c' + i).checked; });
    var p = Math.round(done.length / items.length * 100);
    var lvl = Math.round(done.length / items.length * 5);
    $('#pct').textContent = p + '%';
    $('#ringFg').style.strokeDashoffset = (326.7 * (1 - p / 100)).toFixed(1);
    $$('svg', starsEl).forEach(function (s, i) { s.classList.toggle('lit', i < lvl); });
    $('#heat').textContent = 'Wanted level ' + lvl + ' · ' + heat[lvl];
    if (lastLvl > -1 && p === 100) toast('100% complete. Leonida is yours.');
    lastLvl = lvl;
    try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {}
  }
  list.addEventListener('change', update);
  var rc = $('#resetConfirm');
  $('#reset').addEventListener('click', function () { rc.hidden = false; });
  $('#resetNo').addEventListener('click', function () { rc.hidden = true; });
  $('#resetYes').addEventListener('click', function () {
    $$('input', list).forEach(function (c) { c.checked = false; }); rc.hidden = true; update(); toast('Progress cleared');
  });
  update();

  /* ---------- share ---------- */
  var shareData = { title: 'Leonida Nights · GTA VI Fan Hub', text: 'GTA VI trailers, regions and a 100% tracker', url: location.href.split('#')[0] };
  function copy() {
    var done = function () { toast('Link copied'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareData.url).then(done, function () { prompt('Copy this link:', shareData.url); });
    } else { prompt('Copy this link:', shareData.url); }
  }
  function share() {
    if (navigator.share) navigator.share(shareData).catch(function () {});
    else copy();
  }
  $('#shareTop').addEventListener('click', share);
  $('#shareFoot').addEventListener('click', share);
  $('#copyLink').addEventListener('click', copy);

  /* ---------- active section in navs ---------- */
  var navLinks = $$('.desk-nav a, .tabbar a');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          navLinks.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id); });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main .sec').forEach(function (s) { io.observe(s); });

    /* reveal on scroll (content stays visible if JS or IO is missing) */
    if (!reduce) {
      var rv = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.remove('pre'); rv.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -8% 0px' });
      $$('.sec-head, .player, .reel, .regions, .person, .tracker, .era, .timeline li, .link-card').forEach(function (el) {
        var r = el.getBoundingClientRect();
        el.classList.add('reveal');
        if (r.top > window.innerHeight) { el.classList.add('pre'); rv.observe(el); }
      });
    }
  }
})();
