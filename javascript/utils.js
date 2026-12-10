/* ============================================================
   FotoPerfecta – javascript/utils.js
   Shared configuration and helper functions (no page rendering).
   Everything lives on one global object: window.FP
   ============================================================ */
(function (global) {
  'use strict';
  var FP = (global.FP = global.FP || {});

  /* ---------- Configuration ---------- */
  FP.config = {
    siteName: 'FotoPerfecta',
    tagline: 'Free Tools. Perfect Results.',
    siteUrl: 'https://fotoperfecta.online',
    maxFileBytes: 50 * 1024 * 1024,   // 50 MB per file
    maxFiles: 50,
    urlImportTimeoutMs: 20000,
    handoffMaxAgeMs: 10 * 60 * 1000,  // moved files expire after 10 minutes
    storagePrefix: 'fp-',
    // Set a provider to true ONLY after its official OAuth integration is built
    // (FP.cloud.<provider> must then exist) and real credentials are added.
    cloud: { googleDrive: false, dropbox: false, onedrive: false, googlePhotos: false }
  };

  /* ---------- Small DOM / string helpers ---------- */
  FP.$ = function (s, r) { return (r || document).querySelector(s); };
  FP.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  FP.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  // Builds a link that works from the homepage (root) and from html/ pages.
  FP.url = function (path) {
    return (document.body ? document.body.getAttribute('data-root') || '' : '') + path;
  };

  FP.debounce = function (fn, ms) {
    var t;
    return function () {
      var a = arguments, c = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(c, a); }, ms || 200);
    };
  };

  FP.formatBytes = function (b, d) {
    if (!isFinite(b) || b < 0) return '–';
    if (b === 0) return '0 B';
    var u = ['B', 'KB', 'MB', 'GB', 'TB'];
    var i = Math.min(Math.floor(Math.log(b) / Math.log(1024)), u.length - 1);
    var v = b / Math.pow(1024, i);
    var digits = d == null ? (v >= 100 ? 0 : v >= 10 ? 1 : 2) : d;
    return (i === 0 ? String(Math.round(v)) : v.toFixed(digits)) + ' ' + u[i];
  };

  FP.ext = function (name) {
    var m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
    return m ? m[1].toLowerCase() : '';
  };

  // Makes a user-supplied file name safe to display and to save.
  FP.safeName = function (name, fallback) {
    var n = String(name || '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/[\\\/:*?"<>|]+/g, '_')
      .replace(/\s+/g, ' ')
      .replace(/^[.\s]+/, '')
      .replace(/[.\s]+$/, '');
    if (!n) n = fallback || 'file';
    if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(n)) n = '_' + n;
    if (n.length > 120) {
      var e = FP.ext(n);
      var base = e ? n.slice(0, -(e.length + 1)) : n;
      n = base.slice(0, 110) + (e ? '.' + e : '');
    }
    return n;
  };

  FP.download = function (blob, name) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url;
    a.download = FP.safeName(name, 'download');
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  };

  /* ---------- Safe localStorage (non-sensitive settings only) ---------- */
  FP.storage = {
    get: function (k, d) {
      try {
        var v = global.localStorage.getItem(FP.config.storagePrefix + k);
        return v === null ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set: function (k, v) {
      try { global.localStorage.setItem(FP.config.storagePrefix + k, JSON.stringify(v)); return true; }
      catch (e) { return false; }
    },
    remove: function (k) {
      try { global.localStorage.removeItem(FP.config.storagePrefix + k); } catch (e) { /* ignore */ }
    }
  };

  /* ---------- File kinds & content signatures ---------- */
  FP.KINDS = {
    image: { label: 'Images', fmt: 'JPG, PNG, WebP, GIF, BMP, SVG, TIFF, HEIC', exts: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'tif', 'tiff', 'heic', 'heif', 'avif', 'ico'] },
    pdf: { label: 'PDF', fmt: 'PDF', exts: ['pdf'] },
    word: { label: 'Word', fmt: 'DOC, DOCX', exts: ['doc', 'docx'] },
    excel: { label: 'Excel', fmt: 'XLS, XLSX, CSV', exts: ['xls', 'xlsx', 'csv'] },
    ppt: { label: 'PowerPoint', fmt: 'PPT, PPTX', exts: ['ppt', 'pptx'] },
    text: { label: 'Text', fmt: 'TXT', exts: ['txt'] },
    html: { label: 'HTML', fmt: 'HTML', exts: ['html', 'htm'] },
    zip: { label: 'ZIP', fmt: 'ZIP', exts: ['zip'] }
  };

  FP.fileKind = function (name) {
    var e = FP.ext(name);
    var keys = Object.keys(FP.KINDS);
    for (var i = 0; i < keys.length; i++) {
      if (FP.KINDS[keys[i]].exts.indexOf(e) > -1) return keys[i];
    }
    return 'other';
  };

  // Which content types ("sniffed" from the file's first bytes) are valid for an extension.
  FP.SIGNATURES = {
    jpg: ['jpeg'], jpeg: ['jpeg'], png: ['png'], gif: ['gif'], webp: ['webp'], bmp: ['bmp'],
    tif: ['tiff'], tiff: ['tiff'], heic: ['heic'], heif: ['heic'], avif: ['avif'], svg: ['svg'], ico: ['ico'],
    pdf: ['pdf'], docx: ['zip'], xlsx: ['zip'], pptx: ['zip'], zip: ['zip'],
    doc: ['ole', 'text'], xls: ['ole', 'text'], ppt: ['ole']
  };

  FP.MIME_EXT = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/bmp': 'bmp',
    'image/svg+xml': 'svg', 'image/tiff': 'tiff', 'image/heic': 'heic', 'image/heif': 'heif', 'image/avif': 'avif',
    'application/pdf': 'pdf', 'application/zip': 'zip', 'text/plain': 'txt', 'text/html': 'html', 'text/csv': 'csv',
    'application/msword': 'doc', 'application/vnd.ms-excel': 'xls', 'application/vnd.ms-powerpoint': 'ppt',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx'
  };

  // Reads the first bytes of a file and reports what it REALLY is (never trusts the extension).
  FP.sniff = function (file) {
    return file.slice(0, 2048).arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), n = b.length, i;
      function is(o, arr) { for (var k = 0; k < arr.length; k++) { if (b[o + k] !== arr[k]) return false; } return true; }
      function str(o, s) { for (var k = 0; k < s.length; k++) { if (b[o + k] !== s.charCodeAt(k)) return false; } return true; }
      var head = '';
      for (i = 0; i < n; i++) head += String.fromCharCode(b[i]);

      if (is(0, [0xFF, 0xD8, 0xFF])) return 'jpeg';
      if (is(0, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return 'png';
      if (str(0, 'GIF8')) return 'gif';
      if (str(0, 'RIFF') && str(8, 'WEBP')) return 'webp';
      if (head.indexOf('%PDF-') > -1 && head.indexOf('%PDF-') < 1024) return 'pdf';
      if (is(0, [0x50, 0x4B, 0x03, 0x04]) || is(0, [0x50, 0x4B, 0x05, 0x06])) return 'zip';
      if (is(0, [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1])) return 'ole';
      if (is(0, [0x49, 0x49, 0x2A, 0x00]) || is(0, [0x4D, 0x4D, 0x00, 0x2A]) || is(0, [0x49, 0x49, 0x2B, 0x00])) return 'tiff';
      if (is(0, [0x00, 0x00, 0x01, 0x00])) return 'ico';
      if (n > 12 && str(4, 'ftyp')) {
        var brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
        if (/^(heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|msf1)$/.test(brand)) return 'heic';
        if (/^avi[fs]$/.test(brand)) return 'avif';
        return 'other';
      }
      if (n >= 14 && str(0, 'BM')) return 'bmp';

      var text = '';
      try { text = new TextDecoder('utf-8').decode(b).replace(/^\uFEFF/, ''); } catch (e) { text = ''; }
      if (/<svg[\s>]/i.test(text) && /^\s*(<\?xml|<!--|<!DOCTYPE|<svg)/i.test(text)) return 'svg';

      var nul = false, ctrl = 0;
      if (n >= 2 && ((b[0] === 0xFF && b[1] === 0xFE) || (b[0] === 0xFE && b[1] === 0xFF))) return 'text';
      for (i = 0; i < n; i++) {
        if (b[i] === 0) nul = true;
        else if (b[i] < 9 || (b[i] > 13 && b[i] < 32)) ctrl++;
      }
      if (!nul && ctrl / Math.max(n, 1) < 0.02) return 'text';
      return 'unknown';
    });
  };

  /* ---------- URL import safety ---------- */
  function isPrivateIPv4(h) {
    var m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h);
    if (!m) return false;
    var a = +m[1], b = +m[2];
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }

  FP.isPrivateHost = function (host) {
    var h = String(host || '').toLowerCase().replace(/\.$/, '');
    if (!h || h.charAt(0) === '[') return true;                       // IPv6 literals are not allowed
    if (h === 'localhost' || /\.(localhost|local|internal|lan|intranet|corp|home\.arpa)$/.test(h)) return true;
    if (h.indexOf('.') === -1) return true;                           // single-label intranet names
    return isPrivateIPv4(h);                                          // URL() already normalises 2130706433, 0x7f.1 ...
  };

  FP.validateImportUrl = function (raw) {
    var u;
    try { u = new URL(String(raw || '').trim()); }
    catch (e) { return { ok: false, error: 'Enter a complete link that starts with https://' }; }
    if (u.protocol !== 'https:') return { ok: false, error: 'Only secure https:// links can be imported.' };
    if (u.username || u.password) return { ok: false, error: 'Links that contain a username or password are not allowed.' };
    if (u.port && u.port !== '443') return { ok: false, error: 'Links with a custom port are not allowed.' };
    if (FP.isPrivateHost(u.hostname)) return { ok: false, error: 'Links to local or private network addresses are not allowed.' };
    return { ok: true, url: u };
  };
})(window);