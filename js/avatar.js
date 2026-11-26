/* Cartoon avatar renderer: builds a layered SVG bust from an options object. */
(function () {
  'use strict';
  var O = window.AVATAR_OPTIONS;
  var uid = 0;

  function pick(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return list[0]; }
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    var f = function (c) { return Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt))); };
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }

  var BODY = 'M18 206 C22 166 52 150 84 144 L116 144 C148 150 178 166 182 206 Z';

  function normalize(cfg) {
    var out = {};
    Object.keys(O).forEach(function (k) { out[k] = pick(O[k], cfg && cfg[k]).id; });
    return out;
  }

  function random() {
    var c = {};
    Object.keys(O).forEach(function (k) { c[k] = O[k][Math.floor(Math.random() * O[k].length)].id; });
    if (Math.random() < 0.55) c.facialHair = 'none';
    if (Math.random() < 0.45) c.extra = 'none';
    if (c.hairColor === 'pink' && Math.random() < 0.6) c.hairColor = 'dark';
    return c;
  }

  /* ---------------- hair ---------------- */
  function hairBack(style, col) {
    switch (style) {
      case 'afro': return '<circle cx="100" cy="64" r="58" fill="' + col + '"/>';
      case 'long': return '<path d="M56 82 C50 38 76 22 100 22 C124 22 150 38 144 82 L152 152 C140 162 126 158 120 146 L80 146 C74 158 60 162 48 152 Z" fill="' + col + '"/>';
      case 'ponytail': return '<path d="M124 46 C152 52 160 92 150 128 C146 108 138 86 122 70 Z" fill="' + col + '"/>';
      case 'bun': return '<circle cx="100" cy="26" r="17" fill="' + col + '"/>';
      default: return '';
    }
  }
  function hairFront(style, col) {
    var hi = shade(col, 0.25);
    switch (style) {
      case 'buzz':
        return '<path d="M64 76 C62 46 80 34 100 34 C120 34 138 46 136 76 C132 62 120 52 100 52 C80 52 68 62 64 76 Z" fill="' + col + '" opacity=".92"/>';
      case 'short':
        return '<path d="M61 82 C56 44 78 27 102 29 C127 30 144 47 139 82 C135 68 131 59 125 55 C112 62 90 60 77 50 C71 58 65 68 61 82 Z" fill="' + col + '"/>' +
          '<path d="M80 40 Q98 33 118 38" stroke="' + hi + '" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"/>';
      case 'slick':
        return '<path d="M62 76 C60 40 82 28 102 29 C125 30 140 46 138 76 C133 58 120 45 100 45 C83 45 69 56 62 76 Z" fill="' + col + '"/>' +
          '<path d="M78 41 Q100 31 124 41 M82 37 Q100 30 118 36" stroke="' + hi + '" stroke-width="2" fill="none" stroke-linecap="round" opacity=".55"/>';
      case 'curly':
        return '<path d="M64 78 C62 48 80 36 100 36 C120 36 138 48 136 78 C132 64 120 56 100 56 C80 56 68 64 64 78 Z" fill="' + col + '"/>' +
          [[68, 64, 11], [74, 50, 12], [87, 40, 13], [102, 36, 13], [117, 40, 13], [129, 50, 12], [134, 64, 10], [64, 76, 8], [137, 76, 8]]
            .map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="' + col + '"/>'; }).join('');
      case 'afro':
        return '<path d="M63 80 C60 52 78 40 100 40 C122 40 140 52 137 80 C130 64 118 58 100 58 C82 58 70 64 63 80 Z" fill="' + col + '"/>';
      case 'long':
        return '<path d="M61 88 C56 44 80 27 104 29 C128 31 143 50 139 88 C131 66 116 52 96 47 C84 60 71 72 61 88 Z" fill="' + col + '"/>' +
          '<path d="M96 47 Q110 40 128 52" stroke="' + hi + '" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".45"/>';
      case 'ponytail':
      case 'bun':
        return '<path d="M62 78 C60 42 82 30 100 30 C118 30 140 42 138 78 C132 60 118 48 100 47 C82 48 68 60 62 78 Z" fill="' + col + '"/>' +
          '<path d="M100 31 L100 46" stroke="' + shade(col, -0.35) + '" stroke-width="1.6" opacity=".7"/>';
      case 'receding':
        return '<path d="M63 86 C61 68 64 56 72 50 L75 72 Z M137 86 C139 68 136 56 128 50 L125 72 Z" fill="' + col + '"/>' +
          '<path d="M84 40 Q100 35 116 40" stroke="' + col + '" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>';
      case 'bald':
        return '<ellipse cx="88" cy="44" rx="12" ry="5" fill="#fff" opacity=".18" transform="rotate(-20 88 44)"/>';
      default: return '';
    }
  }

  /* ---------------- face ---------------- */
  function eyes(face) {
    var e = function (x) {
      return '<ellipse cx="' + x + '" cy="84" rx="6.6" ry="' + (face === 'serious' ? 4.6 : 5.6) + '" fill="#fff"/>' +
        '<circle cx="' + x + '" cy="84.6" r="3.9" fill="#3b2a20"/><circle cx="' + x + '" cy="84.6" r="1.9" fill="#0e0b0a"/>' +
        '<circle cx="' + (x + 1.4) + '" cy="83" r="1.1" fill="#fff"/>';
    };
    return e(86) + e(114);
  }
  function brows(face, col) {
    var s = 'stroke="' + col + '" stroke-width="3.6" fill="none" stroke-linecap="round"';
    if (face === 'serious') return '<path d="M77 73 L94 76 M106 76 L123 73" ' + s + '/>';
    if (face === 'smirk') return '<path d="M77 73 Q86 69 94 72 M106 70 Q115 66 123 71" ' + s + '/>';
    return '<path d="M77 74 Q86 69 94 72 M106 72 Q114 69 123 74" ' + s + '/>';
  }
  function mouth(face) {
    switch (face) {
      case 'grin':
        return '<path d="M87 103 Q100 120 113 103 Z" fill="#5a1f22"/><path d="M89 104 Q100 108 111 104 L110.5 106 Q100 110.5 89.5 106 Z" fill="#fff"/>' +
          '<path d="M93 112.5 Q100 115 107 112.5" stroke="#e2717a" stroke-width="2" fill="none" stroke-linecap="round"/>';
      case 'smirk': return '<path d="M90 108 Q103 110 112 102" stroke="#6b2a2c" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      case 'serious': return '<path d="M91 108 L109 108" stroke="#6b2a2c" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      default: return '<path d="M89 105 Q100 114 111 105" stroke="#6b2a2c" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    }
  }
  function facialHair(style, col) {
    var must = '<path d="M86 102 Q93 97 100 100.5 Q107 97 114 102 Q107 105.5 100 103.5 Q93 105.5 86 102 Z" fill="' + col + '"/>';
    switch (style) {
      case 'stubble':
        return '<path d="M65 90 C69 116 84 126 100 126 C116 126 131 116 135 90 C129 109 116 117 100 117 C84 117 71 109 65 90 Z M88 100 Q100 96 112 100 L112 104 Q100 101 88 104 Z" fill="' + col + '" opacity=".32"/>';
      case 'mustache': return must;
      case 'goatee': return must + '<path d="M91 112 Q100 127 109 112 Q100 117 91 112 Z" fill="' + col + '"/>';
      case 'beard':
        return '<path d="M63 84 C63 116 79 131 100 131 C121 131 137 116 137 84 C133 99 127 107 118 110 Q100 104 82 110 C73 107 67 99 63 84 Z" fill="' + col + '"/>' + must;
      default: return '';
    }
  }

  /* ---------------- outfits ---------------- */
  function outfit(id, skin, pid) {
    var body = function (fill) { return '<path d="' + BODY + '" fill="' + fill + '"/>'; };
    var crew = function (c) { return '<path d="M84 145 Q100 160 116 145" stroke="' + c + '" stroke-width="5" fill="none" stroke-linecap="round"/>'; };
    switch (id) {
      case 'gta1':
        return body('#17171b') + '<path d="M86 144 L100 180 L114 144 Z" fill="#b3202a"/>' +
          '<path d="M84 144 L76 162 L93 184 L100 178 Z M116 144 L124 162 L107 184 L100 178 Z" fill="#26262c"/>' +
          '<path d="M60 170 Q66 188 64 206 M140 170 Q134 188 136 206" stroke="#2f2f36" stroke-width="2" fill="none"/>';
      case 'gta3':
        return body('#2a2420') + '<path d="M86 144 Q100 158 114 144 L112 206 L88 206 Z" fill="#6d7279"/>' +
          '<path d="M82 144 L72 164 L90 158 Z M118 144 L128 164 L110 158 Z" fill="#3a322d"/>' +
          '<path d="M88 160 L88 206 M112 160 L112 206" stroke="#1c1815" stroke-width="2"/>';
      case 'tommy':
        return '<defs><pattern id="hw' + pid + '" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">' +
          '<rect width="26" height="26" fill="#2c7cd6"/><path d="M4 12 Q10 2 16 12 Q10 9 4 12 Z" fill="#8fd3ff"/><path d="M14 22 Q20 14 25 22 Q20 19 14 22 Z" fill="#1f5fa8"/>' +
          '<circle cx="20" cy="6" r="2.4" fill="#ffd166"/><circle cx="7" cy="21" r="1.8" fill="#ff9ec7"/></pattern></defs>' +
          '<path d="' + BODY + '" fill="url(#hw' + pid + ')"/><path d="M88 144 L100 170 L112 144 Z" fill="' + skin + '"/>' +
          '<path d="M84 144 L78 158 L97 166 L88 144 Z M116 144 L122 158 L103 166 L112 144 Z" fill="#5aa6ec"/>';
      case 'cj':
        return body(skin) + '<path d="M66 206 L71 164 C76 153 83 150 88 150 Q100 164 112 150 C117 150 124 153 129 164 L134 206 Z" fill="#f4f4f1"/>' +
          '<path d="M88 150 Q100 164 112 150" stroke="#dcdcd8" stroke-width="2.5" fill="none"/>';
      case 'grove':
        return body('#2f8f3e') + crew('#246f30') + '<path d="M58 176 L58 206 M142 176 L142 206" stroke="#26773a" stroke-width="2"/>';
      case 'niko':
        return body('#5d4732') + '<path d="M86 144 L100 172 L114 144 L113 206 L87 206 Z" fill="#2a2d33"/>' +
          '<path d="M89 146 L100 166 L111 146" stroke="#e8e8e8" stroke-width="2" fill="none"/>' +
          '<path d="M84 144 L74 166 L88 172 Z M116 144 L126 166 L112 172 Z" fill="#6e5640"/>';
      case 'michael':
        return body('#6b6f74') + '<path d="M88 144 L100 178 L112 144 Z" fill="#f2f2ef"/>' +
          '<path d="M86 144 L79 163 L96 186 L100 178 Z M114 144 L121 163 L104 186 L100 178 Z" fill="#575b60"/>' +
          '<path d="M91 144 L96 156 L100 147 L104 156 L109 144" fill="#ffffff" stroke="#d9d9d6" stroke-width="1"/>';
      case 'franklin':
        return body('#f1f1ee') + crew('#d6d6d2') + '<path d="M86 148 Q100 172 114 148" stroke="#e3b341" stroke-width="3" fill="none" stroke-dasharray="3 2"/>';
      case 'trevor':
        return body('#d9d2c3') + crew('#bfb6a4') +
          '<circle cx="70" cy="182" r="8" fill="#9b7f55" opacity=".45"/><circle cx="126" cy="172" r="5" fill="#8a5a3a" opacity=".45"/><circle cx="110" cy="194" r="9" fill="#9b7f55" opacity=".35"/>';
      case 'lucia':
        return body(skin) + '<path d="M70 206 L74 164 C78 156 84 152 90 152 Q100 160 110 152 C116 152 122 156 126 164 L130 206 Z" fill="#1e1f24"/>' +
          '<path d="M90 152 L88 145 M110 152 L112 145" stroke="#1e1f24" stroke-width="3"/>';
      case 'jason':
        return body('#3f6fa0') + '<path d="M88 144 L94 206 L106 206 L112 144 Q100 156 88 144 Z" fill="#f2f2ef"/>' +
          '<path d="M86 144 L80 160 L92 162 Z M114 144 L120 160 L108 162 Z" fill="#5a8bbd"/><rect x="122" y="168" width="16" height="13" rx="2" fill="#35618e"/>';
      case 'inmate':
        return body('#ff7a1a') + '<path d="M90 144 L100 160 L110 144 Z" fill="' + skin + '"/>' +
          '<rect x="116" y="168" width="22" height="12" rx="2" fill="#fff"/><path d="M119 172 H135 M119 176 H130" stroke="#333" stroke-width="1.4"/>';
      default: return body('#444');
    }
  }

  /* ---------------- extras ---------------- */
  function extraFront(id) {
    switch (id) {
      case 'aviators':
        return '<path d="M74 80 Q74 76 86 76 Q96 76 95 82 Q93 93 85 93 Q76 93 74 80 Z M126 80 Q126 76 114 76 Q104 76 105 82 Q107 93 115 93 Q124 93 126 80 Z" fill="#2b2620" opacity=".88" stroke="#c9a44c" stroke-width="1.6"/>' +
          '<path d="M95 79 Q100 76 105 79" stroke="#c9a44c" stroke-width="1.6" fill="none"/><path d="M78 80 L84 79" stroke="#fff" stroke-width="1.4" opacity=".5"/>';
      case 'shades':
        return '<path d="M72 78 H128 V85 Q128 92 121 92 H107 Q102 92 100 86 Q98 92 93 92 H79 Q72 92 72 85 Z" fill="#0d0d10"/><path d="M76 81 H90" stroke="#fff" stroke-width="1.5" opacity=".35"/>';
      case 'cap':
        return '<path d="M60 66 C60 36 82 25 100 25 C122 25 140 37 140 66 C126 57 112 53 100 53 C88 53 74 57 60 66 Z" fill="#1f2a44"/>' +
          '<path d="M64 60 Q100 46 136 60" stroke="#ff4f9a" stroke-width="3" fill="none"/><circle cx="100" cy="27" r="3" fill="#2c3a5c"/>';
      case 'bandana':
        return '<path d="M61 64 C80 53 120 53 139 64 L139 73 C120 63 80 63 61 73 Z" fill="#2f8f3e"/><path d="M139 66 L152 60 L148 72 Z" fill="#26773a"/>' +
          '<circle cx="84" cy="62" r="1.3" fill="#fff" opacity=".6"/><circle cx="104" cy="60" r="1.3" fill="#fff" opacity=".6"/><circle cx="122" cy="63" r="1.3" fill="#fff" opacity=".6"/>';
      case 'earring': return '<circle cx="62" cy="96" r="3" fill="#f0c64a" stroke="#b8902a" stroke-width="1"/>';
      default: return '';
    }
  }
  function extraBody(id) {
    if (id === 'chain') return '<path d="M84 146 Q100 174 116 146" stroke="#e8b84a" stroke-width="4.5" fill="none" stroke-dasharray="4 2.5"/><circle cx="100" cy="166" r="4" fill="#f3cd5f"/>';
    return '';
  }

  function backdrop(id) {
    var b = pick(O.backdrop, id);
    var c = b.color;
    return '<rect width="200" height="200" fill="' + c + '"/><circle cx="100" cy="210" r="120" fill="' + shade(c, -0.22) + '" opacity=".55"/>' +
      '<circle cx="150" cy="44" r="26" fill="#fff" opacity=".12"/>';
  }

  function svg(cfg, opts) {
    opts = opts || {};
    var c = normalize(cfg);
    var id = ++uid;
    var skin = pick(O.skin, c.skin).color;
    var skinDark = shade(skin, -0.18);
    var hair = pick(O.hairColor, c.hairColor).color;
    var size = opts.size || 200;
    var hairForBrows = c.hair === 'bald' && c.facialHair === 'none' ? shade(skin, -0.45) : (c.hairColor === 'pink' ? '#3b2619' : hair);
    var showHairFront = c.extra === 'cap' ? (c.hair === 'long' || c.hair === 'afro' || c.hair === 'curly' ? 'short-under' : 'none') : c.hair;

    var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="' + size + '" height="' + size + '" role="img" aria-label="' + (opts.label || 'Player avatar') + '">' +
      '<defs><clipPath id="cl' + id + '"><circle cx="100" cy="100" r="100"/></clipPath></defs><g clip-path="url(#cl' + id + ')">' +
      (opts.bg === false ? '' : backdrop(c.backdrop)) +
      hairBack(c.extra === 'cap' && c.hair === 'bun' ? 'none' : c.hair, hair) +
      '<path d="M86 112 L86 147 Q100 156 114 147 L114 112 Z" fill="' + skinDark + '"/>' +
      outfit(c.outfit, skin, id) + extraBody(c.extra) +
      '<ellipse cx="63" cy="86" rx="7" ry="10" fill="' + skin + '"/><ellipse cx="137" cy="86" rx="7" ry="10" fill="' + skin + '"/>' +
      '<ellipse cx="64" cy="86" rx="3.2" ry="5.5" fill="' + skinDark + '"/><ellipse cx="136" cy="86" rx="3.2" ry="5.5" fill="' + skinDark + '"/>' +
      '<path d="M63 78 C63 42 80 35 100 35 C120 35 137 42 137 78 C137 107 122 125 100 125 C78 125 63 107 63 78 Z" fill="' + skin + '"/>' +
      '<ellipse cx="78" cy="99" rx="6.5" ry="4.5" fill="#ff6b81" opacity=".16"/><ellipse cx="122" cy="99" rx="6.5" ry="4.5" fill="#ff6b81" opacity=".16"/>' +
      facialHair(c.facialHair, hair) +
      eyes(c.face) + brows(c.face, hairForBrows) +
      '<path d="M100 86 Q95.5 97 99.5 99.5 Q103 101 106 98.5" stroke="' + skinDark + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      mouth(c.face) +
      (showHairFront === 'short-under' ? hairFront('buzz', hair) : showHairFront === 'none' ? '' : hairFront(showHairFront, hair)) +
      extraFront(c.extra) +
      '</g></svg>';
    return out;
  }

  function dataUrl(cfg, size) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(cfg, { size: size || 400 }));
  }

  window.GTA6Avatar = { svg: svg, random: random, normalize: normalize, dataUrl: dataUrl, options: O };
})();
