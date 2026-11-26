/* Player accounts: in-game phone UI, character creator, Leonida license, progress sync. */
(function () {
  'use strict';
  var G = window.GTA6, AV = window.GTA6Avatar, O = window.AVATAR_OPTIONS;
  if (!G || !AV) return;
  var root = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function starsHtml(n, cls) { var s = ''; for (var i = 0; i < 5; i++) s += G.starSvg.replace('<svg', '<svg class="' + (i < n ? 'lit' : '') + '"'); return '<div class="' + (cls || 'mini-stars') + '">' + s + '</div>'; }

  var me = null;
  var apiOnline = true;

  /* ================= API ================= */
  function api(method, path, body, opts) {
    var headers = {};
    if (method !== 'GET') { headers['X-GTA6'] = '1'; headers['Content-Type'] = 'application/json'; }
    return fetch('/api/' + path, {
      method: method, headers: headers, credentials: 'same-origin',
      body: method === 'GET' ? undefined : JSON.stringify(body || {}),
      keepalive: !!(opts && opts.keepalive)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || 'Something went wrong. Try again.'); e.status = r.status; throw e; }
        return d;
      });
    }, function () {
      var e = new Error('Can\'t reach the server. Check your connection and try again.'); e.status = 0; throw e;
    });
  }

  /* ================= progress sync ================= */
  function mergeLocal(server) {
    var local = G.state(), sp = server.progress || {}, lp = local.progress;
    var m = Object.assign({}, lp.m, sp.m);
    var regions = (sp.regions || []).slice();
    (lp.regions || []).forEach(function (r) { if (regions.indexOf(r) < 0) regions.push(r); });
    var tracker = (sp.tracker || []).slice();
    (lp.tracker || []).forEach(function (t) { if (tracker.indexOf(t) < 0) tracker.push(t); });
    return { cash: Math.max(server.cash || 0, local.cash || 0), progress: { m: m, regions: regions, tracker: tracker, quizBest: Math.max(sp.quizBest || 0, lp.quizBest || 0) } };
  }
  var syncT = null, syncing = false, pending = false;
  function pushProgress(keepalive) {
    if (!me) return;
    if (syncing) { pending = true; return; }
    syncing = true;
    var s = G.state();
    api('PUT', 'progress', s, { keepalive: keepalive }).then(function (d) {
      me.cash = d.cash; me.progress = d.progress; me.wanted = d.wanted;
      if (d.cash !== s.cash) G.apply({ cash: d.cash, progress: d.progress });
    }).catch(function (e) {
      // A 401 can come from a request sent just before a password change; double-check before signing out.
      if (e.status === 401) return api('GET', 'me').then(function (d) { if (!d.user) signedOut(true); }, function () {});
    }).then(function () {
      syncing = false; if (pending) { pending = false; pushProgress(); }
    });
  }
  document.addEventListener('gta6:changed', function () {
    if (!me) return;
    clearTimeout(syncT); syncT = setTimeout(pushProgress, 1200);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && me && syncT) { clearTimeout(syncT); syncT = null; pushProgress(true); }
  });

  function signedIn(user, opts) {
    me = user;
    var merged = mergeLocal(user);
    G.apply(merged);
    if (merged.cash !== user.cash || JSON.stringify(merged.progress) !== JSON.stringify(user.progress)) pushProgress();
    paintAcctBtn();
    if (opts && opts.welcome) G.toast('Welcome back, ' + user.displayName + '.');
  }
  function signedOut(expired) {
    me = null;
    G.resetLocal();
    G.apply({ cash: 0, progress: { m: {}, regions: [], tracker: [], quizBest: 0 } });
    paintAcctBtn();
    if (expired) G.toast('Your session ended. Sign in again to keep saving.');
  }

  /* ================= top bar button ================= */
  var acctBtn = $('#acctBtn');
  var defaultIcon = $('#acctAv') ? $('#acctAv').innerHTML : '';
  function paintAcctBtn() {
    if (!acctBtn) return;
    if (me) {
      $('#acctAv').innerHTML = AV.svg(me.avatar, { size: 32, label: me.displayName });
      $('#acctLabel').textContent = me.displayName;
      acctBtn.setAttribute('aria-label', 'Open your phone: ' + me.displayName);
    } else {
      $('#acctAv').innerHTML = defaultIcon;
      $('#acctLabel').textContent = 'Sign in';
      acctBtn.setAttribute('aria-label', 'Sign in or create your account');
    }
  }

  /* ================= phone shell ================= */
  var layer = document.createElement('div');
  layer.className = 'phone-layer';
  layer.innerHTML =
    '<div class="phone-dim" data-close></div>' +
    '<div class="phone" role="dialog" aria-modal="true" aria-label="Phone">' +
      '<div class="ph-wall" id="phWall"></div><div class="ph-notch"></div>' +
      '<div class="ph-status"><span id="phTime">--:--</span><span class="icons">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="15" width="3" height="5" rx="1"/><rect x="7" y="11" width="3" height="9" rx="1"/><rect x="12" y="7" width="3" height="13" rx="1"/><rect x="17" y="3" width="3" height="17" rx="1"/></svg>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/></svg>' +
        '<svg viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="1.5" y="6" width="22" height="12" rx="3"/><rect x="4" y="8.5" width="15" height="7" rx="1.5" fill="currentColor"/><path d="M25.5 10v4"/></svg>' +
      '</span></div>' +
      '<div class="ph-bar"><button class="ph-ic" id="phBack" type="button" aria-label="Back" hidden>&#8249;</button><span class="ph-title" id="phTitle"></span><button class="ph-ic" id="phClose" type="button" aria-label="Close phone">&times;</button></div>' +
      '<div class="ph-view" id="phView"></div>' +
      '<div class="ph-home-ind" id="phHome" role="button" tabindex="0" aria-label="Home screen"></div>' +
    '</div>';
  document.body.appendChild(layer);
  var view = $('#phView', layer), stack = [], lastFocus = null;
  $('#phWall', layer).style.backgroundImage = 'url(https://i.ytimg.com/vi/rz1B4B2yBZY/maxresdefault.jpg)';

  function tickTime() {
    $('#phTime', layer).textContent = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
  }
  tickTime(); setInterval(tickTime, 30000);

  function openPhone(screen, arg) {
    lastFocus = document.activeElement;
    layer.classList.add('open'); root.classList.add('phone-open');
    requestAnimationFrame(function () { requestAnimationFrame(function () { layer.classList.add('in'); }); });
    stack = [];
    go(screen || 'home', arg);
    G.sfx.select();
  }
  function closePhone() {
    layer.classList.remove('in'); root.classList.remove('phone-open');
    setTimeout(function () { if (!layer.classList.contains('in')) layer.classList.remove('open'); }, 450);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  function go(name, arg, replace) {
    if (replace) stack.pop();
    stack.push({ name: name, arg: arg });
    render();
  }
  function home() { stack = []; go('home'); }
  function back() { stack.pop(); if (!stack.length) return closePhone(); render(); }
  function render() {
    var cur = stack[stack.length - 1];
    var s = SCREENS[cur.name];
    view.classList.remove('enter'); void view.offsetWidth;
    view.innerHTML = ''; view.scrollTop = 0;
    $('#phTitle', layer).textContent = s.title || '';
    $('#phBack', layer).hidden = stack.length < 2;
    s.draw(view, cur.arg);
    view.classList.add('enter');
    var f = $('input:not([type=checkbox]), .autofocus', view);
    if (f && window.matchMedia('(hover: hover)').matches) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 380);
  }
  $('#phBack', layer).addEventListener('click', back);
  $('#phClose', layer).addEventListener('click', closePhone);
  $('#phHome', layer).addEventListener('click', home);
  layer.addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) closePhone(); });
  document.addEventListener('keydown', function (e) {
    if (!layer.classList.contains('open')) return;
    if (e.key === 'Escape') { e.preventDefault(); closePhone(); }
    if (e.key === 'Tab') { // keep focus inside the phone
      var f = $$('button, input, a[href], [tabindex="0"]', layer).filter(function (el) { return el.offsetParent !== null && !el.disabled; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ================= small UI helpers ================= */
  function h(html) { var d = document.createElement('div'); d.innerHTML = html; return d.children.length === 1 ? d.firstElementChild : d; }
  function field(id, label, type, attrs) {
    var eye = type === 'password';
    return '<div class="fld' + (eye ? ' has-eye' : '') + '"><input id="' + id + '" type="' + type + '" placeholder=" " ' + (attrs || '') + '><label for="' + id + '">' + label + '</label>' +
      (eye ? '<button class="eye" type="button" data-eye="' + id + '" aria-label="Show password"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button>' : '') + '</div>';
  }
  function wireEyes(el) {
    $$('[data-eye]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = $('#' + b.getAttribute('data-eye'), el); var show = i.type === 'password';
        i.type = show ? 'text' : 'password'; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
    });
  }
  function busy(btn, on, text) {
    if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> ' + esc(text || 'Working'); }
    else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
  }
  function showErr(el, msg) { el.textContent = msg; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); G.sfx.wrong(); }
  function clearErr(el) { el.classList.remove('show'); el.textContent = ''; }

  var HEAT = ['Too short', 'Someone noticed', 'Cops are curious', 'Helicopters inbound', 'SWAT on the bridge', 'Most wanted'];
  function pwScore(p) {
    if (!p || p.length < 8) return 0;
    var s = 1;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return Math.min(5, s);
  }
  function pwMeter(input, holder) {
    var paint = function () {
      var n = pwScore(input.value);
      holder.innerHTML = starsHtml(n, 'pw-stars') + '<span class="pw-label">Wanted level: ' + HEAT[n] + '</span>';
    };
    input.addEventListener('input', paint); paint();
  }

  function memberSince(u) {
    try { return new Date(u.memberSince).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) { return ''; }
  }

  /* ================= character creator ================= */
  var CATS = [['outfit', 'Outfit'], ['hair', 'Hair'], ['hairColor', 'Hair colour'], ['skin', 'Skin'], ['face', 'Expression'], ['facialHair', 'Facial hair'], ['extra', 'Extras'], ['backdrop', 'Backdrop']];
  var SWATCH = { hairColor: 1, skin: 1, backdrop: 1 };
  function studio(el, cfg, onChange) {
    var cat = 'outfit';
    el.innerHTML =
      '<div class="studio-stage"><div class="av" id="stAv"></div><button class="dice" type="button" id="stDice" aria-label="Random look"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="16" cy="16" r="1.3" fill="currentColor"/><circle cx="16" cy="8" r="1.3" fill="currentColor"/><circle cx="8" cy="16" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></svg></button></div>' +
      '<div class="outfit-cap" id="stCap"></div>' +
      '<div class="chip-tabs" role="tablist">' + CATS.map(function (c) { return '<button type="button" class="chip-tab" role="tab" data-cat="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      '<div class="opts" id="stOpts"></div>';
    var avEl = $('#stAv', el), optsEl = $('#stOpts', el), capEl = $('#stCap', el);
    function paintAv(pop) {
      avEl.innerHTML = AV.svg(cfg, { size: 200 });
      if (pop) { avEl.classList.remove('pop'); void avEl.offsetWidth; avEl.classList.add('pop'); }
      var o = O.outfit.filter(function (x) { return x.id === cfg.outfit; })[0];
      capEl.innerHTML = '<span>' + esc(o.era) + '</span><b>' + esc(o.label) + ' <small style="color:var(--mute);font-weight:500">· ' + esc(o.who) + '</small></b>';
    }
    function paintOpts() {
      $$('.chip-tab', el).forEach(function (b) { b.setAttribute('aria-selected', b.dataset.cat === cat ? 'true' : 'false'); });
      optsEl.innerHTML = O[cat].map(function (o) {
        var sel = cfg[cat] === o.id ? ' sel' : '';
        if (SWATCH[cat]) return '<button type="button" class="opt sw' + sel + '" data-id="' + o.id + '" aria-label="' + esc(o.label) + '" title="' + esc(o.label) + '" style="background:' + o.color + '"></button>';
        var c2 = Object.assign({}, cfg); c2[cat] = o.id;
        return '<button type="button" class="opt' + sel + '" data-id="' + o.id + '" aria-label="' + esc(o.label) + '">' + AV.svg(c2, { size: 72 }) + '<span class="lbl">' + esc(o.label) + '</span></button>';
      }).join('');
    }
    el.addEventListener('click', function (e) {
      var t = e.target.closest('.chip-tab');
      if (t) { cat = t.dataset.cat; paintOpts(); G.sfx.select(); return; }
      var o = e.target.closest('.opt');
      if (o) { cfg[cat] = o.dataset.id; paintAv(true); paintOpts(); G.sfx.select(); onChange && onChange(cfg); return; }
      if (e.target.closest('#stDice')) { var r = AV.random(); Object.keys(r).forEach(function (k) { cfg[k] = r[k]; }); paintAv(true); paintOpts(); G.sfx.cash(); onChange && onChange(cfg); }
    });
    paintAv(false); paintOpts();
  }

  /* ================= Leonida license (canvas, downloadable) ================= */
  function roundRect(ctx, x, y, w, hgt, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hgt, r); ctx.arcTo(x + w, y + hgt, x, y + hgt, r); ctx.arcTo(x, y + hgt, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function star(ctx, cx, cy, r, fill) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function drawLicense(canvas, u) {
    var W = 1012, H = 638;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var fonts = ['48px Anton', '24px Inter', '600 26px Inter', '64px Sacramento', '16px "JetBrains Mono"'];
    var ready = document.fonts ? Promise.all(fonts.map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    return ready.then(function () {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () { paint(img); resolve(); };
        img.onerror = function () { paint(null); resolve(); };
        img.src = AV.dataUrl(u.avatar, 480);
      });
    });
    function paint(avatar) {
      ctx.save(); roundRect(ctx, 0, 0, W, H, 36); ctx.clip();
      var g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#0f5f6b'); g.addColorStop(0.5, '#6b2a7a'); g.addColorStop(1, '#ff4f9a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      var sun = ctx.createRadialGradient(W * 0.82, H * 0.95, 20, W * 0.82, H * 0.95, 420);
      sun.addColorStop(0, 'rgba(255,190,110,.85)'); sun.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 2;
      for (var i = 0; i < 18; i++) { ctx.beginPath(); ctx.moveTo(-40, 140 + i * 30); ctx.bezierCurveTo(W * 0.3, 100 + i * 30, W * 0.6, 190 + i * 30, W + 40, 130 + i * 30); ctx.stroke(); }
      ctx.fillStyle = 'rgba(7,6,12,.6)'; ctx.fillRect(0, 0, W, 112);
      ctx.fillStyle = '#fff'; ctx.font = '52px Anton, Impact, sans-serif'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('STATE OF LEONIDA', 40, 72);
      ctx.font = '600 22px Inter, Arial, sans-serif'; ctx.textAlign = 'right';
      ctx.fillText('DRIVER LICENSE', W - 40, 50);
      ctx.fillStyle = '#ffa24c'; ctx.font = '15px "JetBrains Mono", monospace';
      ctx.fillText('FAN EDITION · NOT A REAL ID', W - 40, 80);
      ctx.textAlign = 'left';
      // photo
      ctx.save(); roundRect(ctx, 40, 140, 260, 320, 22); ctx.clip();
      var bd = (O.backdrop.filter(function (b) { return b.id === u.avatar.backdrop; })[0] || O.backdrop[0]).color;
      ctx.fillStyle = bd; ctx.fillRect(40, 140, 260, 320);
      if (avatar) ctx.drawImage(avatar, 10, 160, 320, 320);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; roundRect(ctx, 40, 140, 260, 320, 22); ctx.stroke();
      // fields
      function fieldAt(x, y, label, value, color, font) {
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '15px "JetBrains Mono", monospace'; ctx.fillText(label, x, y);
        ctx.fillStyle = color || '#fff'; ctx.font = font || '600 30px Inter, Arial, sans-serif'; ctx.fillText(value, x, y + 36);
      }
      fieldAt(340, 165, 'DL NO', u.licenseNo, '#fff', '600 34px "JetBrains Mono", monospace');
      fieldAt(340, 250, 'NAME', u.displayName.toUpperCase(), '#fff', '40px Anton, Impact, sans-serif');
      fieldAt(340, 335, 'CLASS', 'FAN');
      fieldAt(520, 335, 'ISSUED', memberSince(u).toUpperCase());
      fieldAt(780, 335, 'EXPIRES', 'NEVER');
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '15px "JetBrains Mono", monospace'; ctx.fillText('WANTED LEVEL', 340, 420);
      for (var s = 0; s < 5; s++) star(ctx, 357 + s * 40, 448, 16, s < (u.wanted || 0) ? '#ffffff' : 'rgba(255,255,255,.22)');
      fieldAt(600, 420, 'CASH', G.money(u.cash), '#7dff9a', '44px Anton, Impact, sans-serif');
      // signature + footer
      ctx.fillStyle = '#fff'; ctx.font = '64px Sacramento, "Brush Script MT", cursive'; ctx.fillText(u.displayName, 44, 548);
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(44, 562); ctx.lineTo(420, 562); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '14px "JetBrains Mono", monospace';
      ctx.fillText('SIGNATURE', 44, 586);
      ctx.textAlign = 'right'; ctx.fillText('GTA VI FAN HUB · UNOFFICIAL', W - 40, H - 36); ctx.textAlign = 'left';
      if (avatar) { ctx.globalAlpha = 0.22; ctx.drawImage(avatar, W - 230, H - 270, 170, 170); ctx.globalAlpha = 1; }
      var holo = ctx.createLinearGradient(0, 0, W, H);
      holo.addColorStop(0.3, 'rgba(255,255,255,0)'); holo.addColorStop(0.45, 'rgba(255,255,255,.12)'); holo.addColorStop(0.55, 'rgba(46,230,214,.1)'); holo.addColorStop(0.7, 'rgba(255,255,255,0)');
      ctx.fillStyle = holo; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
  function licenseBlock(el, u, reveal) {
    var wrap = h('<div class="lic-wrap"><canvas class="lic' + (reveal ? ' reveal' : '') + '" role="img" aria-label="Leonida driver license for ' + esc(u.displayName) + '"></canvas></div>');
    el.appendChild(wrap);
    var c = $('canvas', wrap);
    drawLicense(c, u);
    if (window.matchMedia('(hover: hover)').matches) {
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        c.style.transform = 'rotateY(' + (x * 14) + 'deg) rotateX(' + (-y * 14) + 'deg)';
      });
      c.addEventListener('pointerleave', function () { c.style.transform = ''; });
    }
    return c;
  }
  function downloadLicense(canvas) {
    try {
      var a = document.createElement('a');
      a.download = 'leonida-license.png'; a.href = canvas.toDataURL('image/png');
      document.body.appendChild(a); a.click(); a.remove();
      G.toast('License saved to your downloads');
    } catch (e) { G.toast('Couldn\'t save the image. Take a screenshot instead.'); }
  }

  /* ================= screens ================= */
  var draft = null;
  var SCREENS = {};

  SCREENS.home = { title: '', draw: function (el) {
    if (!me) {
      var guest = AV.random();
      el.appendChild(h('<div class="center"><div class="welcome-av"><div class="av" id="wAv">' + AV.svg(guest, { size: 180 }) + '</div></div>' +
        '<span class="ph-kicker">Unofficial GTA VI fan hub</span><h2 class="ph-h">Welcome to <em>Leonida</em></h2>' +
        '<p class="ph-p">Create your character, get your own Leonida license, and keep your cash, missions and 100% progress on every device.</p></div>'));
      el.appendChild(h('<div class="ph-stack"><button class="ph-btn hot" type="button" id="hCreate">Create your character</button><button class="ph-btn ghost" type="button" id="hLogin">I already have an account</button></div>'));
      el.appendChild(h('<p class="ph-small center" style="margin-top:16px">Free. No ads. <a href="privacy.html">How we handle your data</a></p>'));
      $('#hCreate', el).addEventListener('click', function () { go('signup'); });
      $('#hLogin', el).addEventListener('click', function () { go('login'); });
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        var w = $('#wAv', el), iv = setInterval(function () {
          if (!document.body.contains(w)) return clearInterval(iv);
          w.style.opacity = 0; setTimeout(function () { w.innerHTML = AV.svg(AV.random(), { size: 180 }); w.style.opacity = 1; }, 380);
        }, 2400);
      }
      return;
    }
    el.appendChild(h('<div class="me-card"><div class="av">' + AV.svg(me.avatar, { size: 72 }) + '</div><div style="min-width:0"><b>' + esc(me.displayName) + '</b>' +
      '<div class="cashline">' + G.money(me.cash) + '</div>' + starsHtml(me.wanted || 0) + '</div></div>'));
    var left = 8 - Object.keys((me.progress || {}).m || {}).length;
    if (left > 0) el.appendChild(h('<div class="notice"><span>🎯</span><span><b>' + left + ' mission' + (left > 1 ? 's' : '') + '</b> left to reach 5 stars.</span></div>'));
    el.appendChild(h('<div class="apps">' +
      tile('license', 'c1', 'License', '<rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="11" r="2.3" fill="currentColor"/><path d="M5.8 16c.7-1.6 1.8-2.3 3.2-2.3s2.5.7 3.2 2.3M14 10h4M14 13.5h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>') +
      tile('wardrobe', 'c3', 'Wardrobe', '<path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>') +
      tile('board', 'c4', 'Most Wanted', '<path d="M7 4h10v4a5 5 0 0 1-10 0V4Z M7 6H4a3 3 0 0 0 3 4 M17 6h3a3 3 0 0 1-3 4 M12 13v4 M8 20h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>') +
      tile('missions', 'c2', 'Missions', '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>') +
      tile('settings', 'c6', 'Settings', '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>') +
      tile('signout', 'c5', 'Sign out', '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>') +
      '</div>'));
    el.appendChild(h('<p class="ph-small center">Member since ' + esc(memberSince(me)) + ' · ' + esc(me.licenseNo) + '</p>'));
    $$('.app-tile', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.dataset.app;
        if (a === 'missions') { closePhone(); var t = $('#missions'); if (t) t.scrollIntoView({ behavior: 'smooth' }); return; }
        if (a === 'signout') return doSignOut();
        go(a);
      });
    });
    function tile(app, cls, label, path) { return '<button type="button" class="app-tile" data-app="' + app + '"><span class="ic ' + cls + '"><svg viewBox="0 0 24 24">' + path + '</svg></span>' + label + '</button>'; }
  } };

  SCREENS.signup = { title: 'New character', draw: function (el, step) {
    step = step || 1;
    if (!draft) draft = { avatar: AV.random(), displayName: '', email: '', password: '', consent: false };
    el.appendChild(h('<div class="steps"><i class="on"></i><i class="' + (step > 1 ? 'on' : '') + '"></i><i class="' + (step > 2 ? 'on' : '') + '"></i></div>'));
    if (step === 1) {
      el.appendChild(h('<div><span class="ph-kicker">Step 1 of 3</span><h2 class="ph-h" style="font-size:1.9rem">Create your <em>look</em></h2></div>'));
      var st = document.createElement('div'); el.appendChild(st);
      studio(st, draft.avatar);
      var nx = h('<button class="ph-btn hot" type="button">Next: your name</button>'); el.appendChild(nx);
      nx.addEventListener('click', function () { go('signup', 2, true); });
    } else if (step === 2) {
      el.appendChild(h('<div class="center"><div class="welcome-av" style="width:140px;height:140px"><div class="av">' + AV.svg(draft.avatar, { size: 140 }) + '</div></div>' +
        '<span class="ph-kicker">Step 2 of 3</span><h2 class="ph-h" style="font-size:1.9rem">What do they <em>call you?</em></h2>' +
        '<p class="ph-p">This name goes on your license and the Most Wanted board. You can change it later.</p></div>'));
      var f = h('<form novalidate>' + field('suName', 'Display name', 'text', 'maxlength="20" autocomplete="nickname" autocapitalize="words"') +
        '<div class="err" id="suErr" role="alert"></div><div class="ph-stack"><button class="ph-btn hot" type="submit">Next: secure your account</button><button class="ph-btn ghost" type="button" id="suBack">Back to my look</button></div></form>');
      el.appendChild(f);
      var nm = $('#suName', f); nm.value = draft.displayName;
      $('#suBack', f).addEventListener('click', function () { draft.displayName = nm.value; go('signup', 1, true); });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = nm.value.trim().replace(/\s+/g, ' ');
        if (v.length < 2 || v.length > 20) return showErr($('#suErr', f), 'Pick a name between 2 and 20 characters.');
        if (!/^[\p{L}\p{N} _.'-]+$/u.test(v)) return showErr($('#suErr', f), 'Names can use letters, numbers, spaces and _ . \' -');
        draft.displayName = v; go('signup', 3, true);
      });
    } else {
      el.appendChild(h('<div><span class="ph-kicker">Step 3 of 3</span><h2 class="ph-h" style="font-size:1.9rem">Lock it <em>down</em></h2>' +
        '<p class="ph-p">Your email is only used to sign in and to reset your password. It is never shown to other players.</p></div>'));
      var f3 = h('<form novalidate>' + field('suEmail', 'Email', 'email', 'autocomplete="email" inputmode="email" maxlength="254"') +
        field('suPw', 'Password (8+ characters)', 'password', 'autocomplete="new-password" maxlength="72"') +
        '<div class="pw-meter" id="suMeter"></div>' +
        '<label class="chk"><input type="checkbox" id="suOk"> <span>I agree to the <a href="privacy.html" target="_blank" rel="noopener">privacy notice</a> and I\'m 13 or older.</span></label>' +
        '<div class="err" id="suErr3" role="alert"></div>' +
        '<div class="ph-stack"><button class="ph-btn hot" type="submit" id="suGo">Issue my license</button><button class="ph-btn ghost" type="button" id="suBack3">Back</button></div></form>');
      el.appendChild(f3);
      var em = $('#suEmail', f3), pw = $('#suPw', f3), ok = $('#suOk', f3), err = $('#suErr3', f3);
      em.value = draft.email; pw.value = draft.password; ok.checked = draft.consent;
      wireEyes(f3); pwMeter(pw, $('#suMeter', f3));
      $('#suBack3', f3).addEventListener('click', function () { draft.email = em.value; draft.password = pw.value; draft.consent = ok.checked; go('signup', 2, true); });
      f3.addEventListener('submit', function (e) {
        e.preventDefault(); clearErr(err);
        draft.email = em.value.trim(); draft.password = pw.value; draft.consent = ok.checked;
        if (!/^\S+@\S+\.\S+$/.test(draft.email)) return showErr(err, 'Enter a valid email address.');
        if (draft.password.length < 8) return showErr(err, 'Use at least 8 characters for your password.');
        if (!draft.consent) return showErr(err, 'Tick the box to agree to the privacy notice.');
        var btn = $('#suGo', f3); busy(btn, true, 'Issuing license');
        var s = G.state();
        api('POST', 'auth/register', { email: draft.email, password: draft.password, displayName: draft.displayName, avatar: draft.avatar, consent: true, cash: s.cash, progress: s.progress })
          .then(function (d) {
            draft = null;
            me = d.user; G.apply({ cash: me.cash, progress: me.progress }); paintAcctBtn();
            go('issued', null, true);
            setTimeout(function () { G.celebrate('join'); }, 1400);
          })
          .catch(function (er) { busy(btn, false); showErr(err, er.message); });
      });
    }
  } };

  SCREENS.issued = { title: 'License issued', draw: function (el) {
    var c = licenseBlock(el, me, true);
    el.appendChild(h('<div class="issued">Welcome to Leonida</div>'));
    el.appendChild(h('<p class="ph-p center">Your progress now saves to your account. Sign in on any phone or computer to pick up where you left off.</p>'));
    var b = h('<div class="ph-stack"><button class="ph-btn hot" type="button" id="isDl">Save my license</button><button class="ph-btn ghost" type="button" id="isGo">Start playing</button></div>');
    el.appendChild(b);
    $('#isDl', b).addEventListener('click', function () { downloadLicense(c); });
    $('#isGo', b).addEventListener('click', function () { stack = []; go('home'); });
  } };

  SCREENS.login = { title: 'Sign in', draw: function (el) {
    el.appendChild(h('<div><span class="ph-kicker">Welcome back</span><h2 class="ph-h">Sign <em>in</em></h2></div>'));
    var f = h('<form novalidate>' + field('liEmail', 'Email', 'email', 'autocomplete="email" inputmode="email" maxlength="254"') +
      field('liPw', 'Password', 'password', 'autocomplete="current-password" maxlength="200"') +
      '<div class="ph-row" style="margin:-4px 0 10px"><span></span><button class="ph-link" type="button" id="liForgot">Forgot password?</button></div>' +
      '<div class="err" id="liErr" role="alert"></div>' +
      '<div class="ph-stack"><button class="ph-btn hot" type="submit" id="liGo">Sign in</button><button class="ph-btn ghost" type="button" id="liNew">New here? Create your character</button></div></form>');
    el.appendChild(f); wireEyes(f);
    $('#liForgot', f).addEventListener('click', function () { go('forgot', $('#liEmail', f).value); });
    $('#liNew', f).addEventListener('click', function () { go('signup', 1, true); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#liErr', f); clearErr(err);
      var email = $('#liEmail', f).value.trim(), pw = $('#liPw', f).value;
      if (!email || !pw) return showErr(err, 'Enter your email and password.');
      var btn = $('#liGo', f); busy(btn, true, 'Signing in');
      api('POST', 'auth/login', { email: email, password: pw })
        .then(function (d) { signedIn(d.user, { welcome: true }); stack = []; go('home'); G.sfx.passed(); })
        .catch(function (er) { busy(btn, false); showErr(err, er.message); });
    });
  } };

  SCREENS.forgot = { title: 'Reset password', draw: function (el, prefill) {
    el.appendChild(h('<div><span class="ph-kicker">Lost your keys?</span><h2 class="ph-h">Forgot <em>password</em></h2>' +
      '<p class="ph-p">Enter the email you signed up with. We\'ll send a link to choose a new password. It works for 30 minutes.</p></div>'));
    var f = h('<form novalidate>' + field('fpEmail', 'Email', 'email', 'autocomplete="email" inputmode="email" maxlength="254"') +
      '<div class="err" id="fpErr" role="alert"></div><button class="ph-btn hot" type="submit" id="fpGo">Send reset link</button></form>');
    el.appendChild(f);
    if (prefill) $('#fpEmail', f).value = prefill;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#fpErr', f); clearErr(err);
      var email = $('#fpEmail', f).value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) return showErr(err, 'Enter a valid email address.');
      var btn = $('#fpGo', f); busy(btn, true, 'Sending');
      api('POST', 'auth/forgot', { email: email }).then(function (d) {
        f.innerHTML = '<div class="okmsg">📨 ' + esc(d.message) + '</div>' +
          (d.devLink ? '<p class="ph-small" style="margin-top:12px">Local test link: <a href="' + esc(d.devLink) + '">open reset page</a></p>' : '') +
          '<div class="ph-stack" style="margin-top:14px"><button class="ph-btn ghost" type="button" id="fpBack">Back to sign in</button></div>';
        $('#fpBack', f).addEventListener('click', function () { go('login', null, true); });
      }).catch(function (er) { busy(btn, false); showErr(err, er.message); });
    });
  } };

  SCREENS.reset = { title: 'New password', draw: function (el, token) {
    el.appendChild(h('<div><span class="ph-kicker">Almost there</span><h2 class="ph-h">New <em>password</em></h2></div>'));
    var box = document.createElement('div'); el.appendChild(box);
    box.innerHTML = '<div class="skeleton"></div>';
    api('GET', 'auth/reset?token=' + encodeURIComponent(token || '')).then(function () {
      box.innerHTML = '';
      var f = h('<form novalidate>' + field('rpPw', 'New password (8+ characters)', 'password', 'autocomplete="new-password" maxlength="72"') +
        '<div class="pw-meter" id="rpMeter"></div>' + field('rpPw2', 'Type it again', 'password', 'autocomplete="new-password" maxlength="72"') +
        '<div class="err" id="rpErr" role="alert"></div><button class="ph-btn hot" type="submit" id="rpGo">Save new password</button></form>');
      box.appendChild(f); wireEyes(f); pwMeter($('#rpPw', f), $('#rpMeter', f));
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var err = $('#rpErr', f); clearErr(err);
        var a = $('#rpPw', f).value, b = $('#rpPw2', f).value;
        if (a.length < 8) return showErr(err, 'Use at least 8 characters for your password.');
        if (a !== b) return showErr(err, 'The two passwords don\'t match.');
        var btn = $('#rpGo', f); busy(btn, true, 'Saving');
        api('POST', 'auth/reset', { token: token, password: a })
          .then(function (d) { signedIn(d.user); stack = []; go('home'); G.toast('Password changed. You\'re signed in.'); G.sfx.passed(); })
          .catch(function (er) { busy(btn, false); showErr(err, er.message); });
      });
    }).catch(function (er) {
      box.innerHTML = '<div class="err show">' + esc(er.message) + '</div>';
      var b2 = h('<button class="ph-btn hot" type="button">Send me a new link</button>'); box.appendChild(b2);
      b2.addEventListener('click', function () { go('forgot', null, true); });
    });
  } };

  SCREENS.license = { title: 'Your license', draw: function (el) {
    var c = licenseBlock(el, me, true);
    el.appendChild(h('<p class="ph-p center">Your license updates as you earn cash and stars. Save it and post it.</p>'));
    var b = h('<div class="ph-stack"><button class="ph-btn hot" type="button">Save license image</button><button class="ph-btn ghost" type="button">Change my look</button></div>');
    el.appendChild(b);
    b.children[0].addEventListener('click', function () { downloadLicense(c); });
    b.children[1].addEventListener('click', function () { go('wardrobe'); });
  } };

  SCREENS.wardrobe = { title: 'Wardrobe', draw: function (el) {
    var cfg = Object.assign({}, me.avatar);
    var st = document.createElement('div'); el.appendChild(st);
    studio(st, cfg);
    var err = h('<div class="err" role="alert"></div>'); el.appendChild(err);
    var btn = h('<button class="ph-btn hot" type="button">Save outfit</button>'); el.appendChild(btn);
    btn.addEventListener('click', function () {
      busy(btn, true, 'Saving');
      api('PATCH', 'me', { avatar: cfg }).then(function (d) {
        me = Object.assign(me, d.user); paintAcctBtn(); G.toast('New look saved'); G.sfx.cash(); back();
      }).catch(function (er) { busy(btn, false); showErr(err, er.message); });
    });
  } };

  SCREENS.board = { title: 'Most Wanted', draw: function (el) {
    el.appendChild(h('<div><span class="ph-kicker">Leaderboard</span><h2 class="ph-h">Most <em>Wanted</em></h2><p class="ph-p" id="lbSub">Ranked by missions passed, then cash.</p></div>'));
    var list = h('<div class="board"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>'); el.appendChild(list);
    api('GET', 'leaderboard').then(function (d) {
      $('#lbSub', el).textContent = d.players.toLocaleString() + ' player' + (d.players === 1 ? '' : 's') + ' in Leonida. Ranked by missions passed, then cash.';
      if (!d.leaders.length) { list.innerHTML = '<p class="ph-small">No one on the board yet. Be the first.</p>'; return; }
      list.innerHTML = d.leaders.map(function (p) {
        return '<div class="lb-row' + (me && p.id === me.id ? ' me' : '') + '"><span class="rk">' + p.rank + '</span><span class="av">' + AV.svg(p.avatar, { size: 44 }) + '</span>' +
          '<span style="min-width:0"><span class="nm">' + esc(p.displayName) + '</span>' + starsHtml(p.wanted) + '</span><span class="cs">' + G.money(p.cash) + '</span></div>';
      }).join('');
    }).catch(function (er) { list.innerHTML = '<div class="err show">' + esc(er.message) + '</div>'; });
  } };

  SCREENS.settings = { title: 'Settings', draw: function (el) {
    var g1 = h('<form class="set-group" novalidate><h4>Display name</h4>' + field('stName', 'Name on your license', 'text', 'maxlength="20" autocomplete="nickname"') +
      '<div class="err" role="alert"></div><button class="ph-btn ghost" type="submit">Save name</button></form>');
    el.appendChild(g1);
    $('#stName', g1).value = me.displayName;
    g1.addEventListener('submit', function (e) {
      e.preventDefault(); var err = $('.err', g1), btn = $('button[type=submit]', g1); clearErr(err);
      busy(btn, true, 'Saving');
      api('PATCH', 'me', { displayName: $('#stName', g1).value }).then(function (d) {
        me = Object.assign(me, d.user); paintAcctBtn(); busy(btn, false); G.toast('Name updated to ' + me.displayName);
      }).catch(function (er) { busy(btn, false); showErr(err, er.message); });
    });

    var g2 = h('<div class="set-group"><h4>Privacy</h4><label class="switch"><span>Show me on the Most Wanted board</span><input type="checkbox" id="stBoard"></label></div>');
    el.appendChild(g2);
    var sw = $('#stBoard', g2); sw.checked = !!me.showOnBoard;
    sw.addEventListener('change', function () {
      api('PATCH', 'me', { showOnBoard: sw.checked }).then(function (d) { me = Object.assign(me, d.user); G.toast(sw.checked ? 'You\'re on the board' : 'Hidden from the board'); })
        .catch(function (er) { sw.checked = !sw.checked; G.toast(er.message); });
    });

    var g3 = h('<form class="set-group" novalidate><h4>Change password</h4>' + field('stCur', 'Current password', 'password', 'autocomplete="current-password"') +
      field('stNew', 'New password (8+ characters)', 'password', 'autocomplete="new-password" maxlength="72"') + '<div class="pw-meter" id="stMeter"></div>' +
      '<div class="err" role="alert"></div><button class="ph-btn ghost" type="submit">Change password</button></form>');
    el.appendChild(g3); wireEyes(g3); pwMeter($('#stNew', g3), $('#stMeter', g3));
    g3.addEventListener('submit', function (e) {
      e.preventDefault(); var err = $('.err', g3), btn = $('button[type=submit]', g3); clearErr(err);
      if ($('#stNew', g3).value.length < 8) return showErr(err, 'Use at least 8 characters for your new password.');
      busy(btn, true, 'Saving');
      api('POST', 'me/password', { current: $('#stCur', g3).value, password: $('#stNew', g3).value }).then(function () {
        busy(btn, false); g3.reset(); G.toast('Password changed. Other devices were signed out.');
      }).catch(function (er) { busy(btn, false); showErr(err, er.message); });
    });

    var g4 = h('<div class="set-group"><h4>Account</h4><p class="ph-small" style="margin:0 0 10px">Signed in as ' + esc(me.email) + '</p>' +
      '<div class="ph-stack"><button class="ph-btn ghost" type="button" id="stOut">Sign out</button><button class="ph-btn danger" type="button" id="stDel">Delete my account</button></div>' +
      '<form id="stDelForm" hidden novalidate style="margin-top:12px"><p class="ph-small" style="margin:0 0 10px">This permanently deletes your account, license and progress. It can\'t be undone. Enter your password to confirm.</p>' +
      field('stDelPw', 'Password', 'password', 'autocomplete="current-password"') + '<div class="err" role="alert"></div>' +
      '<div class="ph-stack"><button class="ph-btn danger" type="submit">Delete forever</button><button class="ph-btn ghost" type="button" id="stDelNo">Keep my account</button></div></form></div>');
    el.appendChild(g4); wireEyes(g4);
    $('#stOut', g4).addEventListener('click', doSignOut);
    var df = $('#stDelForm', g4);
    $('#stDel', g4).addEventListener('click', function () { df.hidden = false; $('#stDelPw', df).focus(); });
    $('#stDelNo', g4).addEventListener('click', function () { df.hidden = true; });
    df.addEventListener('submit', function (e) {
      e.preventDefault(); var err = $('.err', df), btn = $('button[type=submit]', df); clearErr(err);
      busy(btn, true, 'Deleting');
      api('DELETE', 'me', { password: $('#stDelPw', df).value }).then(function () {
        signedOut(false); stack = []; go('home'); G.toast('Your account was deleted.');
      }).catch(function (er) { busy(btn, false); showErr(err, er.message); });
    });
  } };

  function doSignOut() {
    clearTimeout(syncT);
    var finish = function () { signedOut(false); stack = []; go('home'); G.toast('Signed out. See you in Leonida.'); };
    var flush = me ? api('PUT', 'progress', G.state()).catch(function () {}) : Promise.resolve();
    flush.then(function () { return api('POST', 'auth/logout', {}); }).then(finish, finish);
  }

  /* ================= entry points ================= */
  if (acctBtn) acctBtn.addEventListener('click', function () { openPhone('home'); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href="#account"]');
    if (!a) return;
    e.preventDefault();
    openPhone(me ? 'home' : (a.id === 'heroJoin' ? 'signup' : 'home'));
  });

  var params = new URLSearchParams(location.search);
  var resetToken = params.get('reset');
  if (resetToken) {
    history.replaceState(null, '', location.pathname + location.hash);
    var openReset = function () { openPhone('reset', resetToken); };
    if (document.getElementById('boot')) {
      var mo = new MutationObserver(function () { if (!document.getElementById('boot')) { mo.disconnect(); openReset(); } });
      mo.observe(document.body, { childList: true });
    } else openReset();
  }

  api('GET', 'me').then(function (d) { if (d.user) signedIn(d.user); else paintAcctBtn(); })
    .catch(function () { apiOnline = false; paintAcctBtn(); });
})();
