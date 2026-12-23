/* ============================================================
   FotoPerfecta – javascript/pdf-tools.js
   PDF engine (a small PDF writer, no outside library) and the
   settings + run of the PDF tools. The page layout comes from
   toolkit.js. Load this file AFTER image-tools.js.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  var IT = FP.imageTools, K = FP.toolkit;
  if (!IT || !K) return;
  var P = (FP.pdfTools = {});
  var enc = new TextEncoder();

  /* ---------- Tiny helpers ---------- */
  function ascii(b, o, n) {
    var s = '';
    for (var i = 0; i < n && o + i < b.length; i++) s += String.fromCharCode(b[o + i]);
    return s;
  }
  function num(x) { return String(+x.toFixed(3)); }
  function pad10(n) { var s = String(n); while (s.length < 10) s = '0' + s; return s; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function noop() { /* ignore */ }

  /* ---------- A small PDF writer ---------- */
  function Writer() {
    this.parts = [];
    this.size = 0;
    this.offsets = [];
    this.raw(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34, 0x0A, 0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
  }
  Writer.prototype.raw = function (x) {
    var b = typeof x === 'string' ? enc.encode(x) : x;
    this.parts.push(b);
    this.size += b.length;
  };
  Writer.prototype.obj = function (id, dict, stream) {
    this.offsets[id] = this.size;
    if (stream) {
      this.raw(id + ' 0 obj\n<<' + dict + ' /Length ' + stream.length + '>>\nstream\n');
      this.raw(stream);
      this.raw('\nendstream\nendobj\n');
    } else {
      this.raw(id + ' 0 obj\n<<' + dict + '>>\nendobj\n');
    }
  };
  Writer.prototype.finish = function (rootId, infoId, count) {
    var start = this.size, out = 'xref\n0 ' + (count + 1) + '\n0000000000 65535 f \n', i;
    for (i = 1; i <= count; i++) out += pad10(this.offsets[i]) + ' 00000 n \n';
    out += 'trailer\n<</Size ' + (count + 1) + ' /Root ' + rootId + ' 0 R /Info ' + infoId + ' 0 R>>\nstartxref\n' + start + '\n%%EOF\n';
    this.raw(out);
    return new Blob(this.parts, { type: 'application/pdf' });
  };

  // zlib compression, as required by the PDF "FlateDecode" filter
  async function deflate(u8) {
    var cs = new CompressionStream('deflate'), w = cs.writable.getWriter();
    w.write(u8).catch(noop);
    w.close().catch(noop);
    return new Uint8Array(await new Response(cs.readable).arrayBuffer());
  }

  /* ---------- Reading a JPG so it can be placed without re-compressing ---------- */
  P.jpegInfo = function (u8) {
    var walk = IT.jpegWalk(u8), info = { ok: false, orient: 1 };
    walk.segs.forEach(function (sg) {
      var d = sg.s + 4;
      if (sg.m >= 0xC0 && sg.m <= 0xCF && sg.m !== 0xC4 && sg.m !== 0xC8 && sg.m !== 0xCC) {
        info.ok = true; info.sof = sg.m; info.bits = u8[d];
        info.h = (u8[d + 1] << 8) | u8[d + 2];
        info.w = (u8[d + 3] << 8) | u8[d + 4];
        info.comps = u8[d + 5];
      } else if (sg.m === 0xE1 && ascii(u8, d, 6) === 'Exif\0\0') {
        var ex = IT.parseExif(u8, d + 6), o = ex.ok ? Number(ex.ifd0[0x0112]) : 1;
        if (o >= 1 && o <= 8) info.orient = o;
      }
    });
    return info;
  };

  // Matrix that places an image of the stored orientation upright inside a W x H box.
  function orientMatrix(o, W, H) {
    switch (o) {
      case 2: return [-W, 0, 0, H, W, 0];
      case 3: return [-W, 0, 0, -H, W, H];
      case 4: return [W, 0, 0, -H, 0, H];
      case 5: return [0, -H, -W, 0, W, H];
      case 6: return [0, -H, W, 0, 0, H];
      case 7: return [0, H, W, 0, 0, 0];
      case 8: return [0, H, -W, 0, W, 0];
      default: return [W, 0, 0, H, 0, 0];
    }
  }

  /* ---------- Page layout ---------- */
  var PAGES = { a4: [595.28, 841.89], letter: [612, 792] };
  var PAGE_NAME = { a4: 'A4', letter: 'US Letter', image: 'Same size as the picture' };
  var LEVELS = { high: [0.92, 3000], medium: [0.78, 2000], small: [0.6, 1400] };
  var MAX_FLATE_PIXELS = 16e6, MAX_PDF_BYTES = 400 * 1024 * 1024, MAX_PAGE_PT = 14400;

  function layout(img, s) {
    var m = (Number(s.margin) || 0) * 72 / 25.4, pw, ph, cw, ch;
    if (s.pageSize === 'image') {
      var k = 72 / (Number(s.dpi) || 150);
      cw = img.dw * k; ch = img.dh * k;
      pw = cw + 2 * m; ph = ch + 2 * m;
      var big = Math.max(pw, ph);
      if (big > MAX_PAGE_PT) { var f = MAX_PAGE_PT / big; cw *= f; ch *= f; pw *= f; ph *= f; }
    } else {
      var base = PAGES[s.pageSize] || PAGES.a4;
      var land = s.orient === 'landscape' || (s.orient !== 'portrait' && img.dw > img.dh);
      pw = land ? base[1] : base[0];
      ph = land ? base[0] : base[1];
      var fit = Math.min((pw - 2 * m) / img.dw, (ph - 2 * m) / img.dh);
      cw = img.dw * fit; ch = img.dh * fit;
    }
    return { pw: pw, ph: ph, cw: cw, ch: ch, x: (pw - cw) / 2, y: (ph - ch) / 2 };
  }

  /* ---------- Getting a picture ready for the PDF ---------- */
  function whiteCanvas(src, w, h) {
    var c = doc.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    x.drawImage(src, 0, 0);
    return c;
  }

  // Returns { kind: 'jpeg' | 'flate', mode, data, smask, w, h, comps, orient, dw, dh }
  async function prepare(file, s) {
    var type = await FP.sniff(file), isJpeg = type === 'jpeg', level = LEVELS[s.compress];
    if (isJpeg && !level) {
      var u8 = new Uint8Array(await file.arrayBuffer()), info = null;
      try { info = P.jpegInfo(u8); } catch (e) { info = null; }
      if (info && info.ok && info.bits === 8 && (info.sof === 0xC0 || info.sof === 0xC1 || info.sof === 0xC2) && (info.comps === 1 || info.comps === 3)) {
        var swap = info.orient >= 5;
        return { kind: 'jpeg', mode: 'original', data: u8, w: info.w, h: info.h, comps: info.comps, orient: info.orient, dw: swap ? info.h : info.w, dh: swap ? info.w : info.h };
      }
    }
    var ld = await IT.load(file);
    try {
      IT.checkPixels(ld.w, ld.h);
      var k = level ? Math.min(1, level[1] / Math.max(ld.w, ld.h)) : 1;
      var w = Math.max(1, Math.round(ld.w * k)), h = Math.max(1, Math.round(ld.h * k));
      var canvas = IT.scale(ld.img, ld.w, ld.h, w, h, null);
      var canFlate = typeof global.CompressionStream === 'function' && w * h <= MAX_FLATE_PIXELS;
      if (!level && !isJpeg && canFlate) {
        var rgba = canvas.getContext('2d').getImageData(0, 0, w, h).data, n = w * h;
        var rgb = new Uint8Array(n * 3), alpha = new Uint8Array(n), hasAlpha = false, i, p, q;
        for (i = 0; i < n; i++) {
          p = i * 4; q = i * 3;
          rgb[q] = rgba[p]; rgb[q + 1] = rgba[p + 1]; rgb[q + 2] = rgba[p + 2];
          alpha[i] = rgba[p + 3];
          if (rgba[p + 3] !== 255) hasAlpha = true;
        }
        return { kind: 'flate', mode: 'lossless', w: w, h: h, orient: 1, dw: w, dh: h, data: await deflate(rgb), smask: hasAlpha ? await deflate(alpha) : null };
      }
      var blob = await IT.encode(whiteCanvas(canvas, w, h), 'image/jpeg', level ? level[0] : 0.92);
      return { kind: 'jpeg', mode: level ? 'compressed' : 'resaved', data: new Uint8Array(await blob.arrayBuffer()), w: w, h: h, comps: 3, orient: 1, dw: w, dh: h };
    } finally { URL.revokeObjectURL(ld.url); }
  }

  /* ---------- Building one PDF from a list of pictures ---------- */
  async function buildPdf(files, s, tick) {
    var W = new Writer(), pages = [], failed = [], modes = {}, nextId = 4, total = 0, i;
    for (i = 0; i < files.length; i++) {
      await tick(i, files[i].name);
      try {
        var img = await prepare(files[i], s), L = layout(img, s);
        total += img.data.length + (img.smask ? img.smask.length : 0);
        if (total > MAX_PDF_BYTES) throw new Error('The PDF would be larger than 400 MB, which is too much for a browser. Use fewer pictures, or choose a smaller picture quality.');
        var imgId = nextId++, smId = img.smask ? nextId++ : 0, cId = nextId++, pId = nextId++;
        var cs = (img.kind === 'jpeg' && img.comps === 1) ? '/DeviceGray' : '/DeviceRGB';
        W.obj(imgId, '/Type /XObject /Subtype /Image /Width ' + img.w + ' /Height ' + img.h + ' /ColorSpace ' + cs +
          ' /BitsPerComponent 8 /Filter ' + (img.kind === 'jpeg' ? '/DCTDecode' : '/FlateDecode') + (smId ? ' /SMask ' + smId + ' 0 R' : ''), img.data);
        if (smId) W.obj(smId, '/Type /XObject /Subtype /Image /Width ' + img.w + ' /Height ' + img.h + ' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode', img.smask);
        var m = orientMatrix(img.orient, L.cw, L.ch);
        var cm = [m[0], m[1], m[2], m[3], m[4] + L.x, m[5] + L.y].map(num).join(' ');
        W.obj(cId, '', enc.encode('q ' + cm + ' cm /Im0 Do Q'));
        W.obj(pId, '/Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(L.pw) + ' ' + num(L.ph) + '] /Resources << /XObject << /Im0 ' + imgId + ' 0 R >> >> /Contents ' + cId + ' 0 R');
        pages.push(pId);
        modes[img.mode] = (modes[img.mode] || 0) + 1;
      } catch (err) {
        failed.push({ file: files[i], error: err });
      }
    }
    if (!pages.length) return { blob: null, pages: 0, modes: modes, failed: failed };
    var now = new Date();
    var stamp = 'D:' + now.getUTCFullYear() + two(now.getUTCMonth() + 1) + two(now.getUTCDate()) + two(now.getUTCHours()) + two(now.getUTCMinutes()) + two(now.getUTCSeconds()) + 'Z';
    W.obj(1, '/Type /Catalog /Pages 2 0 R');
    W.obj(2, '/Type /Pages /Kids [' + pages.map(function (id) { return id + ' 0 R'; }).join(' ') + '] /Count ' + pages.length);
    W.obj(3, '/Producer (FotoPerfecta) /Creator (FotoPerfecta) /CreationDate (' + stamp + ')');
    return { blob: W.finish(1, 3, nextId - 1), pages: pages.length, modes: modes, failed: failed };
  }

  // Runs the tool: one PDF for all pictures, or one PDF per picture.
  async function runPdf(files, s, tick) {
    var groups = (s.merge === 'each') ? files.map(function (f) { return [f]; }) : [files];
    var results = [], failed = [], done = 0;
    for (var g = 0; g < groups.length; g++) {
      var offset = done;
      var out = await buildPdf(groups[g], s, function (i, name) { return tick(offset + i, name); });
      done += groups[g].length;
      out.failed.forEach(function (f) { failed.push(f); });
      if (!out.blob) continue;
      var stats = [out.pages + (out.pages === 1 ? ' page' : ' pages'), 'Page size: ' + PAGE_NAME[s.pageSize], FP.formatBytes(out.blob.size)];
      if (out.modes.original) stats.push(out.modes.original + (out.modes.original === 1 ? ' JPG added' : ' JPGs added') + ' without re-compressing');
      if (out.modes.lossless) stats.push(out.modes.lossless + (out.modes.lossless === 1 ? ' picture' : ' pictures') + ' kept lossless');
      if (out.modes.compressed) stats.push(out.modes.compressed + (out.modes.compressed === 1 ? ' picture' : ' pictures') + ' compressed');
      if (out.modes.resaved) stats.push(out.modes.resaved + (out.modes.resaved === 1 ? ' picture' : ' pictures') + ' saved as JPG inside the PDF');
      var base = groups[g].length === 1 ? FP.safeName(String(groups[g][0].name).replace(/\.[^.]+$/, ''), 'pictures') : 'pictures';
      results.push({ blob: out.blob, name: base + '.pdf', compare: false, stats: stats });
    }
    return { results: results, failed: failed };
  }

  P.internals = { Writer: Writer, deflate: deflate, layout: layout, orientMatrix: orientMatrix, buildPdf: buildPdf };

  /* ---------- Tool settings ---------- */
  function pdfConfig(kinds, note) {
    return {
      kinds: kinds, multiple: true, maxFiles: 100, reorder: true,
      actionLabel: 'Create PDF', doneWord: 'created', zipName: 'pdf-files.zip', emptyIcon: 'fileText',
      emptyText: 'Add your pictures above, put them in the order you want, then press “Create PDF”.',
      settings: [
        { id: 'merge', type: 'select', label: 'Result', value: 'one', options: [['one', 'One PDF with all pictures'], ['each', 'A separate PDF for each picture']] },
        { id: 'pageSize', type: 'select', label: 'Page size', value: 'a4', options: [['a4', 'A4'], ['letter', 'US Letter'], ['image', 'Same size as the picture']] },
        { id: 'orient', type: 'select', label: 'Page direction', value: 'auto', options: [['auto', 'Automatic (matches each picture)'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], show: function (s) { return s.pageSize !== 'image'; } },
        { id: 'dpi', type: 'select', label: 'Page size is worked out at', value: '150', options: [['72', '72 DPI (large pages)'], ['96', '96 DPI'], ['150', '150 DPI'], ['300', '300 DPI (small pages)']], hint: 'A higher DPI gives a smaller page for the same picture.', show: function (s) { return s.pageSize === 'image'; } },
        { id: 'margin', type: 'select', label: 'Margin', value: '10', options: [['0', 'None'], ['5', 'Small (5 mm)'], ['10', 'Medium (10 mm)'], ['20', 'Large (20 mm)']] },
        { id: 'compress', type: 'select', label: 'Picture quality', value: 'original', options: [['original', 'Original (best quality)'], ['high', 'High (smaller PDF)'], ['medium', 'Medium'], ['small', 'Small PDF']], hint: '“Original” places JPG photos exactly as they are. The other choices shrink the pictures and save them as JPG inside the PDF.' }
      ],
      note: note,
      runAll: runPdf
    };
  }

  var REG = {};
  P.register = function (slug, cfg) { REG[slug] = cfg; };

  var NOTE = 'One picture per page, in the order shown in the list. Use the arrows next to a file to change the order. The PDF is made in your browser and is not uploaded. HEIC photos must be converted first with HEIC to JPG.';
  P.register('image-to-pdf', pdfConfig(['image-raster'], NOTE));
  P.register('jpg-to-pdf', pdfConfig(['image-jpg'], NOTE));
  P.register('png-to-pdf', pdfConfig(['image-png'], NOTE));

    var shot = pdfConfig(['image-raster'],
    'Tip: copy a screenshot to your clipboard (Windows: Win + Shift + S, Mac: Control + Shift + Command + 4), then click on this page and press Ctrl + V (⌘ V on a Mac). Pages are the size of each screenshot, so nothing gets cut or stretched. One picture per page, in the order shown. The PDF is made in your browser and is not uploaded.');
  shot.paste = true;
  shot.emptyText = 'Add screenshots above, or paste one with Ctrl + V. Then press “Create PDF”.';
  shot.settings.forEach(function (f) {
    if (f.id === 'pageSize') f.value = 'image';
    if (f.id === 'dpi') f.value = '96';
    if (f.id === 'margin') f.value = '0';
  });
  P.register('screenshot-to-pdf', shot);

  /* === MORE PDF TOOLS ARE ADDED ABOVE THIS LINE === */

  function boot() {
    var slug = doc.body.getAttribute('data-tool'), root = doc.querySelector('[data-fp-tool-ui]');
    if (!slug || !root || !REG[slug]) return;
    FP.toolkit.mount(root, Object.assign({ slug: slug }, REG[slug]));
  }
  doc.addEventListener('fp:ready', boot);
})(window, document);