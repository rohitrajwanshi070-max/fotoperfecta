/* ============================================================
   FotoPerfecta – javascript/image-tools.js
   Image engine (load, resize, encode) and the settings + run()
   of each image tool. The page layout comes from toolkit.js.
   Everything runs in the browser with built-in canvas features.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  var IT = (FP.imageTools = {});

  /* ---------- Upload "kinds" used by these tools ---------- */
  FP.KINDS['image-web'] = { label: 'Web images', fmt: 'JPG, PNG, WebP', exts: ['jpg', 'jpeg', 'png', 'webp'] };
  FP.KINDS['image-jpg'] = { label: 'JPG', fmt: 'JPG', exts: ['jpg', 'jpeg'] };
  FP.KINDS['image-png'] = { label: 'PNG', fmt: 'PNG', exts: ['png'] };
  FP.KINDS['image-any'] = { label: 'Images', fmt: 'JPG, PNG, WebP, GIF, BMP, SVG, AVIF', exts: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'avif'] };

  IT.MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', bmp: 'image/bmp' };
  IT.EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/bmp': 'bmp' };
  IT.LABEL = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP', 'image/bmp': 'BMP' };

  /* ---------- Engine ---------- */
  IT.load = function (file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) { w = 1024; h = 1024; }          // SVG files without a size
        resolve({ img: img, url: url, w: w, h: h });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('This image could not be opened. The file may be damaged, or your browser may not support this format.'));
      };
      img.src = url;
    });
  };

  IT.checkSize = function (w, h) {
    if (w > 32000 || h > 32000 || w * h > 120000000) {
      throw new Error('This image is too large to process in a browser. Try a smaller size.');
    }
  };

  function makeCanvas(w, h) {
    var c = doc.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // Draws img at dw x dh. Big reductions are done in steps for a smoother result.
  IT.scale = function (img, sw, sh, dw, dh, fill) {
    IT.checkSize(dw, dh);
    var src = img, cw = sw, ch = sh;
    while (cw / 2 >= dw && ch / 2 >= dh) {
      var nw = Math.max(1, Math.floor(cw / 2)), nh = Math.max(1, Math.floor(ch / 2));
      var tmp = makeCanvas(nw, nh), tctx = tmp.getContext('2d');
      tctx.imageSmoothingEnabled = true; tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(src, 0, 0, nw, nh);
      src = tmp; cw = nw; ch = nh;
    }
    var out = makeCanvas(dw, dh), ctx = out.getContext('2d');
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(0, 0, dw, dh); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, dw, dh);
    return out;
  };

  IT.encodeBMP = function (canvas) {
    var w = canvas.width, h = canvas.height;
    var data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    var rowSize = Math.floor((24 * w + 31) / 32) * 4, imgSize = rowSize * h, fileSize = 54 + imgSize;
    var buf = new ArrayBuffer(fileSize), dv = new DataView(buf), u8 = new Uint8Array(buf);
    dv.setUint8(0, 0x42); dv.setUint8(1, 0x4D); dv.setUint32(2, fileSize, true); dv.setUint32(6, 0, true); dv.setUint32(10, 54, true);
    dv.setUint32(14, 40, true); dv.setInt32(18, w, true); dv.setInt32(22, h, true); dv.setUint16(26, 1, true); dv.setUint16(28, 24, true);
    dv.setUint32(30, 0, true); dv.setUint32(34, imgSize, true); dv.setInt32(38, 2835, true); dv.setInt32(42, 2835, true);
    dv.setUint32(46, 0, true); dv.setUint32(50, 0, true);
    for (var y = 0; y < h; y++) {
      var p = 54 + (h - 1 - y) * rowSize;
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        u8[p++] = data[i + 2]; u8[p++] = data[i + 1]; u8[p++] = data[i];
      }
    }
    return new Blob([buf], { type: 'image/bmp' });
  };

  IT.encode = function (canvas, mime, quality) {
    if (mime === 'image/bmp') {
      try { return Promise.resolve(IT.encodeBMP(canvas)); } catch (e) { return Promise.reject(new Error('The BMP file could not be created. The image may be too large.')); }
    }
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) { reject(new Error('The browser could not create this image. It may be too large for this device.')); return; }
        if (blob.type !== mime) { reject(new Error('Your browser cannot create ' + IT.LABEL[mime] + ' files. Please try Chrome, Edge or Firefox, or choose another format.')); return; }
        resolve(blob);
      }, mime, quality);
    });
  };

  // choice: 'keep' | 'jpg' | 'png' | 'webp' | 'bmp'
  IT.pickMime = function (ext, choice) {
    if (choice && choice !== 'keep') return IT.MIME[choice];
    var m = IT.MIME[ext];
    return (!m || m === 'image/bmp') ? 'image/png' : m;
  };

  IT.outName = function (file, mime, suffix) {
    var base = FP.safeName(String(file.name).replace(/\.[^.]+$/, ''), 'image');
    return base + (suffix || '') + '.' + IT.EXT[mime];
  };

  IT.delta = function (before, after) {
    if (!before) return null;
    var p = Math.round((1 - after / before) * 100);
    return p >= 0 ? { text: p + '% smaller', good: p > 0 } : { text: (-p) + '% larger', good: false };
  };

  /* ---------- Tool: Image Compressor ---------- */
  var compressor = {
    kinds: ['image-web'],
    multiple: true,
    actionLabel: 'Compress Images',
    zipName: 'compressed-images.zip',
    settings: [
      { id: 'quality', type: 'range', label: 'Quality', min: 10, max: 100, step: 1, value: 75, unit: '%', hint: 'Lower quality gives a smaller file. Around 70–80% is a good balance for photos.' },
      { id: 'format', type: 'select', label: 'Output format', value: 'keep', options: [['keep', 'Same as original'], ['jpg', 'JPG'], ['webp', 'WebP'], ['png', 'PNG']], hint: 'PNG is lossless, so quality does not change it. For much smaller photos choose JPG or WebP.' },
      { id: 'maxSide', type: 'select', label: 'Limit the longest side', value: '0', options: [['0', 'Keep original size'], ['4096', '4096 px'], ['2560', '2560 px'], ['1920', '1920 px'], ['1280', '1280 px'], ['1024', '1024 px'], ['800', '800 px']] }
    ],
    note: 'Compressed images lose camera and location details (EXIF).',
    run: async function (file, s) {
      var ld = await IT.load(file);
      try {
        var ext = FP.ext(file.name), mime = IT.pickMime(ext, s.format);
        var max = Number(s.maxSide) || 0, longest = Math.max(ld.w, ld.h);
        var scale = max && longest > max ? max / longest : 1;
        var w = Math.max(1, Math.round(ld.w * scale)), h = Math.max(1, Math.round(ld.h * scale));
        var canvas = IT.scale(ld.img, ld.w, ld.h, w, h, mime === 'image/jpeg' ? '#ffffff' : null);
        var blob = await IT.encode(canvas, mime, (s.quality || 75) / 100);
        var sameType = IT.MIME[ext] === mime && scale === 1;
        if (sameType && blob.size >= file.size) {
          return { blob: file, name: file.name, compare: false, beforeBytes: file.size, afterBytes: file.size,
            stats: [FP.formatBytes(file.size), 'Already well optimized, so your original was kept.', w + ' × ' + h + ' px'] };
        }
        return { blob: blob, name: IT.outName(file, mime, '-compressed'), beforeBytes: file.size, afterBytes: blob.size,
          stats: [FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size), IT.delta(file.size, blob.size), w + ' × ' + h + ' px'] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  };

  /* ---------- Tool: Image Resizer ---------- */
  IT.targetSize = function (w0, h0, s) {
    var w, h, scale;
    if (s.mode === 'percent') {
      if (!s.percent || s.percent <= 0) throw new Error('Enter a percentage.');
      scale = s.percent / 100;
      if (s.noEnlarge) scale = Math.min(scale, 1);
      return { w: Math.max(1, Math.round(w0 * scale)), h: Math.max(1, Math.round(h0 * scale)) };
    }
    var wi = s.width, hi = s.height;
    if (!wi && !hi) throw new Error('Enter a width, a height or both.');
    if (s.lock) {
      scale = (wi && hi) ? Math.min(wi / w0, hi / h0) : (wi ? wi / w0 : hi / h0);
      if (s.noEnlarge) scale = Math.min(scale, 1);
      return { w: Math.max(1, Math.round(w0 * scale)), h: Math.max(1, Math.round(h0 * scale)) };
    }
    w = wi || w0; h = hi || h0;
    if (s.noEnlarge) { w = Math.min(w, w0); h = Math.min(h, h0); }
    return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
  };

  var resizer = {
    kinds: ['image-web'],
    multiple: true,
    actionLabel: 'Resize Images',
    zipName: 'resized-images.zip',
    settings: [
      { id: 'mode', type: 'select', label: 'Resize by', value: 'pixels', options: [['pixels', 'Pixels (width and height)'], ['percent', 'Percentage']] },
      { id: 'width', type: 'number', label: 'Width (px)', min: 1, max: 20000, placeholder: 'Auto', show: function (s) { return s.mode === 'pixels'; } },
      { id: 'height', type: 'number', label: 'Height (px)', min: 1, max: 20000, placeholder: 'Auto', show: function (s) { return s.mode === 'pixels'; } },
      { id: 'lock', type: 'checkbox', label: 'Keep aspect ratio', value: true, hint: 'With both sizes set, the image fits inside that box. Turn this off to stretch to the exact size.', show: function (s) { return s.mode === 'pixels'; } },
      { id: 'percent', type: 'number', label: 'Scale (%)', min: 1, max: 1000, value: 50, show: function (s) { return s.mode === 'percent'; } },
      { id: 'noEnlarge', type: 'checkbox', label: 'Do not enlarge small images', value: false },
      { id: 'format', type: 'select', label: 'Output format', value: 'keep', options: [['keep', 'Same as original'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']] },
      { id: 'quality', type: 'range', label: 'Quality', min: 10, max: 100, step: 1, value: 90, unit: '%', show: function (s) { return s.format !== 'png'; } }
    ],
    onReady: function (ui) {
      var first = null;
      ui.onFiles(function (files) {
        first = null; ui.note('');
        if (!files.length) return;
        IT.load(files[0]).then(function (ld) {
          first = { w: ld.w, h: ld.h };
          URL.revokeObjectURL(ld.url);
          ui.note('First image: ' + ld.w + ' × ' + ld.h + ' px');
        }).catch(function () { /* the error is shown when processing */ });
      });
      ui.field('width').addEventListener('input', function () {
        var s = ui.values();
        if (first && s.lock && s.width) ui.setValue('height', Math.round(s.width * first.h / first.w));
      });
      ui.field('height').addEventListener('input', function () {
        var s = ui.values();
        if (first && s.lock && s.height) ui.setValue('width', Math.round(s.height * first.w / first.h));
      });
    },
    run: async function (file, s) {
      var ld = await IT.load(file);
      try {
        var t = IT.targetSize(ld.w, ld.h, s);
        var mime = IT.pickMime(FP.ext(file.name), s.format);
        var canvas = IT.scale(ld.img, ld.w, ld.h, t.w, t.h, mime === 'image/jpeg' ? '#ffffff' : null);
        var blob = await IT.encode(canvas, mime, (s.quality || 90) / 100);
        return { blob: blob, name: IT.outName(file, mime, '-' + t.w + 'x' + t.h), beforeBytes: file.size, afterBytes: blob.size,
          stats: [ld.w + ' × ' + ld.h + ' → ' + t.w + ' × ' + t.h + ' px', FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  };

  /* ---------- Tools: converters ---------- */
  function convertRun(fixedMime) {
    return async function (file, s) {
      var ld = await IT.load(file);
      try {
        var mime = fixedMime || IT.MIME[s.target];
        var needsFill = mime === 'image/jpeg' || mime === 'image/bmp';
        var canvas = IT.scale(ld.img, ld.w, ld.h, ld.w, ld.h, needsFill ? (s.bg || '#ffffff') : null);
        var blob = await IT.encode(canvas, mime, (s.quality || 92) / 100);
        var from = (FP.ext(file.name) || 'file').toUpperCase().replace('JPEG', 'JPG');
        return { blob: blob, name: IT.outName(file, mime), beforeBytes: file.size, afterBytes: blob.size,
          stats: [from + ' → ' + IT.LABEL[mime], FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size), ld.w + ' × ' + ld.h + ' px'] };
      } finally { URL.revokeObjectURL(ld.url); }
    };
  }

  var BG_FIELD = { id: 'bg', type: 'color', label: 'Background for transparent areas', value: '#ffffff', hint: 'JPG and BMP cannot be transparent, so transparent areas are filled with this color.' };

  var jpgToPng = {
    kinds: ['image-jpg'], multiple: true, actionLabel: 'Convert to PNG', zipName: 'png-images.zip',
    settings: [],
    note: 'PNG is lossless, but converting a JPG cannot bring back detail the JPG already lost. PNG files are usually larger.',
    run: convertRun('image/png')
  };

  var pngToJpg = {
    kinds: ['image-png'], multiple: true, actionLabel: 'Convert to JPG', zipName: 'jpg-images.zip',
    settings: [
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 92, unit: '%', hint: 'Higher quality means a larger file.' },
      BG_FIELD
    ],
    run: convertRun('image/jpeg')
  };

  var imageConverter = {
    kinds: ['image-any'], multiple: true, actionLabel: 'Convert Images', zipName: 'converted-images.zip',
    settings: [
      { id: 'target', type: 'select', label: 'Convert to', value: 'png', options: [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP'], ['bmp', 'BMP']] },
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 92, unit: '%', show: function (s) { return s.target === 'jpg' || s.target === 'webp'; } },
      Object.assign({}, BG_FIELD, { show: function (s) { return s.target === 'jpg' || s.target === 'bmp'; } })
    ],
    note: 'Animated GIFs are converted to their first frame. For HEIC or TIFF files use the HEIC to JPG or TIFF Converter pages.',
    run: convertRun(null)
  };

  var webpConverter = {
    kinds: ['image-web'], multiple: true, actionLabel: 'Convert Images', zipName: 'converted-images.zip',
    settings: [
      { id: 'target', type: 'select', label: 'Convert to', value: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], hint: 'Pick JPG or PNG to open WebP files anywhere, or WebP to make JPG and PNG files smaller.' },
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 92, unit: '%', show: function (s) { return s.target === 'jpg' || s.target === 'webp'; } },
      Object.assign({}, BG_FIELD, { show: function (s) { return s.target === 'jpg'; } })
    ],
    note: 'Some browsers cannot create WebP files. If yours cannot, you will see a message and can choose JPG or PNG instead.',
    run: convertRun(null)
  };

  /* ---------- Registry ---------- */
  var REG = {};
  IT.register = function (slug, cfg) { REG[slug] = cfg; };

  IT.register('image-compressor', compressor);
  IT.register('image-resizer', resizer);
  IT.register('jpg-to-png', jpgToPng);
  IT.register('png-to-jpg', pngToJpg);
  IT.register('image-converter', imageConverter);
  IT.register('webp-converter', webpConverter);

    /* ===== Batch 2: more converters and the bulk tools ===== */
  FP.KINDS['image-webp'] = { label: 'WebP', fmt: 'WebP', exts: ['webp'] };
  FP.KINDS['image-gif'] = { label: 'GIF', fmt: 'GIF', exts: ['gif'] };
  FP.KINDS['image-bmp'] = { label: 'BMP', fmt: 'BMP', exts: ['bmp'] };
  FP.KINDS['image-svg'] = { label: 'SVG', fmt: 'SVG', exts: ['svg'] };

  var NOTE_GIF = 'Animated GIFs become a still picture (their first frame).';
  var NOTE_WEBP = 'Some browsers cannot create WebP files. If yours cannot, you will see a message and can choose another format.';

  IT.register('png-to-webp', {
    kinds: ['image-png'], multiple: true, actionLabel: 'Convert to WebP', zipName: 'webp-images.zip',
    settings: [
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 90, unit: '%', hint: 'Transparent areas are kept. Lower quality gives a smaller file.' }
    ],
    note: NOTE_WEBP,
    run: convertRun('image/webp')
  });

  IT.register('jpg-to-webp', {
    kinds: ['image-jpg'], multiple: true, actionLabel: 'Convert to WebP', zipName: 'webp-images.zip',
    settings: [
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 85, unit: '%', hint: 'A JPG is already compressed, so use a fairly high quality and keep your original.' }
    ],
    note: NOTE_WEBP,
    run: convertRun('image/webp')
  });

  IT.register('webp-to-jpg', {
    kinds: ['image-webp'], multiple: true, actionLabel: 'Convert to JPG', zipName: 'jpg-images.zip',
    settings: [
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 92, unit: '%', hint: 'Higher quality means a larger file.' },
      BG_FIELD
    ],
    note: 'Animated WebP files become a still picture (their first frame).',
    run: convertRun('image/jpeg')
  });

  IT.register('gif-to-png', {
    kinds: ['image-gif'], multiple: true, actionLabel: 'Convert to PNG', zipName: 'png-images.zip',
    settings: [],
    note: NOTE_GIF + ' Transparent areas are kept.',
    run: convertRun('image/png')
  });

  IT.register('gif-to-jpg', {
    kinds: ['image-gif'], multiple: true, actionLabel: 'Convert to JPG', zipName: 'jpg-images.zip',
    settings: [
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 92, unit: '%', hint: 'Higher quality means a larger file.' },
      BG_FIELD
    ],
    note: NOTE_GIF,
    run: convertRun('image/jpeg')
  });

  IT.register('bmp-converter', {
    kinds: ['image-bmp'], multiple: true, actionLabel: 'Convert Images', zipName: 'converted-images.zip',
    settings: [
      { id: 'target', type: 'select', label: 'Convert to', value: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], hint: 'JPG is best for photos. PNG keeps every pixel and suits graphics.' },
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 90, unit: '%', show: function (s) { return s.target !== 'png'; } },
      Object.assign({}, BG_FIELD, { show: function (s) { return s.target === 'jpg'; } })
    ],
    note: 'BMP files are usually very large, so the converted files are normally much smaller.',
    run: convertRun(null)
  });

  /* SVG to PNG: the SVG is re-sized first, so the PNG stays sharp at any size. */
  IT.svgSize = function (svg) {
    function num(v) {
      var m = /^\s*([\d.]+)\s*(px)?\s*$/i.exec(v || '');
      return m ? parseFloat(m[1]) : 0;
    }
    var w = num(svg.getAttribute('width')), h = num(svg.getAttribute('height'));
    var vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if ((!w || !h) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
      if (w && !h) h = w * vb[3] / vb[2];
      else if (h && !w) w = h * vb[2] / vb[3];
      else { w = vb[2]; h = vb[3]; }
    }
    return { w: Math.round(w) || 512, h: Math.round(h) || 512 };
  };

  IT.register('svg-to-png', {
    kinds: ['image-svg'], multiple: true, actionLabel: 'Convert to PNG', zipName: 'png-from-svg.zip',
    settings: [
      { id: 'scale', type: 'select', label: 'Output size', value: '2', options: [['1', '1× (original size)'], ['2', '2×'], ['3', '3×'], ['4', '4×'], ['custom', 'Custom width']], hint: 'A PNG is made of pixels, so choose a larger size if you need it sharp when printed or zoomed.' },
      { id: 'width', type: 'number', label: 'Width (px)', min: 1, max: 8000, value: 1024, show: function (s) { return s.scale === 'custom'; } },
      { id: 'transparent', type: 'checkbox', label: 'Transparent background', value: true },
      { id: 'bg', type: 'color', label: 'Background color', value: '#ffffff', show: function (s) { return !s.transparent; } }
    ],
    note: 'SVG files that depend on fonts or pictures stored elsewhere may look slightly different, because browsers do not load outside files into an image.',
    run: async function (file, s) {
      var text = await file.text();
      var parsed = new DOMParser().parseFromString(text, 'image/svg+xml');
      var svg = parsed.documentElement;
      if (!svg || svg.nodeName.toLowerCase() !== 'svg' || parsed.querySelector('parsererror')) {
        throw new Error('This SVG file could not be read. It may be damaged or not a valid SVG.');
      }
      var size = IT.svgSize(svg), tw, th;
      if (s.scale === 'custom') {
        if (!s.width) throw new Error('Enter a width in pixels.');
        tw = Math.round(s.width);
        th = Math.max(1, Math.round(tw * size.h / size.w));
      } else {
        var k = Number(s.scale) || 1;
        tw = Math.round(size.w * k);
        th = Math.round(size.h * k);
      }
      IT.checkSize(tw, th);
      if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 ' + size.w + ' ' + size.h);
      svg.setAttribute('width', String(tw));
      svg.setAttribute('height', String(th));
      var svgBlob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
      var ld = await IT.load(svgBlob);
      try {
        var canvas = IT.scale(ld.img, ld.w, ld.h, tw, th, s.transparent ? null : (s.bg || '#ffffff'));
        var out = await IT.encode(canvas, 'image/png');
        return { blob: out, name: IT.outName(file, 'image/png'), compare: false,
          stats: ['SVG → PNG', tw + ' × ' + th + ' px', FP.formatBytes(out.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* Bulk tools reuse the single-image tools and allow bigger batches. */
  IT.register('bulk-image-compressor', Object.assign({}, compressor, {
    maxFiles: 100,
    actionLabel: 'Compress All Images',
    zipName: 'compressed-images.zip',
    settings: compressor.settings.concat([
      { id: 'keepNames', type: 'checkbox', label: 'Keep the original file names', value: false, hint: 'Otherwise “-compressed” is added to each name.' }
    ]),
    note: 'Large batches use your device’s memory. If the page slows down, process fewer files at a time. Camera and location details (EXIF) are removed.',
    run: function (file, s) {
      return compressor.run(file, s).then(function (r) {
        if (s.keepNames) r.name = r.name.replace(/-compressed(\.[^.]+)$/, '$1');
        return r;
      });
    }
  }));

  IT.register('bulk-image-resizer', Object.assign({}, resizer, {
    maxFiles: 100,
    actionLabel: 'Resize All Images',
    zipName: 'resized-images.zip',
    settings: [
      { id: 'mode', type: 'select', label: 'Resize by', value: 'pixels', options: [['pixels', 'Pixels (fit inside a size)'], ['percent', 'Percentage']] },
      { id: 'width', type: 'number', label: 'Maximum width (px)', min: 1, max: 20000, value: 1200, placeholder: 'Auto', show: function (s) { return s.mode === 'pixels'; } },
      { id: 'height', type: 'number', label: 'Maximum height (px)', min: 1, max: 20000, placeholder: 'Auto', show: function (s) { return s.mode === 'pixels'; } },
      { id: 'lock', type: 'checkbox', label: 'Keep aspect ratio', value: true, hint: 'Each image is scaled to fit inside this size, so pictures of different shapes are not stretched. Turn it off to force every image to exactly this width and height.', show: function (s) { return s.mode === 'pixels'; } },
      { id: 'percent', type: 'number', label: 'Scale (%)', min: 1, max: 1000, value: 50, show: function (s) { return s.mode === 'percent'; } },
      { id: 'noEnlarge', type: 'checkbox', label: 'Do not enlarge small images', value: true },
      { id: 'format', type: 'select', label: 'Output format', value: 'keep', options: [['keep', 'Same as original'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']] },
      { id: 'quality', type: 'range', label: 'Quality', min: 10, max: 100, step: 1, value: 90, unit: '%', show: function (s) { return s.format !== 'png'; } },
      { id: 'keepNames', type: 'checkbox', label: 'Keep the original file names', value: false, hint: 'Otherwise the new size, such as “-1200x800”, is added to each name.' }
    ],
    note: 'Large batches use your device’s memory. If the page slows down, process fewer files at a time.',
    onReady: function (ui) {
      ui.onFiles(function (files) {
        ui.note(files.length ? files.length + (files.length === 1 ? ' image selected' : ' images selected') : '');
      });
    },
    run: function (file, s) {
      return resizer.run(file, s).then(function (r) {
        if (s.keepNames) r.name = r.name.replace(/-\d+x\d+(\.[^.]+)$/, '$1');
        return r;
      });
    }
  }));

    /* ===== Batch 3: file size, upscale, rotate, flip, and inspect tools ===== */
  var K = FP.toolkit;
  FP.KINDS['image-raster'] = { label: 'Images', fmt: 'JPG, PNG, WebP, GIF, BMP, AVIF', exts: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif'] };

  var FORMAT_FIELD = { id: 'format', type: 'select', label: 'Output format', value: 'keep', options: [['keep', 'Same as original'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], hint: 'GIF, BMP and AVIF files become PNG when you keep the original format.' };
  function qualityField(v) {
    return { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: v, unit: '%', show: function (s) { return s.format !== 'png'; } };
  }

  /* ---------- Padding: reach an exact file size without touching the picture ---------- */
  var FILL = new Uint8Array(65536).fill(32);
  function fillParts(n) {
    var parts = [];
    while (n > 0) {
      var k = Math.min(n, FILL.length);
      parts.push(k === FILL.length ? FILL : FILL.subarray(0, k));
      n -= k;
    }
    return parts;
  }

  // JPG: extra "comment" segments, which every viewer ignores
  IT.padJpeg = async function (blob, target) {
    var u8 = new Uint8Array(await blob.arrayBuffer());
    if (u8.length < 4 || u8[0] !== 0xFF || u8[1] !== 0xD8) throw new Error('This JPG file looks damaged, so padding could not be added.');
    var pos = 2;
    while (pos + 4 <= u8.length && u8[pos] === 0xFF && u8[pos + 1] >= 0xE0 && u8[pos + 1] <= 0xEF) {
      pos += 2 + ((u8[pos + 2] << 8) | u8[pos + 3]);          // keep the camera/JFIF headers first
    }
    if (pos > u8.length) pos = 2;
    var need = target - u8.length, parts = [u8.subarray(0, pos)];
    while (need >= 4) {
      var seg = Math.min(need, 65537), left = need - seg;
      if (left > 0 && left < 4) seg -= 4;
      var payload = seg - 4;
      parts.push(new Uint8Array([0xFF, 0xFE, ((payload + 2) >> 8) & 0xFF, (payload + 2) & 0xFF]));
      Array.prototype.push.apply(parts, fillParts(payload));
      need -= seg;
    }
    parts.push(u8.subarray(pos));
    return new Blob(parts, { type: 'image/jpeg' });
  };

  // PNG: one extra text chunk, which every viewer ignores
  IT.padPng = async function (blob, target) {
    var u8 = new Uint8Array(await blob.arrayBuffer());
    var sig = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    for (var i = 0; i < 8; i++) {
      if (u8[i] !== sig[i]) throw new Error('This PNG file looks damaged, so padding could not be added.');
    }
    var ihdrLen = ((u8[8] << 24) | (u8[9] << 16) | (u8[10] << 8) | u8[11]) >>> 0;
    var pos = 8 + 12 + ihdrLen;                                 // signature + IHDR chunk
    var need = target - u8.length;
    if (need < 20) return blob;
    var p = need - 20;
    var head = new Uint8Array([0x74, 0x45, 0x58, 0x74, 0x43, 0x6F, 0x6D, 0x6D, 0x65, 0x6E, 0x74, 0x00]);  // tEXt + "Comment" + 0
    var crc = K.crc32(head), fills = fillParts(p);
    fills.forEach(function (f) { crc = K.crc32(f, crc); });
    var len = p + 8;
    var lenB = new Uint8Array([(len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255]);
    var crcB = new Uint8Array([(crc >>> 24) & 255, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255]);
    return new Blob([u8.subarray(0, pos), lenB, head].concat(fills, [crcB, u8.subarray(pos)]), { type: 'image/png' });
  };

  IT.pad = function (blob, target, mime) {
    return mime === 'image/jpeg' ? IT.padJpeg(blob, target) : IT.padPng(blob, target);
  };

  IT.register('increase-image-size', {
    kinds: ['image-web'], multiple: true, actionLabel: 'Increase File Size', zipName: 'increased-size-images.zip',
    settings: [
      { id: 'size', type: 'number', label: 'Target file size', min: 1, max: 51200, value: 200, hint: 'The size you want the file to reach (up to 50 MB).' },
      { id: 'unit', type: 'select', label: 'Unit', value: 'KB', options: [['KB', 'KB (kilobytes)'], ['MB', 'MB (megabytes)']], hint: '1 KB = 1,024 bytes and 1 MB = 1,024 KB.' },
      { id: 'method', type: 'select', label: 'How to reach it', value: 'pad', options: [['pad', 'Add padding (picture stays identical)'], ['enlarge', 'Enlarge the picture, then fine-tune']], hint: 'Padding adds harmless extra data that viewers ignore. Enlarging adds real pixels first, then pads the rest.' },
      { id: 'format', type: 'select', label: 'Output format', value: 'keep', options: [['keep', 'Same as original (WebP becomes PNG)'], ['jpg', 'JPG'], ['png', 'PNG']] }
    ],
    note: 'This changes the file size, not how sharp the picture looks. Exact sizes are usually reached, but cannot always be guaranteed, and some websites re-compress or strip extra data when you upload.',
    run: async function (file, s) {
      if (!s.size || s.size <= 0) throw new Error('Enter the file size you want.');
      var target = Math.round(s.size * (s.unit === 'MB' ? 1048576 : 1024));
      if (target > 52428800) throw new Error('The target size is limited to 50 MB.');
      var ext = FP.ext(file.name), isJpg = ext === 'jpg' || ext === 'jpeg';
      var mime = s.format === 'jpg' ? 'image/jpeg' : s.format === 'png' ? 'image/png' : (isJpg ? 'image/jpeg' : 'image/png');
      var untouched = (mime === 'image/jpeg' && isJpg) || (mime === 'image/png' && ext === 'png');
      var label = s.size + s.unit;
      var fill = mime === 'image/jpeg' ? '#ffffff' : null;
      var ld = await IT.load(file);
      try {
        var w = ld.w, h = ld.h, base;
        if (s.method === 'enlarge') {
          var enc = async function (k) {
            var ww = Math.max(1, Math.round(ld.w * k)), hh = Math.max(1, Math.round(ld.h * k));
            var c = IT.scale(ld.img, ld.w, ld.h, ww, hh, fill);
            return { blob: await IT.encode(c, mime, 0.92), w: ww, h: hh };
          };
          var cur = await enc(1);
          if (cur.blob.size < target) {
            var kMax = Math.min(8, Math.sqrt(36e6 / (ld.w * ld.h)), 16000 / Math.max(ld.w, ld.h));
            if (kMax > 1.02) {
              var top = await enc(kMax);
              if (top.blob.size <= target) {
                cur = top;
              } else {
                var lo = 1, hi = kMax;
                for (var i = 0; i < 9; i++) {
                  var mid = (lo + hi) / 2, t = await enc(mid);
                  if (t.blob.size <= target) { lo = mid; cur = t; } else { hi = mid; }
                  await K.tick();
                }
              }
            }
          }
          base = cur.blob; w = cur.w; h = cur.h;
        } else if (untouched) {
          base = file;
        } else {
          base = await IT.encode(IT.scale(ld.img, ld.w, ld.h, ld.w, ld.h, fill), mime, 0.95);
        }
        if (base.size >= target) {
          return { blob: base, name: base === file ? file.name : IT.outName(file, mime, '-' + label), compare: false, beforeBytes: file.size, afterBytes: base.size,
            stats: [FP.formatBytes(file.size) + ' → ' + FP.formatBytes(base.size), 'Already at or above ' + label + ', so nothing was added.', w + ' × ' + h + ' px'] };
        }
        var out = await IT.pad(base, target, mime);
        var diff = Math.abs(out.size - target);
        return { blob: out, name: IT.outName(file, mime, '-' + label), compare: false, beforeBytes: file.size, afterBytes: out.size,
          stats: [FP.formatBytes(file.size) + ' → ' + FP.formatBytes(out.size),
            diff === 0 ? { text: 'Exactly ' + label, good: true } : 'Within ' + diff + ' bytes of ' + label,
            w + ' × ' + h + ' px' + (w !== ld.w ? ' (enlarged)' : ' (unchanged)'),
            'Padding: +' + FP.formatBytes(out.size - base.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* ---------- Image Upscaler: Lanczos resampling in the browser (not AI) ---------- */
  function lz(x) {
    if (x === 0) return 1;
    if (x <= -3 || x >= 3) return 0;
    var p = Math.PI * x;
    return 3 * Math.sin(p) * Math.sin(p / 3) / (p * p);
  }

  IT.lanczosWeights = function (srcLen, dstLen) {
    var T = 6, scale = srcLen / dstLen, idx = new Int32Array(dstLen * T), wts = new Float32Array(dstLen * T);
    for (var i = 0; i < dstLen; i++) {
      var center = (i + 0.5) * scale - 0.5, start = Math.floor(center) - 2, sum = 0, j;
      for (j = 0; j < T; j++) {
        var x = start + j, wv = lz(x - center);
        idx[i * T + j] = x < 0 ? 0 : (x > srcLen - 1 ? srcLen - 1 : x);
        wts[i * T + j] = wv;
        sum += wv;
      }
      for (j = 0; j < T; j++) wts[i * T + j] /= sum;
    }
    return { idx: idx, wts: wts };
  };

  // src: RGBA bytes of the original. Works in horizontal bands so memory use stays small.
  IT.lanczosResize = async function (src, sw, sh, dw, dh) {
    var T = 6, BAND = 128, wx = IT.lanczosWeights(sw, dw), wy = IT.lanczosWeights(sh, dh);
    var out = new Uint8ClampedArray(dw * dh * 4);
    var tmp = new Float32Array(dw * (BAND + 10) * 4);
    var i, x, y, k, sy, r, g, b, a, si, wg, al, f, o, rowS, rowT, inv;
    for (var y0 = 0; y0 < dh; y0 += BAND) {
      var y1 = Math.min(dh, y0 + BAND), smin = sh, smax = 0;
      for (i = y0 * T; i < y1 * T; i++) {
        var v = wy.idx[i];
        if (v < smin) smin = v;
        if (v > smax) smax = v;
      }
      for (sy = smin; sy <= smax; sy++) {
        rowS = sy * sw * 4; rowT = (sy - smin) * dw * 4;
        for (x = 0; x < dw; x++) {
          r = g = b = a = 0;
          for (k = 0; k < T; k++) {
            si = rowS + wx.idx[x * T + k] * 4; wg = wx.wts[x * T + k]; al = src[si + 3];
            f = wg * al / 255;
            r += src[si] * f; g += src[si + 1] * f; b += src[si + 2] * f; a += wg * al;
          }
          o = rowT + x * 4;
          tmp[o] = r; tmp[o + 1] = g; tmp[o + 2] = b; tmp[o + 3] = a;
        }
      }
      for (y = y0; y < y1; y++) {
        for (x = 0; x < dw; x++) {
          r = g = b = a = 0;
          for (k = 0; k < T; k++) {
            o = ((wy.idx[y * T + k] - smin) * dw + x) * 4; wg = wy.wts[y * T + k];
            r += tmp[o] * wg; g += tmp[o + 1] * wg; b += tmp[o + 2] * wg; a += tmp[o + 3] * wg;
          }
          o = (y * dw + x) * 4;
          if (a > 0.5) { inv = 255 / a; out[o] = r * inv; out[o + 1] = g * inv; out[o + 2] = b * inv; out[o + 3] = a; }
        }
      }
      await K.tick();
    }
    return out;
  };

  IT.sharpen = async function (data, w, h, amount) {
    var src = new Uint8ClampedArray(data), x, y, c;
    for (y = 0; y < h; y++) {
      var yu = (y > 0 ? y - 1 : 0) * w, yc = y * w, yd = (y < h - 1 ? y + 1 : h - 1) * w;
      for (x = 0; x < w; x++) {
        var xl = x > 0 ? x - 1 : 0, xr = x < w - 1 ? x + 1 : w - 1;
        var i = (yc + x) * 4, n1 = (yu + xl) * 4, n2 = (yu + x) * 4, n3 = (yu + xr) * 4;
        var m1 = (yc + xl) * 4, m3 = (yc + xr) * 4, p1 = (yd + xl) * 4, p2 = (yd + x) * 4, p3 = (yd + xr) * 4;
        for (c = 0; c < 3; c++) {
          var blur = (4 * src[i + c] + 2 * (src[n2 + c] + src[m1 + c] + src[m3 + c] + src[p2 + c]) + src[n1 + c] + src[n3 + c] + src[p1 + c] + src[p3 + c]) / 16;
          data[i + c] = src[i + c] + amount * (src[i + c] - blur);
        }
      }
      if ((y & 127) === 0) await K.tick();
    }
  };

  IT.register('image-upscaler', {
    kinds: ['image-raster'], multiple: true, maxFiles: 20, actionLabel: 'Enlarge Images', zipName: 'enlarged-images.zip',
    settings: [
      { id: 'scale', type: 'select', label: 'Enlarge by', value: '2', options: [['2', '2×'], ['3', '3×'], ['4', '4×'], ['custom', 'Custom width']], hint: 'The aspect ratio is always kept.' },
      { id: 'width', type: 'number', label: 'New width (px)', min: 1, max: 10000, value: 2000, show: function (s) { return s.scale === 'custom'; } },
      { id: 'sharpen', type: 'select', label: 'Sharpen after enlarging', value: 'light', options: [['none', 'None'], ['light', 'Light'], ['strong', 'Strong']], hint: 'Enlarging softens edges a little. A light sharpen usually looks best.' },
      FORMAT_FIELD,
      qualityField(95)
    ],
    note: 'This is standard high-quality enlargement (Lanczos resampling) in your browser. It makes pictures bigger and smooth, but it cannot invent real detail. AI upscaling needs an AI model or external service, which this tool does not use. Large images can take several seconds.',
    run: async function (file, s) {
      var ld = await IT.load(file);
      try {
        var tw, th;
        if (s.scale === 'custom') {
          if (!s.width) throw new Error('Enter the new width in pixels.');
          tw = Math.round(s.width); th = Math.max(1, Math.round(tw * ld.h / ld.w));
          if (tw <= ld.w) throw new Error('Choose a width larger than the original (' + ld.w + ' px).');
        } else {
          var k = Number(s.scale) || 2;
          tw = Math.round(ld.w * k); th = Math.round(ld.h * k);
        }
        if (tw * th > 25e6) {
          throw new Error('The result would be ' + tw + ' × ' + th + ' px (' + Math.round(tw * th / 1e6) + ' megapixels), which is too large for a browser. Choose a smaller scale or a smaller image.');
        }
        var sc = doc.createElement('canvas');
        sc.width = ld.w; sc.height = ld.h;
        var sctx = sc.getContext('2d');
        sctx.drawImage(ld.img, 0, 0, ld.w, ld.h);
        var srcData = sctx.getImageData(0, 0, ld.w, ld.h).data, out;
        try {
          out = await IT.lanczosResize(srcData, ld.w, ld.h, tw, th);
          if (s.sharpen && s.sharpen !== 'none') await IT.sharpen(out, tw, th, s.sharpen === 'strong' ? 0.9 : 0.5);
        } catch (e) {
          if (e instanceof RangeError) throw new Error('Your device ran out of memory for this size. Try a smaller scale or a smaller image.');
          throw e;
        }
        var mime = IT.pickMime(FP.ext(file.name), s.format);
        var raw = doc.createElement('canvas');
        raw.width = tw; raw.height = th;
        raw.getContext('2d').putImageData(new ImageData(out, tw, th), 0, 0);
        var canvas = raw;
        if (mime === 'image/jpeg') {
          canvas = doc.createElement('canvas');
          canvas.width = tw; canvas.height = th;
          var cx = canvas.getContext('2d');
          cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, tw, th); cx.drawImage(raw, 0, 0);
        }
        var blob = await IT.encode(canvas, mime, (s.quality || 95) / 100);
        return { blob: blob, name: IT.outName(file, mime, '-' + tw + 'x' + th), beforeBytes: file.size, afterBytes: blob.size,
          stats: [ld.w + ' × ' + ld.h + ' → ' + tw + ' × ' + th + ' px', FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* ---------- Image Rotator ---------- */
  IT.register('image-rotator', {
    kinds: ['image-raster'], multiple: true, actionLabel: 'Rotate Images', zipName: 'rotated-images.zip',
    settings: [
      { id: 'angle', type: 'select', label: 'Rotate', value: '90', options: [['90', '90° clockwise'], ['270', '90° counter-clockwise'], ['180', '180°'], ['custom', 'Custom angle']] },
      { id: 'custom', type: 'number', label: 'Angle in degrees (clockwise)', min: -360, max: 360, value: 15, hint: 'Use a negative number to turn counter-clockwise.', show: function (s) { return s.angle === 'custom'; } },
      { id: 'transparent', type: 'checkbox', label: 'Transparent corners', value: true, hint: 'Works for PNG and WebP. JPG cannot be transparent.', show: function (s) { return s.angle === 'custom'; } },
      { id: 'bg', type: 'color', label: 'Corner color', value: '#ffffff', hint: 'Used for JPG, or when “Transparent corners” is off.', show: function (s) { return s.angle === 'custom'; } },
      FORMAT_FIELD,
      qualityField(92)
    ],
    note: 'JPG files are saved again, so use a high quality. Camera details (EXIF) are removed. Photos that were tagged as rotated by the camera are shown the right way up first.',
    run: async function (file, s) {
      var ld = await IT.load(file);
      try {
        var deg = s.angle === 'custom' ? s.custom : Number(s.angle);
        if (deg === null || isNaN(deg)) throw new Error('Enter an angle in degrees.');
        var norm = ((deg % 360) + 360) % 360, rad = norm * Math.PI / 180;
        var cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad)), right = norm % 90 === 0;
        var w = ld.w, h = ld.h, swap = norm % 180 !== 0;
        var nw = right ? (swap ? h : w) : Math.ceil(w * cos + h * sin);
        var nh = right ? (swap ? w : h) : Math.ceil(w * sin + h * cos);
        IT.checkSize(nw, nh);
        var mime = IT.pickMime(FP.ext(file.name), s.format);
        var canvas = doc.createElement('canvas');
        canvas.width = nw; canvas.height = nh;
        var ctx = canvas.getContext('2d');
        var fill = null;
        if (mime === 'image/jpeg') fill = right ? '#ffffff' : (s.bg || '#ffffff');
        else if (!right && s.transparent === false) fill = s.bg || '#ffffff';
        if (fill) { ctx.fillStyle = fill; ctx.fillRect(0, 0, nw, nh); }
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.translate(nw / 2, nh / 2);
        ctx.rotate(rad);
        ctx.drawImage(ld.img, -w / 2, -h / 2, w, h);
        var blob = await IT.encode(canvas, mime, (s.quality || 92) / 100);
        return { blob: blob, name: IT.outName(file, mime, '-rotated'), compare: nw === w && nh === h, beforeBytes: file.size, afterBytes: blob.size,
          stats: [w + ' × ' + h + ' → ' + nw + ' × ' + nh + ' px', 'Rotated ' + (Math.round(norm * 100) / 100) + '° clockwise', FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* ---------- Image Flipper ---------- */
  IT.register('image-flipper', {
    kinds: ['image-raster'], multiple: true, actionLabel: 'Flip Images', zipName: 'flipped-images.zip',
    settings: [
      { id: 'dir', type: 'select', label: 'Flip', value: 'h', options: [['h', 'Horizontally (mirror left–right)'], ['v', 'Vertically (upside down)'], ['both', 'Both ways']] },
      FORMAT_FIELD,
      qualityField(92)
    ],
    note: 'Text in a flipped picture will read backwards. JPG files are saved again, so use a high quality.',
    run: async function (file, s) {
      var ld = await IT.load(file);
      try {
        IT.checkSize(ld.w, ld.h);
        var mime = IT.pickMime(FP.ext(file.name), s.format);
        var sx = (s.dir === 'h' || s.dir === 'both') ? -1 : 1, sy = (s.dir === 'v' || s.dir === 'both') ? -1 : 1;
        var canvas = doc.createElement('canvas');
        canvas.width = ld.w; canvas.height = ld.h;
        var ctx = canvas.getContext('2d');
        if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, ld.w, ld.h); }
        ctx.translate(sx < 0 ? ld.w : 0, sy < 0 ? ld.h : 0);
        ctx.scale(sx, sy);
        ctx.drawImage(ld.img, 0, 0, ld.w, ld.h);
        var blob = await IT.encode(canvas, mime, (s.quality || 92) / 100);
        var label = s.dir === 'h' ? 'Flipped horizontally' : s.dir === 'v' ? 'Flipped vertically' : 'Flipped both ways';
        return { blob: blob, name: IT.outName(file, mime, '-flipped'), beforeBytes: file.size, afterBytes: blob.size,
          stats: [label, ld.w + ' × ' + ld.h + ' px', FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* ---------- Checkers (resolution and DPI): show facts, nothing to download ---------- */
  var FMT = { jpeg: 'JPG', png: 'PNG', gif: 'GIF', webp: 'WebP', bmp: 'BMP', svg: 'SVG', avif: 'AVIF', heic: 'HEIC', tiff: 'TIFF', ico: 'ICO' };

  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  IT.ratio = function (w, h) {
    var g = gcd(w, h), a = w / g, b = h / g;
    return (a > 40 || b > 40) ? (w / h).toFixed(2) + ' : 1' : a + ' : ' + b;
  };
  IT.printSize = function (w, h, dpi) {
    return (w / dpi).toFixed(2) + ' × ' + (h / dpi).toFixed(2) + ' in (' + (w / dpi * 2.54).toFixed(1) + ' × ' + (h / dpi * 2.54).toFixed(1) + ' cm)';
  };
  function infoResult(file, rows) {
    return { name: file.name, info: { rows: rows, text: file.name + '\n' + rows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n') } };
  }
  function formatLabel(type, file) { return FMT[type] || (FP.ext(file.name) || 'Unknown').toUpperCase(); }

  IT.register('image-resolution-checker', {
    kinds: ['image-any'], multiple: true, actionLabel: 'Check Images', doneWord: 'checked', emptyText: 'Add your images above, then press “Check Images” to see their size in pixels.',
    settings: [],
    note: 'Resolution is the number of pixels in a picture. The more pixels, the larger and sharper it can be printed.',
    run: async function (file) {
      var type = await FP.sniff(file);
      var rows = [['File size', FP.formatBytes(file.size)], ['Format', formatLabel(type, file)]];
      if (type === 'svg') {
        rows.push(['Type', 'Vector graphic. It has no fixed number of pixels and stays sharp at any size.']);
        try {
          var parsed = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
          var sz = IT.svgSize(parsed.documentElement);
          rows.push(['Declared size', sz.w + ' × ' + sz.h + ' px']);
        } catch (e) { /* the size is optional */ }
        return infoResult(file, rows);
      }
      var ld = await IT.load(file);
      try {
        var w = ld.w, h = ld.h;
        rows.push(['Width × height', w + ' × ' + h + ' px'],
          ['Total pixels', (w * h).toLocaleString('en') + ' (' + (w * h / 1e6).toFixed(2) + ' megapixels)'],
          ['Aspect ratio', IT.ratio(w, h)],
          ['Orientation', w === h ? 'Square' : (w > h ? 'Landscape' : 'Portrait')]);
        [300, 150, 72].forEach(function (d) { rows.push(['Print size at ' + d + ' DPI', IT.printSize(w, h, d)]); });
        return infoResult(file, rows);
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* Reads the DPI that is stored inside JPG (JFIF and EXIF), PNG (pHYs) and BMP files. */
  function exifDpi(dv, tiff) {
    var bo = dv.getUint16(tiff), le = bo === 0x4949;
    if (!le && bo !== 0x4D4D) return null;
    var ifd = tiff + dv.getUint32(tiff + 4, le), n = dv.getUint16(ifd, le), x = null, y = null, unit = 2;
    for (var i = 0; i < n; i++) {
      var e = ifd + 2 + i * 12;
      if (e + 12 > dv.byteLength) break;
      var tag = dv.getUint16(e, le);
      if (tag === 0x011A || tag === 0x011B) {
        var off = tiff + dv.getUint32(e + 8, le);
        if (off + 8 > dv.byteLength) continue;
        var num = dv.getUint32(off, le), den = dv.getUint32(off + 4, le), val = den ? num / den : null;
        if (tag === 0x011A) x = val; else y = val;
      } else if (tag === 0x0128) {
        unit = dv.getUint16(e + 8, le);
      }
    }
    if (!x || !y || unit === 1) return null;
    return unit === 3 ? { x: x * 2.54, y: y * 2.54 } : { x: x, y: y };
  }

  function dpiText(x, y) {
    var a = Math.round(x), b = Math.round(y);
    return a === b ? a + ' DPI' : a + ' × ' + b + ' DPI';
  }

  IT.readDpi = async function (file) {
    var type = await FP.sniff(file), found = [], canStore = type === 'jpeg' || type === 'png' || type === 'bmp';
    if (!canStore) return { type: type, found: found, canStore: false };
    var buf = await file.slice(0, 1048576).arrayBuffer(), u8 = new Uint8Array(buf), dv = new DataView(buf), pos, len, i;
    try {
      if (type === 'jpeg') {
        pos = 2;
        while (pos + 4 <= u8.length && u8[pos] === 0xFF) {
          var mk = u8[pos + 1];
          if (mk === 0xDA || mk === 0xD9) break;
          if (mk === 0xFF) { pos++; continue; }
          len = dv.getUint16(pos + 2);
          if (len < 2) break;
          var seg = pos + 4;
          if (mk === 0xE0 && String.fromCharCode(u8[seg], u8[seg + 1], u8[seg + 2], u8[seg + 3]) === 'JFIF') {
            var units = u8[seg + 7], xd = dv.getUint16(seg + 8), yd = dv.getUint16(seg + 10);
            if (units === 1) found.push({ source: 'JFIF header', x: xd, y: yd, text: dpiText(xd, yd) });
            else if (units === 2) found.push({ source: 'JFIF header', x: xd * 2.54, y: yd * 2.54, text: dpiText(xd * 2.54, yd * 2.54) });
            else found.push({ source: 'JFIF header', x: null, y: null, text: 'No units stored (only an aspect ratio of ' + xd + ':' + yd + ')' });
          }
          if (mk === 0xE1 && String.fromCharCode(u8[seg], u8[seg + 1], u8[seg + 2], u8[seg + 3]) === 'Exif') {
            var ex = exifDpi(dv, seg + 6);
            if (ex) found.push({ source: 'EXIF data', x: ex.x, y: ex.y, text: dpiText(ex.x, ex.y) });
          }
          pos += 2 + len;
        }
      } else if (type === 'png') {
        pos = 8;
        while (pos + 12 <= u8.length) {
          len = dv.getUint32(pos);
          var ct = String.fromCharCode(u8[pos + 4], u8[pos + 5], u8[pos + 6], u8[pos + 7]);
          if (ct === 'pHYs') {
            var px = dv.getUint32(pos + 8), py = dv.getUint32(pos + 12);
            if (u8[pos + 16] === 1) found.push({ source: 'PNG pHYs chunk', x: px * 0.0254, y: py * 0.0254, text: dpiText(px * 0.0254, py * 0.0254) });
            else found.push({ source: 'PNG pHYs chunk', x: null, y: null, text: 'No unit stored (only an aspect ratio)' });
            break;
          }
          if (ct === 'IDAT' || ct === 'IEND') break;
          pos += 12 + len;
        }
      } else if (type === 'bmp' && u8.length >= 46) {
        var bx = dv.getInt32(38, true), by = dv.getInt32(42, true);
        if (bx > 0 && by > 0) found.push({ source: 'BMP header', x: bx * 0.0254, y: by * 0.0254, text: dpiText(bx * 0.0254, by * 0.0254) });
      }
    } catch (e) { /* a damaged header simply means nothing was found */ }
    return { type: type, found: found, canStore: true };
  };

  IT.register('image-dpi-checker', {
    kinds: ['image-any'], multiple: true, actionLabel: 'Check DPI', doneWord: 'checked', emptyText: 'Add your images above, then press “Check DPI” to see the DPI stored in each file.',
    settings: [],
    note: 'DPI is only a note inside the file about the intended print size. It does not change how many pixels the picture has or how sharp it looks on screen.',
    run: async function (file) {
      var info = await IT.readDpi(file);
      var rows = [['File size', FP.formatBytes(file.size)], ['Format', formatLabel(info.type, file)]];
      var ld = null;
      if (info.type !== 'svg') { try { ld = await IT.load(file); } catch (e) { ld = null; } }
      if (ld) rows.push(['Width × height', ld.w + ' × ' + ld.h + ' px']);
      if (!info.found.length) {
        rows.push(['Stored DPI', 'None found in this file']);
        rows.push(['What this means', info.canStore
          ? 'This picture does not say how large it should print. Programs usually assume 72 or 96 DPI.'
          : (info.type === 'svg' ? 'SVG is a vector format, so it has no DPI.' : formatLabel(info.type, file) + ' files do not normally store a DPI value, so the print size depends on the program you use.')]);
      } else {
        var numeric = info.found.filter(function (f) { return f.x; });
        var main = numeric.filter(function (f) { return f.source === 'EXIF data'; })[0] || numeric[0] || info.found[0];
        rows.push(['Stored DPI', main.text]);
        info.found.forEach(function (f) { rows.push(['From ' + f.source, f.text]); });
        if (ld && main.x) rows.push(['Print size at stored DPI', IT.printSize(ld.w, ld.h, main.x)]);
      }
      if (ld) rows.push(['Print size at 300 DPI', IT.printSize(ld.w, ld.h, 300)]);
      if (ld) URL.revokeObjectURL(ld.url);
      return infoResult(file, rows);
    }
  });

    /* ===== Batch 4: crop, edit, enhance and passport photos ===== */
  function clampN(v, a, b) { return v < a ? a : (v > b ? b : v); }

  IT.checkPixels = function (w, h) {
    IT.checkSize(w, h);
    if (w * h > 25e6) {
      throw new Error('This picture is very large (' + Math.round(w * h / 1e6) + ' megapixels). Make it smaller first with the Image Resizer, then try again.');
    }
  };

  function memoryGuard(err) {
    if (err instanceof RangeError || /memory|allocation/i.test(String(err && err.message))) {
      return new Error('Your device ran out of memory for this picture. Try a smaller picture, or make it smaller first with the Image Resizer.');
    }
    return err;
  }

  function flatten(canvas, color) {
    var c = doc.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    var x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(canvas, 0, 0);
    return c;
  }

  /* ---------- Pixel pipeline: color, blur and sharpen (works the same in every browser) ---------- */
  function blurH(src, dst, w, h, r) {
    var div = 2 * r + 1;
    for (var y = 0; y < h; y++) {
      var row = y * w * 4, sr = 0, sg = 0, sb = 0, sa = 0, i, x;
      for (i = -r; i <= r; i++) {
        var xi = i < 0 ? 0 : (i >= w ? w - 1 : i), p = row + xi * 4;
        sr += src[p]; sg += src[p + 1]; sb += src[p + 2]; sa += src[p + 3];
      }
      for (x = 0; x < w; x++) {
        var o = row + x * 4;
        dst[o] = sr / div; dst[o + 1] = sg / div; dst[o + 2] = sb / div; dst[o + 3] = sa / div;
        var ax = x + r + 1; if (ax >= w) ax = w - 1;
        var rx = x - r; if (rx < 0) rx = 0;
        var pa = row + ax * 4, pr = row + rx * 4;
        sr += src[pa] - src[pr]; sg += src[pa + 1] - src[pr + 1]; sb += src[pa + 2] - src[pr + 2]; sa += src[pa + 3] - src[pr + 3];
      }
    }
  }

  function blurV(src, dst, w, h, r) {
    var div = 2 * r + 1, stride = w * 4;
    for (var x = 0; x < w; x++) {
      var col = x * 4, sr = 0, sg = 0, sb = 0, sa = 0, i, y;
      for (i = -r; i <= r; i++) {
        var yi = i < 0 ? 0 : (i >= h ? h - 1 : i), p = col + yi * stride;
        sr += src[p]; sg += src[p + 1]; sb += src[p + 2]; sa += src[p + 3];
      }
      for (y = 0; y < h; y++) {
        var o = col + y * stride;
        dst[o] = sr / div; dst[o + 1] = sg / div; dst[o + 2] = sb / div; dst[o + 3] = sa / div;
        var ay = y + r + 1; if (ay >= h) ay = h - 1;
        var ry = y - r; if (ry < 0) ry = 0;
        var pa = col + ay * stride, pr = col + ry * stride;
        sr += src[pa] - src[pr]; sg += src[pa + 1] - src[pr + 1]; sb += src[pa + 2] - src[pr + 2]; sa += src[pa + 3] - src[pr + 3];
      }
    }
  }

  // Three box-blur passes look very close to a Gaussian blur and stay fast on large pictures.
  IT.boxBlur = async function (data, w, h, radius) {
    var r = Math.min(Math.round(radius), Math.floor(Math.min(w, h) / 2) - 1);
    if (r < 1) return;
    var tmp = new Uint8ClampedArray(data.length);
    for (var pass = 0; pass < 3; pass++) {
      blurH(data, tmp, w, h, r);
      blurV(tmp, data, w, h, r);
      await K.tick();
    }
  };

  // o: autoContrast, autoColor, brightness, contrast, saturation, warmth (-100..100), gray, sepia (0..100), blur (px), sharpen (0..1.2)
  IT.pipeline = async function (data, w, h, o) {
    var n = w * h, i, c, v, lo = [0, 0, 0], hi = [255, 255, 255];
    function cut(hist, total) {
      var a = 0, b = 255, acc = 0, lim = total * 0.005;
      while (a < 254 && acc + hist[a] <= lim) { acc += hist[a]; a++; }
      acc = 0;
      while (b > 1 && acc + hist[b] <= lim) { acc += hist[b]; b--; }
      return [a, b];
    }
    if (o.autoContrast || o.autoColor) {
      var hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)], lum = new Uint32Array(256);
      var step = Math.max(1, Math.floor(n / 400000)), total = 0, q;
      for (i = 0; i < n; i += step) {
        q = i * 4;
        if (data[q + 3] < 16) continue;
        hist[0][data[q]]++; hist[1][data[q + 1]]++; hist[2][data[q + 2]]++;
        lum[(data[q] * 77 + data[q + 1] * 151 + data[q + 2] * 28) >> 8]++;
        total++;
      }
      if (total > 0) {
        if (o.autoColor) {
          for (c = 0; c < 3; c++) { var cr = cut(hist[c], total); lo[c] = cr[0]; hi[c] = cr[1]; }
        } else {
          var L = cut(lum, total);
          lo = [L[0], L[0], L[0]]; hi = [L[1], L[1], L[1]];
        }
        for (c = 0; c < 3; c++) { if (hi[c] - lo[c] < 32) { lo[c] = 0; hi[c] = 255; } }
      }
    }

    var lut = [new Uint8ClampedArray(256), new Uint8ClampedArray(256), new Uint8ClampedArray(256)];
    var C = (o.contrast || 0) * 2.55, cf = (259 * (C + 255)) / (255 * (259 - C));
    var B = (o.brightness || 0) * 2.55, W = (o.warmth || 0) * 0.6;
    for (c = 0; c < 3; c++) {
      for (v = 0; v < 256; v++) {
        var x = clampN((v - lo[c]) * 255 / Math.max(1, hi[c] - lo[c]), 0, 255);
        lut[c][v] = cf * (x - 128) + 128 + B + (c === 0 ? W : (c === 2 ? -W : 0));
      }
    }

    var sat = 1 + (o.saturation || 0) / 100, gm = (o.gray || 0) / 100, sp = (o.sepia || 0) / 100;
    var mix = sat !== 1 || gm > 0 || sp > 0, p, r, g, b, y;
    for (i = 0; i < n; i++) {
      p = i * 4;
      r = lut[0][data[p]]; g = lut[1][data[p + 1]]; b = lut[2][data[p + 2]];
      if (mix) {
        y = 0.299 * r + 0.587 * g + 0.114 * b;
        if (sat !== 1) { r = y + (r - y) * sat; g = y + (g - y) * sat; b = y + (b - y) * sat; }
        if (gm > 0) { r += (y - r) * gm; g += (y - g) * gm; b += (y - b) * gm; }
        if (sp > 0) {
          var tr = 0.393 * r + 0.769 * g + 0.189 * b, tg = 0.349 * r + 0.686 * g + 0.168 * b, tb = 0.272 * r + 0.534 * g + 0.131 * b;
          r += (tr - r) * sp; g += (tg - g) * sp; b += (tb - b) * sp;
        }
      }
      data[p] = r; data[p + 1] = g; data[p + 2] = b;
    }
    await K.tick();
    if (o.blur >= 1) await IT.boxBlur(data, w, h, o.blur);
    if (o.sharpen > 0) await IT.sharpen(data, w, h, o.sharpen);
  };

  // Writes the print density (DPI) into a JPG file so it prints at the right size.
  IT.setJpegDpi = async function (blob, dpi) {
    var u8 = new Uint8Array(await blob.arrayBuffer());
    if (u8[0] !== 0xFF || u8[1] !== 0xD8) return blob;
    var hi = (dpi >> 8) & 255, lo = dpi & 255;
    if (u8[2] === 0xFF && u8[3] === 0xE0 && String.fromCharCode(u8[6], u8[7], u8[8], u8[9]) === 'JFIF') {
      u8[13] = 1; u8[14] = hi; u8[15] = lo; u8[16] = hi; u8[17] = lo;
      return new Blob([u8], { type: 'image/jpeg' });
    }
    var app0 = new Uint8Array([0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, hi, lo, hi, lo, 0x00, 0x00]);
    return new Blob([u8.subarray(0, 2), app0, u8.subarray(2)], { type: 'image/jpeg' });
  };

  /* ---------- Crop box (used by Image Cropper and Passport Photo Maker) ---------- */
  IT.CropStage = function (host) {
    host.innerHTML =
      '<div class="crop-area"><div class="crop-inner" data-inner><canvas data-canvas></canvas>' +
      '<div class="crop-rect" data-rect tabindex="0" role="group" aria-label="Crop area. Drag to move it. Use the arrow keys to move it, and Shift with the arrow keys to resize it.">' +
      '<span class="crop-oval" data-oval hidden></span>' +
      ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(function (k) { return '<span class="crop-h h-' + k + '" data-h="' + k + '"></span>'; }).join('') +
      '</div></div></div><div class="stats" data-readout aria-live="polite"></div>';
    var inner = host.querySelector('[data-inner]'), cv = host.querySelector('[data-canvas]'), rectEl = host.querySelector('[data-rect]');
    var oval = host.querySelector('[data-oval]'), readout = host.querySelector('[data-readout]');
    var pv = null, sw = 0, sh = 0, scale = 1, dw = 0, dh = 0, S = null, ratio = null, drag = null, lastKey = '';
    var self = {};

    function toD(r) { return { x: r.x * scale, y: r.y * scale, w: r.w * scale, h: r.h * scale }; }
    function setD(d) { S = { x: d.x / scale, y: d.y / scale, w: d.w / scale, h: d.h / scale }; place(); }

    function rectInt() {
      var x = Math.max(0, Math.round(S.x)), y = Math.max(0, Math.round(S.y));
      var w = Math.max(1, Math.round(S.w)), h = Math.max(1, Math.round(S.h));
      if (x + w > sw) { w = Math.max(1, sw - x); }
      if (y + h > sh) { h = Math.max(1, sh - y); }
      return { x: x, y: y, w: w, h: h, sw: sw, sh: sh };
    }

    function place() {
      if (!S) return;
      var d = toD(S);
      rectEl.style.left = d.x + 'px'; rectEl.style.top = d.y + 'px';
      rectEl.style.width = d.w + 'px'; rectEl.style.height = d.h + 'px';
      var r = rectInt();
      readout.innerHTML = '<span class="stat">Crop: ' + r.w + ' × ' + r.h + ' px</span><span class="stat">Picture: ' + sw + ' × ' + sh + ' px</span>';
    }

    function resetRect() {
      var rw = sw * 0.9, rh = sh * 0.9;
      if (ratio) { if (rw / rh > ratio) rw = rh * ratio; else rh = rw / ratio; }
      S = { x: (sw - rw) / 2, y: (sh - rh) / 2, w: rw, h: rh };
    }

    function layout(force) {
      if (!pv) return;
      var avail = Math.max(120, host.clientWidth - 28);
      var maxH = Math.max(220, Math.round(global.innerHeight * 0.62));
      var key = avail + 'x' + maxH;
      if (!force && key === lastKey) return;
      lastKey = key;
      scale = Math.min(avail / sw, maxH / sh, 2);
      dw = Math.max(1, Math.round(sw * scale)); dh = Math.max(1, Math.round(sh * scale));
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      inner.style.width = dw + 'px'; inner.style.height = dh + 'px';
      cv.width = Math.round(dw * dpr); cv.height = Math.round(dh * dpr);
      var ctx = cv.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(pv, 0, 0, cv.width, cv.height);
      place();
    }

    function resizeRect(handle, px, py, B) {
      var min = 24, l = B.x, t = B.y, r = B.x + B.w, b = B.y + B.h;
      var hasW = handle.indexOf('w') > -1, hasE = handle.indexOf('e') > -1, hasN = handle.indexOf('n') > -1, hasS = handle.indexOf('s') > -1;
      if (hasW) l = clampN(px, 0, r - min);
      if (hasE) r = clampN(px, l + min, dw);
      if (hasN) t = clampN(py, 0, b - min);
      if (hasS) b = clampN(py, t + min, dh);
      if (ratio) {
        var nw, nh;
        if ((hasW || hasE) && (hasN || hasS)) {
          var ax = hasW ? B.x + B.w : B.x, ay = hasN ? B.y + B.h : B.y;
          nw = Math.abs(px - ax); nh = Math.abs(py - ay);
          if (nw / ratio > nh) nh = nw / ratio; else nw = nh * ratio;
          var maxW = hasW ? ax : dw - ax, maxH2 = hasN ? ay : dh - ay;
          if (nw > maxW) { nw = maxW; nh = nw / ratio; }
          if (nh > maxH2) { nh = maxH2; nw = nh * ratio; }
          if (nw < min) { nw = min; nh = nw / ratio; }
          if (nh < min) { nh = min; nw = nh * ratio; }
          l = hasW ? ax - nw : ax; r = l + nw;
          t = hasN ? ay - nh : ay; b = t + nh;
        } else if (hasN || hasS) {
          nh = b - t; nw = nh * ratio;
          var cx = B.x + B.w / 2, half = Math.min(cx, dw - cx);
          if (nw / 2 > half) { nw = half * 2; nh = nw / ratio; if (hasN) t = b - nh; else b = t + nh; }
          l = cx - nw / 2; r = cx + nw / 2;
        } else {
          nw = r - l; nh = nw / ratio;
          var cy = B.y + B.h / 2, halfY = Math.min(cy, dh - cy);
          if (nh / 2 > halfY) { nh = halfY * 2; nw = nh * ratio; if (hasW) l = r - nw; else r = l + nw; }
          t = cy - nh / 2; b = cy + nh / 2;
        }
      }
      if (l < 0) { r -= l; l = 0; }
      if (t < 0) { b -= t; t = 0; }
      if (r > dw) { l -= r - dw; r = dw; }
      if (b > dh) { t -= b - dh; b = dh; }
      return { x: Math.max(0, l), y: Math.max(0, t), w: r - Math.max(0, l), h: b - Math.max(0, t) };
    }

    inner.addEventListener('pointerdown', function (e) {
      var hEl = e.target.closest('[data-h]'), onRect = e.target.closest('[data-rect]');
      if (!S || (!hEl && !onRect)) return;
      e.preventDefault();
      drag = { mode: hEl ? hEl.getAttribute('data-h') : 'move', sx: e.clientX, sy: e.clientY, r0: toD(S) };
      try { inner.setPointerCapture(e.pointerId); } catch (err) { /* not needed */ }
    });
    inner.addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (drag.mode === 'move') {
        var r0 = drag.r0;
        setD({ x: clampN(r0.x + e.clientX - drag.sx, 0, dw - r0.w), y: clampN(r0.y + e.clientY - drag.sy, 0, dh - r0.h), w: r0.w, h: r0.h });
      } else {
        var rb = inner.getBoundingClientRect();
        setD(resizeRect(drag.mode, e.clientX - rb.left, e.clientY - rb.top, drag.r0));
      }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
      inner.addEventListener(ev, function () { drag = null; });
    });
    rectEl.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!k || !S) return;
      e.preventDefault();
      var d = toD(S), st = 8;
      if (e.shiftKey) setD(resizeRect('se', d.x + d.w + k[0] * st, d.y + d.h + k[1] * st, d));
      else setD({ x: clampN(d.x + k[0] * st, 0, dw - d.w), y: clampN(d.y + k[1] * st, 0, dh - d.h), w: d.w, h: d.h });
    });

    if (global.ResizeObserver) new ResizeObserver(function () { layout(false); }).observe(host);
    else global.addEventListener('resize', function () { layout(false); });

    self.load = async function (file) {
      pv = null; S = null; readout.textContent = 'Loading picture…';
      try {
        var ld = await IT.load(file);
        var k = Math.min(1, 1600 / Math.max(ld.w, ld.h));
        pv = IT.scale(ld.img, ld.w, ld.h, Math.max(1, Math.round(ld.w * k)), Math.max(1, Math.round(ld.h * k)));
        sw = ld.w; sh = ld.h;
        URL.revokeObjectURL(ld.url);
        resetRect();
        layout(true);
      } catch (err) {
        pv = null; S = null; readout.textContent = err.message;
      }
    };
    self.clear = function () { pv = null; S = null; readout.textContent = ''; };
    self.reset = function () { if (pv) { resetRect(); place(); } };
    self.setRatio = function (r) {
      var same = r === ratio || (r && ratio && Math.abs(r - ratio) < 1e-9);
      if (same) return;
      ratio = r || null;
      if (pv) { resetRect(); place(); }
    };
    self.setGuide = function (on) { oval.hidden = !on; };
    self.getRect = function () { return pv && S ? rectInt() : null; };
    return self;
  };

  /* ---------- Image Cropper ---------- */
  var cropRef = {};
  function cropRatio(s) {
    if (s.ratio === 'free') return null;
    if (s.ratio === 'custom') return (s.rw > 0 && s.rh > 0) ? s.rw / s.rh : null;
    var p = String(s.ratio).split('/');
    return p.length === 2 ? Number(p[0]) / Number(p[1]) : Number(p[0]);
  }

  IT.register('image-cropper', {
    kinds: ['image-raster'], multiple: false, actionLabel: 'Crop Image',
    emptyText: 'Add a picture above. A crop box will appear so you can choose the part to keep.',
    settings: [
      { id: 'ratio', type: 'select', label: 'Shape', value: 'free', options: [['free', 'Free (any size)'], ['1', 'Square 1:1'], ['4/3', '4:3 landscape'], ['3/4', '3:4 portrait'], ['3/2', '3:2 landscape'], ['2/3', '2:3 portrait'], ['16/9', '16:9 wide'], ['9/16', '9:16 tall'], ['custom', 'Custom ratio']], hint: 'Choosing a shape locks the box to that shape.' },
      { id: 'rw', type: 'number', label: 'Ratio width', min: 1, max: 100, value: 4, show: function (s) { return s.ratio === 'custom'; } },
      { id: 'rh', type: 'number', label: 'Ratio height', min: 1, max: 100, value: 3, show: function (s) { return s.ratio === 'custom'; } },
      { id: 'outW', type: 'number', label: 'Resize the result to width (px)', min: 1, max: 20000, placeholder: 'Keep cropped size', hint: 'Leave empty to keep exactly the pixels you cropped.' },
      FORMAT_FIELD,
      qualityField(92)
    ],
    note: 'Drag the box to move it, or drag a handle to resize it. With a keyboard, use the arrow keys, and Shift with the arrows to resize. Camera details (EXIF) are removed.',
    onReady: function (ui) {
      var st = IT.CropStage(ui.stage);
      cropRef.stage = st;
      ui.onSettings(function (s) { st.setRatio(cropRatio(s)); });
      ui.onFiles(function (files) {
        if (!files[0]) { st.clear(); ui.stage.hidden = true; return; }
        ui.stage.hidden = false;
        st.setRatio(cropRatio(ui.values()));
        st.load(files[0]);
      });
    },
    run: async function (file, s) {
      var rect = cropRef.stage && cropRef.stage.getRect();
      if (!rect) throw new Error('Wait for the picture to appear, then place the crop box.');
      var ld = await IT.load(file);
      try {
        var mime = IT.pickMime(FP.ext(file.name), s.format);
        var crop = doc.createElement('canvas');
        crop.width = rect.w; crop.height = rect.h;
        var cx = crop.getContext('2d');
        if (mime === 'image/jpeg') { cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, rect.w, rect.h); }
        cx.drawImage(ld.img, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
        var ow = rect.w, oh = rect.h, out = crop;
        if (s.outW && s.outW > 0 && Math.round(s.outW) !== rect.w) {
          ow = Math.round(s.outW); oh = Math.max(1, Math.round(rect.h * ow / rect.w));
          out = IT.scale(crop, rect.w, rect.h, ow, oh, mime === 'image/jpeg' ? '#ffffff' : null);
        }
        var blob = await IT.encode(out, mime, (s.quality || 92) / 100);
        return { blob: blob, name: IT.outName(file, mime, '-cropped'), compare: false, beforeBytes: file.size, afterBytes: blob.size,
          stats: [ld.w + ' × ' + ld.h + ' → ' + ow + ' × ' + oh + ' px', FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* ---------- Image Editor (live preview) ---------- */
  function lumOf(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    return m ? 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16) : 255;
  }

  function drawText(ctx, w, h, s) {
    var text = String(s.text).slice(0, 80), size = Math.max(8, (s.textSize || 6) / 100 * w);
    function font(px) { return (s.textBold ? 'bold ' : '') + px + 'px "Segoe UI", Arial, sans-serif'; }
    ctx.font = font(size);
    var tw = ctx.measureText(text).width, maxW = w * 0.94;
    if (tw > maxW) { size = size * maxW / tw; ctx.font = font(size); tw = ctx.measureText(text).width; }
    var m = size * 0.6, pos = s.textPos || 'bc', row = pos.charAt(0), col = pos.charAt(1);
    var x = col === 'l' ? m : (col === 'r' ? w - m - tw : (w - tw) / 2);
    var y = row === 't' ? m + size * 0.82 : (row === 'b' ? h - m - size * 0.18 : h / 2 + size * 0.32);
    ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    if (s.textOutline) {
      ctx.lineWidth = Math.max(2, size * 0.14);
      ctx.strokeStyle = lumOf(s.textColor) > 140 ? 'rgba(0,0,0,.85)' : 'rgba(255,255,255,.9)';
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = s.textColor || '#ffffff';
    ctx.fillText(text, x, y);
  }

  // src: image or canvas. Returns a canvas with every edit applied.
  IT.renderEdit = async function (src, sw, sh, s) {
    var rot = Number(s.rotate) || 0, swap = rot === 90 || rot === 270;
    var nw = swap ? sh : sw, nh = swap ? sw : sh;
    IT.checkPixels(nw, nh);
    var c = doc.createElement('canvas');
    c.width = nw; c.height = nh;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(nw / 2, nh / 2);
    ctx.scale((s.flip === 'h' || s.flip === 'both') ? -1 : 1, (s.flip === 'v' || s.flip === 'both') ? -1 : 1);
    ctx.rotate(rot * Math.PI / 180);
    ctx.drawImage(src, -sw / 2, -sh / 2, sw, sh);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var o = {
      brightness: s.brightness || 0, contrast: s.contrast || 0, saturation: s.saturation || 0, warmth: s.warmth || 0,
      gray: s.gray || 0, sepia: s.sepia || 0,
      blur: s.blur ? Math.max(1, Math.round(s.blur * Math.min(nw, nh) / 400)) : 0,
      sharpen: (s.sharpen || 0) / 100 * 1.2
    };
    if (o.brightness || o.contrast || o.saturation || o.warmth || o.gray || o.sepia || o.blur || o.sharpen) {
      var id = ctx.getImageData(0, 0, nw, nh);
      await IT.pipeline(id.data, nw, nh, o);
      ctx.putImageData(id, 0, 0);
    }
    if (s.text && String(s.text).trim()) drawText(ctx, nw, nh, s);
    return c;
  };

  function hasText(s) { return !!(s.text && String(s.text).trim()); }
  function sliderField(id, label, min, max, value, unit) {
    return { id: id, type: 'range', label: label, min: min, max: max, step: 1, value: value, unit: unit || '' };
  }

  IT.register('image-editor', {
    kinds: ['image-raster'], multiple: false, actionLabel: 'Save Edited Image',
    emptyText: 'Add a picture above. A live preview will appear here as you change the settings.',
    settings: [
      { id: 'g1', type: 'heading', label: 'Color' },
      sliderField('brightness', 'Brightness', -100, 100, 0),
      sliderField('contrast', 'Contrast', -100, 100, 0),
      sliderField('saturation', 'Saturation', -100, 100, 0),
      Object.assign(sliderField('warmth', 'Warmth', -100, 100, 0), { hint: 'Positive is warmer (more orange). Negative is cooler (more blue).' }),
      sliderField('gray', 'Black & white', 0, 100, 0, '%'),
      sliderField('sepia', 'Sepia', 0, 100, 0, '%'),
      { id: 'g2', type: 'heading', label: 'Detail' },
      sliderField('blur', 'Blur', 0, 20, 0),
      sliderField('sharpen', 'Sharpen', 0, 100, 0, '%'),
      { id: 'g3', type: 'heading', label: 'Turn and flip' },
      { id: 'rotate', type: 'select', label: 'Rotate', value: '0', options: [['0', 'No rotation'], ['90', '90° clockwise'], ['180', '180°'], ['270', '90° counter-clockwise']] },
      { id: 'flip', type: 'select', label: 'Flip', value: 'none', options: [['none', 'No flip'], ['h', 'Horizontally'], ['v', 'Vertically'], ['both', 'Both ways']] },
      { id: 'g4', type: 'heading', label: 'Add text' },
      { id: 'text', type: 'text', label: 'Text', placeholder: 'Type something…', maxlength: 80 },
      Object.assign(sliderField('textSize', 'Text size (% of width)', 2, 20, 6, '%'), { show: hasText }),
      { id: 'textColor', type: 'color', label: 'Text color', value: '#ffffff', show: hasText },
      { id: 'textPos', type: 'select', label: 'Text position', value: 'bc', show: hasText, options: [['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right'], ['cl', 'Middle left'], ['cc', 'Center'], ['cr', 'Middle right'], ['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right']] },
      { id: 'textBold', type: 'checkbox', label: 'Bold', value: true, show: hasText },
      { id: 'textOutline', type: 'checkbox', label: 'Outline for easier reading', value: true, show: hasText },
      { id: 'g5', type: 'heading', label: 'Save as' },
      FORMAT_FIELD,
      qualityField(92)
    ],
    note: 'The preview is a smaller copy so it stays fast. The saved picture is full size. To crop, use the Image Cropper.',
    onReady: function (ui) {
      var host = ui.stage, base = null, token = 0, timer = 0;
      host.innerHTML = '<div class="preview-box checker"><canvas data-edit-canvas></canvas></div><p class="hint center">Live preview. Changes show here straight away.</p>';
      var cv = host.querySelector('canvas');
      async function draw() {
        if (!base) return;
        var my = ++token;
        try {
          var out = await IT.renderEdit(base, base.width, base.height, ui.values());
          if (my !== token) return;
          cv.width = out.width; cv.height = out.height;
          cv.getContext('2d').drawImage(out, 0, 0);
        } catch (err) { FP.ui.toast(err.message, 'error'); }
      }
      ui.onSettings(function () { clearTimeout(timer); timer = setTimeout(draw, 40); });
      ui.onFiles(async function (files) {
        if (!files[0]) { base = null; host.hidden = true; return; }
        try {
          var ld = await IT.load(files[0]);
          var k = Math.min(1, 900 / Math.max(ld.w, ld.h));
          base = IT.scale(ld.img, ld.w, ld.h, Math.max(1, Math.round(ld.w * k)), Math.max(1, Math.round(ld.h * k)));
          URL.revokeObjectURL(ld.url);
          host.hidden = false;
          draw();
        } catch (err) { FP.ui.toast(err.message, 'error'); }
      });
    },
    run: async function (file, s) {
      var ld = await IT.load(file);
      try {
        IT.checkPixels(ld.w, ld.h);
        var mime = IT.pickMime(FP.ext(file.name), s.format), out;
        try { out = await IT.renderEdit(ld.img, ld.w, ld.h, s); } catch (e) { throw memoryGuard(e); }
        if (mime === 'image/jpeg') out = flatten(out, '#ffffff');
        var blob = await IT.encode(out, mime, (s.quality || 92) / 100);
        var rot = Number(s.rotate) || 0;
        return { blob: blob, name: IT.outName(file, mime, '-edited'), compare: rot === 0 || rot === 180, beforeBytes: file.size, afterBytes: blob.size,
          stats: [out.width + ' × ' + out.height + ' px', FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* ---------- Photo Enhancer (automatic adjustments, not AI) ---------- */
  var ENH = {
    auto: { autoContrast: true, contrast: 6, saturation: 12, sharpen: 0.5 },
    vivid: { autoContrast: true, contrast: 10, saturation: 35, sharpen: 0.5 },
    clean: { autoContrast: true, autoColor: true, contrast: 15, saturation: -8, brightness: 6, sharpen: 0.9 },
    warm: { autoContrast: true, warmth: 28, saturation: 10, sharpen: 0.4 },
    cool: { autoContrast: true, warmth: -28, saturation: 8, sharpen: 0.4 }
  };

  function enhanceOpts(s) {
    if (s.preset === 'custom') {
      return { autoContrast: s.autoContrast, autoColor: s.autoColor, brightness: s.brightness || 0, contrast: s.contrast || 0, saturation: s.saturation || 0, warmth: s.warmth || 0, sharpen: (s.sharpness || 0) / 100 * 1.2 };
    }
    var p = ENH[s.preset] || ENH.auto, k = (s.strength == null ? 70 : s.strength) / 100;
    var o = { autoContrast: !!p.autoContrast && k > 0, autoColor: !!p.autoColor && k > 0 };
    ['brightness', 'contrast', 'saturation', 'warmth', 'sharpen'].forEach(function (n) { o[n] = (p[n] || 0) * k; });
    return o;
  }

  function isCustom(s) { return s.preset === 'custom'; }

  IT.register('photo-enhancer', {
    kinds: ['image-raster'], multiple: true, maxFiles: 10, actionLabel: 'Enhance Photos', zipName: 'enhanced-photos.zip',
    settings: [
      { id: 'preset', type: 'select', label: 'Enhancement', value: 'auto', options: [['auto', 'Auto (recommended)'], ['vivid', 'Vivid colors'], ['clean', 'Clean & sharp (for documents)'], ['warm', 'Warm tone'], ['cool', 'Cool tone'], ['custom', 'Custom']] },
      { id: 'strength', type: 'range', label: 'Strength', min: 0, max: 100, step: 5, value: 70, unit: '%', show: function (s) { return !isCustom(s); } },
      { id: 'autoContrast', type: 'checkbox', label: 'Fix contrast automatically', value: true, show: isCustom },
      { id: 'autoColor', type: 'checkbox', label: 'Balance colors automatically', value: false, show: isCustom, hint: 'Can remove a color cast, but may also shift colors you like.' },
      Object.assign(sliderField('brightness', 'Brightness', -100, 100, 0), { show: isCustom }),
      Object.assign(sliderField('contrast', 'Contrast', -100, 100, 0), { show: isCustom }),
      Object.assign(sliderField('saturation', 'Color', -100, 100, 0), { show: isCustom }),
      Object.assign(sliderField('warmth', 'Warmth', -100, 100, 0), { show: isCustom }),
      Object.assign(sliderField('sharpness', 'Sharpness', 0, 100, 30, '%'), { show: isCustom }),
      FORMAT_FIELD,
      qualityField(92)
    ],
    note: 'This applies automatic contrast, color and sharpness adjustments. It is not AI, so it cannot repair a very blurry or noisy photo. Large photos can take several seconds.',
    run: async function (file, s) {
      var ld = await IT.load(file);
      try {
        IT.checkPixels(ld.w, ld.h);
        var mime = IT.pickMime(FP.ext(file.name), s.format), canvas;
        try {
          canvas = doc.createElement('canvas');
          canvas.width = ld.w; canvas.height = ld.h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(ld.img, 0, 0, ld.w, ld.h);
          var id = ctx.getImageData(0, 0, ld.w, ld.h);
          await IT.pipeline(id.data, ld.w, ld.h, enhanceOpts(s));
          ctx.putImageData(id, 0, 0);
        } catch (e) { throw memoryGuard(e); }
        if (mime === 'image/jpeg') canvas = flatten(canvas, '#ffffff');
        var blob = await IT.encode(canvas, mime, (s.quality || 92) / 100);
        return { blob: blob, name: IT.outName(file, mime, '-enhanced'), beforeBytes: file.size, afterBytes: blob.size,
          stats: [ld.w + ' × ' + ld.h + ' px', FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* ---------- Passport Photo Maker ---------- */
  var PASS = {
    '35x45': [35, 45, '35 × 45 mm'],
    '51x51': [50.8, 50.8, '2 × 2 inch'],
    '33x48': [33, 48, '33 × 48 mm'],
    '50x70': [50, 70, '50 × 70 mm'],
    '25x35': [25, 35, '25 × 35 mm'],
    '30x40': [30, 40, '30 × 40 mm'],
    '40x60': [40, 60, '40 × 60 mm']
  };
  var passRef = {};

  function passDims(s) {
    if (s.size === 'custom') {
      var w = s.cw || 35, h = s.ch || 45;
      if (w < 10 || w > 200 || h < 10 || h > 200) throw new Error('Enter a width and a height between 10 and 200 mm.');
      return { w: w, h: h, label: w + ' × ' + h + ' mm' };
    }
    var p = PASS[s.size] || PASS['35x45'];
    return { w: p[0], h: p[1], label: p[2] };
  }

  function isPassCustom(s) { return s.size === 'custom'; }
  function isSheet(s) { return s.layout !== 'single'; }

  IT.register('passport-photo-maker', {
    kinds: ['image-raster'], multiple: false, actionLabel: 'Make Photo',
    emptyText: 'Add a photo above, then place the box over the face.',
    settings: [
      { id: 'size', type: 'select', label: 'Photo size', value: '35x45', options: [['35x45', '35 × 45 mm'], ['51x51', '2 × 2 inch (51 × 51 mm)'], ['33x48', '33 × 48 mm'], ['50x70', '50 × 70 mm'], ['25x35', '25 × 35 mm'], ['30x40', '30 × 40 mm'], ['40x60', '40 × 60 mm'], ['custom', 'Custom size (mm)']], hint: 'Required sizes differ by country and office. Check the official rules before you print or upload.' },
      { id: 'cw', type: 'number', label: 'Width (mm)', min: 10, max: 200, value: 35, show: isPassCustom },
      { id: 'ch', type: 'number', label: 'Height (mm)', min: 10, max: 200, value: 45, show: isPassCustom },
      { id: 'dpi', type: 'select', label: 'Print quality', value: '300', options: [['200', '200 DPI (smaller file)'], ['300', '300 DPI (standard)'], ['600', '600 DPI (very sharp)']] },
      { id: 'layout', type: 'select', label: 'Output', value: 'single', options: [['single', 'One photo'], ['sheet4x6', 'Photo sheet 4 × 6 in'], ['sheeta4', 'Photo sheet A4']], hint: 'A sheet repeats the photo as many times as fit, ready to print.' },
      { id: 'guides', type: 'checkbox', label: 'Draw thin cut lines', value: true, show: isSheet },
      { id: 'face', type: 'checkbox', label: 'Show the face guide while cropping', value: true }
    ],
    note: 'Place the box over the face and keep the head straight. The oval is only an approximate guide. This tool crops and resizes; it does not change the background or guarantee that a photo will be accepted. Print at 100% size (“actual size”).',
    onReady: function (ui) {
      var st = IT.CropStage(ui.stage);
      passRef.stage = st;
      function apply(s) {
        try { var d = passDims(s); st.setRatio(d.w / d.h); } catch (e) { /* the message is shown when saving */ }
        st.setGuide(!!s.face);
      }
      ui.onSettings(apply);
      ui.onFiles(function (files) {
        if (!files[0]) { st.clear(); ui.stage.hidden = true; ui.note(''); return; }
        ui.stage.hidden = false;
        ui.note('Place the box over the face. Keep the head straight and the shoulders level.');
        apply(ui.values());
        st.load(files[0]);
      });
    },
    run: async function (file, s) {
      var st = passRef.stage, rect = st && st.getRect();
      if (!rect) throw new Error('Wait for the photo to appear, then place the box over the face.');
      var dims = passDims(s), dpi = Number(s.dpi) || 300;
      var pw = Math.round(dims.w / 25.4 * dpi), ph = Math.round(dims.h / 25.4 * dpi);
      IT.checkPixels(pw, ph);
      var ratio = dims.w / dims.h, rw = rect.w, rh = Math.round(rw / ratio);
      if (rect.y + rh > rect.sh) { rh = rect.sh - rect.y; rw = Math.round(rh * ratio); }
      rw = Math.max(1, rw); rh = Math.max(1, rh);
      var ld = await IT.load(file);
      try {
        var crop = doc.createElement('canvas');
        crop.width = rw; crop.height = rh;
        var cx = crop.getContext('2d');
        cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, rw, rh);
        cx.drawImage(ld.img, rect.x, rect.y, rw, rh, 0, 0, rw, rh);
        var photo = (rw === pw && rh === ph) ? crop : IT.scale(crop, rw, rh, pw, ph, '#ffffff');
        var stats = [], name, canvas = photo;
        if (s.layout !== 'single') {
          var mm = function (v) { return Math.round(v / 25.4 * dpi); }, m = mm(3), g = mm(2);
          var base = s.layout === 'sheet4x6' ? [Math.round(6 * dpi), Math.round(4 * dpi)] : [mm(210), mm(297)];
          var fitA = { cols: Math.floor((base[0] - 2 * m + g) / (pw + g)), rows: Math.floor((base[1] - 2 * m + g) / (ph + g)) };
          var fitB = { cols: Math.floor((base[1] - 2 * m + g) / (pw + g)), rows: Math.floor((base[0] - 2 * m + g) / (ph + g)) };
          var useA = Math.max(0, fitA.cols) * Math.max(0, fitA.rows) >= Math.max(0, fitB.cols) * Math.max(0, fitB.rows);
          var W = useA ? base[0] : base[1], H = useA ? base[1] : base[0], fit = useA ? fitA : fitB;
          if (fit.cols < 1 || fit.rows < 1) throw new Error('This photo size does not fit on the sheet. Choose a smaller size or a larger sheet.');
          IT.checkPixels(W, H);
          canvas = doc.createElement('canvas');
          canvas.width = W; canvas.height = H;
          var sx = canvas.getContext('2d');
          sx.fillStyle = '#ffffff'; sx.fillRect(0, 0, W, H);
          var ox = Math.round((W - (fit.cols * pw + (fit.cols - 1) * g)) / 2), oy = Math.round((H - (fit.rows * ph + (fit.rows - 1) * g)) / 2);
          sx.strokeStyle = '#bdbdbd'; sx.lineWidth = 1;
          for (var r = 0; r < fit.rows; r++) {
            for (var c = 0; c < fit.cols; c++) {
              var x = ox + c * (pw + g), y = oy + r * (ph + g);
              sx.drawImage(photo, x, y, pw, ph);
              if (s.guides) sx.strokeRect(x - 0.5, y - 0.5, pw + 1, ph + 1);
            }
          }
          var sheetName = s.layout === 'sheet4x6' ? '4 × 6 in' : 'A4';
          name = 'passport-sheet-' + (s.layout === 'sheet4x6' ? '4x6in' : 'a4') + '.jpg';
          stats.push(fit.cols * fit.rows + ' photos on a ' + sheetName + ' sheet', W + ' × ' + H + ' px');
        } else {
          name = 'passport-photo-' + dims.label.replace(/\s*×\s*/g, 'x').replace(/\s+/g, '') + '.jpg';
          stats.push(pw + ' × ' + ph + ' px', dims.label);
        }
        var blob = await IT.encode(canvas, 'image/jpeg', 0.95);
        blob = await IT.setJpegDpi(blob, dpi);
        stats.push(dpi + ' DPI', FP.formatBytes(blob.size));
        if (rw < pw * 0.8) stats.push('Low resolution: your crop has fewer pixels than this print size, so it may look soft.');
        return { blob: blob, name: name, compare: false, stats: stats };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

    /* ===== Batch 5: privacy and utility tools ===== */

  /* ---------- Byte helpers ---------- */
  var EXIF_SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];

  function rd16(b, o, le) { return le ? (b[o] | (b[o + 1] << 8)) : ((b[o] << 8) | b[o + 1]); }
  function rd32(b, o, le) {
    return (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3])) >>> 0;
  }
  function ascii(b, o, n) {
    var s = '';
    for (var i = 0; i < n && o + i < b.length; i++) s += String.fromCharCode(b[o + i]);
    return s;
  }
  function nulAt(b, from, limit) {
    for (var i = from; i < limit && i < b.length; i++) { if (b[i] === 0) return i; }
    return -1;
  }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; }
  function tn(x, d) { return String(+x.toFixed(d)); }

  /* ---------- JPEG: walk through the sections of the file ---------- */
  IT.jpegWalk = function (u8) {
    if (u8.length < 4 || u8[0] !== 0xFF || u8[1] !== 0xD8) throw new Error('This JPG file looks damaged, or it is not a real JPG.');
    var segs = [], pos = 2, n = u8.length, eoi = -1;
    while (pos + 1 < n) {
      if (u8[pos] !== 0xFF) throw new Error('This JPG file looks damaged (unexpected data between sections).');
      while (pos + 1 < n && u8[pos + 1] === 0xFF) pos++;
      var m = u8[pos + 1];
      if (m === 0xD9) { segs.push({ m: m, s: pos, e: pos + 2 }); eoi = pos + 2; break; }
      if (m === 0x01 || (m >= 0xD0 && m <= 0xD8)) { segs.push({ m: m, s: pos, e: pos + 2 }); pos += 2; continue; }
      if (pos + 4 > n) break;
      var len = (u8[pos + 2] << 8) | u8[pos + 3], e = pos + 2 + len;
      if (len < 2 || e > n) throw new Error('This JPG file looks damaged (a section is cut short).');
      var seg = { m: m, s: pos, e: e };
      segs.push(seg);
      if (m === 0xDA) {
        var p = e;
        while (p < n) {
          if (u8[p] === 0xFF) {
            var nx = u8[p + 1];
            if (nx === 0 || (nx >= 0xD0 && nx <= 0xD7)) { p += 2; continue; }
            if (nx === 0xFF) { p++; continue; }
            break;
          }
          p++;
        }
        seg.scanEnd = p;
        pos = p;
        continue;
      }
      pos = e;
    }
    return { segs: segs, eoi: eoi };
  };

  /* ---------- EXIF reader (shared by the viewer and the remover) ---------- */
  IT.parseExif = function (b, start) {
    var res = { ifd0: {}, exif: {}, gps: {}, hasThumb: false, makerNote: 0, ok: false, le: true };
    if (start < 0 || start + 8 > b.length) return res;
    var le;
    if (b[start] === 0x49 && b[start + 1] === 0x49) le = true;
    else if (b[start] === 0x4D && b[start + 1] === 0x4D) le = false;
    else return res;
    if (rd16(b, start + 2, le) !== 42) return res;
    var dv = new DataView(b.buffer, b.byteOffset, b.byteLength), seen = {};
    res.ok = true; res.le = le;

    function value(type, cnt, vo) {
      var sz = EXIF_SIZE[type], n = Math.min(cnt, 16), out = [], k, o;
      if (type === 2) {
        var s = ascii(b, vo, Math.min(cnt, 512)), z = s.indexOf('\0');
        return (z > -1 ? s.slice(0, z) : s).trim();
      }
      if (type === 7) return { bytes: b.subarray(vo, vo + Math.min(cnt, 4096)), count: cnt };
      for (k = 0; k < n; k++) {
        o = vo + k * sz;
        if (type === 1) out.push(b[o]);
        else if (type === 6) out.push(dv.getInt8(o));
        else if (type === 3) out.push(rd16(b, o, le));
        else if (type === 8) out.push(dv.getInt16(o, le));
        else if (type === 4) out.push(rd32(b, o, le));
        else if (type === 9) out.push(dv.getInt32(o, le));
        else if (type === 5) out.push({ n: rd32(b, o, le), d: rd32(b, o + 4, le) });
        else if (type === 10) out.push({ n: dv.getInt32(o, le), d: dv.getInt32(o + 4, le) });
        else if (type === 11) out.push(dv.getFloat32(o, le));
        else if (type === 12) out.push(dv.getFloat64(o, le));
      }
      return cnt === 1 ? out[0] : out;
    }

    function ifd(rel, into, depth) {
      var off = start + rel;
      if (rel < 8 || off + 2 > b.length || seen[off]) return -1;
      seen[off] = 1;
      var n = Math.min(rd16(b, off, le), 300);
      for (var i = 0; i < n; i++) {
        var e = off + 2 + i * 12;
        if (e + 12 > b.length) break;
        var tag = rd16(b, e, le), type = rd16(b, e + 2, le), cnt = rd32(b, e + 4, le);
        var size = (EXIF_SIZE[type] || 0) * cnt;
        if (!size) continue;
        var vo = size <= 4 ? e + 8 : start + rd32(b, e + 8, le);
        if (vo + size > b.length) continue;
        if (depth === 0 && tag === 0x8769) { ifd(rd32(b, e + 8, le), res.exif, 1); continue; }
        if (depth === 0 && tag === 0x8825) { ifd(rd32(b, e + 8, le), res.gps, 1); continue; }
        if (tag === 0x927C) { res.makerNote = cnt; continue; }
        if (tag === 0xA005 || size > 65536) continue;
        into[tag] = value(type, cnt, vo);
      }
      return rd32(b, off + 2 + n * 12, le);
    }

    var next = ifd(rd32(b, start + 4, le), res.ifd0, 0);
    if (next > 0) res.hasThumb = true;
    return res;
  };

  /* ---------- IPTC (captions, authors) ---------- */
  var IPTC_NAMES = { 5: 'Title', 25: 'Keywords', 55: 'Date created', 80: 'Author', 85: 'Author title', 90: 'City', 95: 'State', 101: 'Country', 105: 'Headline', 110: 'Credit', 115: 'Source', 116: 'Copyright', 120: 'Caption' };

  IT.parseIptc = function (b, start, end) {
    var out = [], pos = start;
    while (pos + 12 <= end && ascii(b, pos, 4) === '8BIM') {
      var id = rd16(b, pos + 4, false), nl = b[pos + 6], p = pos + 7 + nl;
      if ((1 + nl) % 2) p++;
      var size = rd32(b, p, false);
      p += 4;
      if (p + size > end) break;
      if (id === 0x0404) {
        var q = p;
        while (q + 5 <= p + size && b[q] === 0x1C) {
          var rec = b[q + 1], ds = b[q + 2], l = rd16(b, q + 3, false);
          if (q + 5 + l > p + size) break;
          if (rec === 2 && IPTC_NAMES[ds]) out.push([IPTC_NAMES[ds], new TextDecoder('utf-8').decode(b.subarray(q + 5, q + 5 + l)).trim()]);
          q += 5 + l;
        }
      }
      pos = p + size + (size % 2);
    }
    return out;
  };

  IT.readJpegMeta = function (u8) {
    var w = IT.jpegWalk(u8);
    var M = { jfif: null, exif: null, xmp: 0, icc: [], iptc: null, comments: [], mpf: false, sof: null, trailing: 0 };
    w.segs.forEach(function (sg) {
      var m = sg.m, d = sg.s + 4, id = ascii(u8, d, 30), len = sg.e - sg.s;
      if (m === 0xE0 && id.indexOf('JFIF\0') === 0) {
        M.jfif = { ver: u8[d + 5] + '.' + two(u8[d + 6]), units: u8[d + 7], x: rd16(u8, d + 8, false), y: rd16(u8, d + 10, false) };
      } else if (m === 0xE1 && id.indexOf('Exif\0\0') === 0) {
        M.exif = IT.parseExif(u8, d + 6);
      } else if (m === 0xE1 && id.indexOf('http://ns.adobe.com/') === 0) {
        M.xmp += len;
      } else if (m === 0xE2 && id.indexOf('ICC_PROFILE\0') === 0) {
        M.icc.push({ seq: u8[d + 12], data: u8.subarray(d + 14, sg.e) });
      } else if (m === 0xE2 && id.indexOf('MPF\0') === 0) {
        M.mpf = true;
      } else if (m === 0xED && id.indexOf('Photoshop 3.0') === 0) {
        M.iptc = IT.parseIptc(u8, d + 14, sg.e);
      } else if (m === 0xFE) {
        M.comments.push(ascii(u8, d, Math.min(len - 4, 300)).replace(/\0+$/, '').trim());
      } else if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        M.sof = { m: m, bits: u8[d], comps: u8[d + 5] };
      }
    });
    M.trailing = w.eoi > 0 ? u8.length - w.eoi : 0;
    return M;
  };

  IT.readPngMeta = function (u8) {
    var M = { chunks: [], texts: [], exif: null, time: '', dpi: null, icc: '', anim: 0, ihdr: null, srgb: false };
    var pos = 8;
    while (pos + 12 <= u8.length) {
      var len = rd32(u8, pos, false), type = ascii(u8, pos + 4, 4), d = pos + 8;
      if (d + len > u8.length) break;
      M.chunks.push(type);
      if (type === 'IHDR') {
        M.ihdr = { depth: u8[d + 8], ct: u8[d + 9], il: u8[d + 12] };
      } else if (type === 'pHYs') {
        if (u8[d + 8] === 1) M.dpi = { x: rd32(u8, d, false) * 0.0254, y: rd32(u8, d + 4, false) * 0.0254 };
      } else if (type === 'tIME') {
        M.time = rd16(u8, d, false) + '-' + two(u8[d + 2]) + '-' + two(u8[d + 3]) + ' ' + two(u8[d + 4]) + ':' + two(u8[d + 5]) + ':' + two(u8[d + 6]);
      } else if (type === 'tEXt') {
        var t = ascii(u8, d, Math.min(len, 600)), z = t.indexOf('\0');
        if (z > 0) M.texts.push([t.slice(0, z), t.slice(z + 1)]);
      } else if (type === 'iTXt') {
        var lim = d + Math.min(len, 1200), k1 = nulAt(u8, d, lim);
        if (k1 > d) {
          var kw = ascii(u8, d, k1 - d), flag = u8[k1 + 1], j1 = nulAt(u8, k1 + 3, lim), j2 = j1 > -1 ? nulAt(u8, j1 + 1, lim) : -1;
          if (flag === 1 || j2 < 0) M.texts.push([kw, '(compressed)']);
          else M.texts.push([kw, new TextDecoder('utf-8').decode(u8.subarray(j2 + 1, lim))]);
        }
      } else if (type === 'zTXt') {
        var z2 = nulAt(u8, d, d + Math.min(len, 100));
        if (z2 > d) M.texts.push([ascii(u8, d, z2 - d), '(compressed)']);
      } else if (type === 'eXIf') {
        M.exif = IT.parseExif(u8, ascii(u8, d, 4) === 'Exif' ? d + 6 : d);
      } else if (type === 'iCCP') {
        var z3 = nulAt(u8, d, d + Math.min(len, 90));
        M.icc = z3 > d ? ascii(u8, d, z3 - d) : 'Present';
      } else if (type === 'acTL') {
        M.anim = rd32(u8, d, false);
      } else if (type === 'sRGB') {
        M.srgb = true;
      }
      if (type === 'IEND') break;
      pos = d + len + 4;
    }
    return M;
  };

  IT.readWebpMeta = function (u8) {
    var M = { chunks: [], exif: null, xmp: 0, icc: 0, anim: false, frames: 0, alpha: false, vp8x: false };
    var pos = 12, end = Math.min(u8.length, 8 + rd32(u8, 4, true));
    while (pos + 8 <= end) {
      var f = ascii(u8, pos, 4), size = rd32(u8, pos + 4, true), d = pos + 8;
      if (d + size > u8.length) break;
      M.chunks.push(f);
      if (f === 'VP8X') { M.vp8x = true; M.alpha = !!(u8[d] & 0x10); M.anim = !!(u8[d] & 0x02); }
      else if (f === 'EXIF') M.exif = IT.parseExif(u8, ascii(u8, d, 4) === 'Exif' ? d + 6 : d);
      else if (f === 'XMP ') M.xmp = size;
      else if (f === 'ICCP') M.icc = size;
      else if (f === 'ANMF') M.frames++;
      pos = d + size + (size & 1);
    }
    return M;
  };

  function iccInfo(b) {
    var out = { size: b.length, space: ascii(b, 16, 4).trim(), desc: '' };
    if (b.length < 132) return out;
    var n = rd32(b, 128, false);
    for (var i = 0; i < n && i < 100; i++) {
      var e = 132 + i * 12;
      if (e + 12 > b.length) break;
      if (ascii(b, e, 4) === 'desc') {
        var off = rd32(b, e + 4, false);
        if (off + 12 > b.length) break;
        var t = ascii(b, off, 4);
        if (t === 'desc') {
          out.desc = ascii(b, off + 12, Math.min(rd32(b, off + 8, false), 200)).replace(/\0+$/, '');
        } else if (t === 'mluc' && off + 28 <= b.length) {
          var len = rd32(b, off + 20, false), so = rd32(b, off + 24, false), s16 = '';
          for (var k = 0; k + 1 < len && k < 400 && off + so + k + 1 < b.length; k += 2) s16 += String.fromCharCode(rd16(b, off + so + k, false));
          out.desc = s16;
        }
        break;
      }
    }
    return out;
  }

  /* ---------- Formatting helpers for the viewer ---------- */
  var ORIENT = { 1: 'Normal', 2: 'Mirror horizontal', 3: 'Rotate 180°', 4: 'Mirror vertical', 5: 'Mirror horizontal and rotate 270° clockwise', 6: 'Rotate 90° clockwise', 7: 'Mirror horizontal and rotate 90° clockwise', 8: 'Rotate 270° clockwise' };
  var EXPPROG = ['Not defined', 'Manual', 'Normal program', 'Aperture priority', 'Shutter priority', 'Creative program', 'Action program', 'Portrait mode', 'Landscape mode'];
  var METERING = { 0: 'Unknown', 1: 'Average', 2: 'Center-weighted average', 3: 'Spot', 4: 'Multi-spot', 5: 'Pattern', 6: 'Partial', 255: 'Other' };
  var PNG_CT = { 0: 'Grayscale', 2: 'RGB (color)', 3: 'Palette', 4: 'Grayscale with transparency', 6: 'RGB with transparency' };

  function ratNum(v) {
    if (v && typeof v === 'object' && v.d) return v.n / v.d;
    return typeof v === 'number' ? v : null;
  }
  function firstNum(v) { return Array.isArray(v) ? v[0] : v; }
  function fExposure(v) { var x = ratNum(v); if (!x || x <= 0) return ''; return x >= 1 ? tn(x, 1) + ' s' : '1/' + Math.round(1 / x) + ' s'; }
  function fF(v) { var x = ratNum(v); return x ? 'f/' + tn(x, 1) : ''; }
  function fMm(v) { var x = ratNum(v); return x ? tn(x, 1) + ' mm' : ''; }
  function fBias(v) { var x = ratNum(v); return x === null ? '' : (x > 0 ? '+' : '') + tn(x, 2) + ' EV'; }
  function fDate(s) { return (!s || typeof s !== 'string' || /^[\s0:\-]*$/.test(s)) ? '' : s.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3'); }

  function gpsDeg(arr, ref) {
    if (!Array.isArray(arr) || arr.length < 3) return null;
    var d = ratNum(arr[0]), m = ratNum(arr[1]), s = ratNum(arr[2]);
    if (d === null || m === null || s === null) return null;
    var dec = d + m / 60 + s / 3600, neg = ref === 'S' || ref === 'W';
    return { dec: neg ? -dec : dec, text: tn(dec, 6) + '° ' + (ref || '') + '  (' + Math.floor(d) + '° ' + Math.floor(m) + '′ ' + tn(s, 2) + '″)' };
  }

  function userComment(v, le) {
    if (!v || !v.bytes || v.bytes.length < 9) return '';
    var code = ascii(v.bytes, 0, 8), body = v.bytes.subarray(8), t = '';
    try {
      t = new TextDecoder(code.indexOf('UNICODE') === 0 ? (le ? 'utf-16le' : 'utf-16be') : 'utf-8').decode(body);
    } catch (e) { t = ''; }
    return t.replace(/\0+$/g, '').trim();
  }

  function metaResult(file, rows) {
    var text = file.name + '\n' + rows.map(function (r) { return r.length === 1 ? '\n== ' + r[0] + ' ==' : r[0] + ': ' + r[1]; }).join('\n');
    return { name: file.name, info: { rows: rows, text: text } };
  }

  /* ---------- Image Metadata Viewer ---------- */
  IT.readMeta = async function (file) {
    var type = await FP.sniff(file);
    var order = ['File', 'Privacy check', 'Camera', 'Capture settings', 'Dates', 'Location (GPS)', 'Notes and ownership', 'Color and format details', 'Hidden and embedded data'];
    var S = {}, risks = [];
    order.forEach(function (t) { S[t] = []; });
    function add(sec, label, val) { if (val === undefined || val === null || val === '' || val === false) return; S[sec].push([label, String(val)]); }
    function risk(t) { if (risks.indexOf(t) < 0) risks.push(t); }
    function uniq(list) { return list.filter(function (c, i, a) { return a.indexOf(c) === i; }).join(', '); }

    add('File', 'File size', FP.formatBytes(file.size));
    add('File', 'Format', formatLabel(type, file));
    add('File', 'File last modified (on your device)', file.lastModified ? new Date(file.lastModified).toLocaleString('en-GB') : '');
    if (type !== 'svg') {
      var ld = null;
      try { ld = await IT.load(file); } catch (e) { ld = null; }
      if (ld) {
        add('File', 'Width × height', ld.w + ' × ' + ld.h + ' px');
        add('File', 'Megapixels', (ld.w * ld.h / 1e6).toFixed(2));
        add('File', 'Aspect ratio', IT.ratio(ld.w, ld.h));
        URL.revokeObjectURL(ld.url);
      }
    }

    function fillExif(ex) {
      if (!ex || !ex.ok) return;
      var E = ex.ifd0, X = ex.exif, G = ex.gps, uc = userComment(X[0x9286], ex.le);
      add('Hidden and embedded data', 'EXIF data', 'Present');

      add('Camera', 'Camera make', E[0x010F]);
      add('Camera', 'Camera model', E[0x0110]);
      add('Camera', 'Lens make', X[0xA433]);
      add('Camera', 'Lens model', X[0xA434]);
      add('Camera', 'Software', E[0x0131]);
      add('Camera', 'Camera serial number', X[0xA431]);
      add('Camera', 'Lens serial number', X[0xA435]);
      add('Camera', 'Owner name', X[0xA430]);
      if (E[0x010F] || E[0x0110]) risk('Camera make and model');
      if (X[0xA431] || X[0xA435]) risk('Camera or lens serial number');
      if (X[0xA430]) risk('Owner name');
      if (E[0x0131]) risk('Software used to edit the picture');

      add('Capture settings', 'Exposure time', fExposure(X[0x829A]));
      add('Capture settings', 'Aperture', fF(X[0x829D]));
      add('Capture settings', 'ISO', firstNum(X[0x8827]));
      add('Capture settings', 'Focal length', fMm(X[0x920A]));
      var f35 = firstNum(X[0xA405]);
      add('Capture settings', 'Focal length (35 mm equivalent)', f35 ? f35 + ' mm' : '');
      add('Capture settings', 'Exposure compensation', fBias(X[0x9204]));
      add('Capture settings', 'Exposure program', EXPPROG[X[0x8822]]);
      add('Capture settings', 'Metering mode', METERING[X[0x9207]]);
      add('Capture settings', 'Flash', X[0x9209] === undefined ? '' : ((X[0x9209] & 1) ? 'Fired' : 'Did not fire'));
      add('Capture settings', 'White balance', X[0xA403] === undefined ? '' : (X[0xA403] === 0 ? 'Auto' : 'Manual'));
      add('Capture settings', 'Orientation', E[0x0112] ? E[0x0112] + ' – ' + (ORIENT[E[0x0112]] || '') : '');

      var dt = fDate(X[0x9003]), dd = fDate(X[0x9004]), dm = fDate(E[0x0132]);
      add('Dates', 'Date taken', dt);
      add('Dates', 'Date digitized', dd);
      add('Dates', 'Date modified', dm);
      add('Dates', 'Time zone offset', X[0x9011] || X[0x9010]);
      if (dt || dd || dm) risk('Date and time the picture was taken');

      add('Notes and ownership', 'Description', E[0x010E]);
      add('Notes and ownership', 'Artist', E[0x013B]);
      add('Notes and ownership', 'Copyright', E[0x8298]);
      add('Notes and ownership', 'User comment', clip(uc, 200));
      add('Notes and ownership', 'Image unique ID', X[0xA420]);
      if (E[0x013B] || E[0x8298]) risk('Author or copyright text');
      if (E[0x010E] || uc) risk('Captions or comments');
      if (X[0xA420]) risk('Unique image ID');

      var xr = ratNum(E[0x011A]), yr = ratNum(E[0x011B]);
      if (xr && yr) add('Color and format details', 'Resolution (EXIF)', dpiText(E[0x0128] === 3 ? xr * 2.54 : xr, E[0x0128] === 3 ? yr * 2.54 : yr));
      add('Color and format details', 'Color space', X[0xA001] === 1 ? 'sRGB' : (X[0xA001] === 65535 ? 'Uncalibrated' : ''));
      if (X[0x9000] && X[0x9000].bytes) add('Color and format details', 'EXIF version', ascii(X[0x9000].bytes, 0, 4));
      if (ex.makerNote) add('Hidden and embedded data', 'Manufacturer notes (MakerNote)', FP.formatBytes(ex.makerNote) + ' of camera-specific data');
      if (ex.hasThumb) {
        add('Hidden and embedded data', 'Embedded thumbnail', 'Present. It can show the original picture even if this one was cropped.');
        risk('Embedded thumbnail picture');
      }

      var lat = gpsDeg(G[2], G[1]), lon = gpsDeg(G[4], G[3]);
      if (lat && lon) {
        add('Location (GPS)', 'Latitude', lat.text);
        add('Location (GPS)', 'Longitude', lon.text);
        add('Location (GPS)', 'Coordinates (paste into a map)', lat.dec.toFixed(6) + ', ' + lon.dec.toFixed(6));
        risk('Location (GPS coordinates)');
      } else if (Object.keys(G).length) {
        add('Location (GPS)', 'GPS data', 'Present, but the coordinates could not be read');
        risk('Location (GPS data)');
      }
      var alt = ratNum(G[6]), dir = ratNum(G[0x11]);
      if (alt !== null) add('Location (GPS)', 'Altitude', tn(alt, 1) + ' m' + (G[5] === 1 ? ' below sea level' : ''));
      if (dir !== null) add('Location (GPS)', 'Direction the camera faced', tn(dir, 0) + '°');
      if (G[0x1D] || Array.isArray(G[7])) {
        var gt = Array.isArray(G[7]) && G[7].length === 3 ? G[7].map(function (r) { return two(Math.floor(ratNum(r) || 0)); }).join(':') : '';
        add('Location (GPS)', 'GPS date and time (UTC)', fDate(G[0x1D]) + (gt ? ' ' + gt : ''));
      }
    }

    if (type === 'jpeg') {
      var jb = new Uint8Array(await file.arrayBuffer()), M = null;
      try { M = IT.readJpegMeta(jb); } catch (e) { add('Hidden and embedded data', 'Problem', e.message); }
      if (M) {
        fillExif(M.exif);
        if (M.sof) {
          add('Color and format details', 'JPEG type', M.sof.m === 0xC2 ? 'Progressive' : (M.sof.m === 0xC0 || M.sof.m === 0xC1 ? 'Baseline' : 'Other'));
          add('Color and format details', 'Color channels', M.sof.comps === 1 ? 'Grayscale' : (M.sof.comps === 3 ? 'Color (3 channels)' : (M.sof.comps === 4 ? 'CMYK (4 channels)' : M.sof.comps)));
          add('Color and format details', 'Bits per channel', M.sof.bits);
        }
        if (M.jfif) {
          add('Color and format details', 'JFIF version', M.jfif.ver);
          add('Color and format details', 'JFIF density', M.jfif.units === 1 ? dpiText(M.jfif.x, M.jfif.y) : (M.jfif.units === 2 ? dpiText(M.jfif.x * 2.54, M.jfif.y * 2.54) : 'No units stored (aspect ratio only)'));
        }
        if (M.icc.length) {
          var parts = M.icc.slice().sort(function (a, b) { return a.seq - b.seq; }), tot = 0, off = 0;
          parts.forEach(function (c) { tot += c.data.length; });
          var buf = new Uint8Array(tot);
          parts.forEach(function (c) { buf.set(c.data, off); off += c.data.length; });
          var ii = iccInfo(buf);
          add('Color and format details', 'Color profile', (ii.desc || ii.space || 'Present') + ' (' + FP.formatBytes(ii.size) + ')');
        }
        if (M.xmp) { add('Hidden and embedded data', 'XMP data', 'Present (' + FP.formatBytes(M.xmp) + ')'); risk('XMP data (editing history, authors)'); }
        if (M.iptc) {
          add('Hidden and embedded data', 'IPTC / Photoshop data', M.iptc.length ? 'Present' : 'Present (no readable text fields)');
          M.iptc.forEach(function (r) {
            add('Notes and ownership', 'IPTC: ' + r[0], clip(r[1], 160));
            if (/^(Author|Copyright|Credit|Source|Author title)$/.test(r[0])) risk('Author or copyright text');
            else if (/^(Caption|Headline|Title|Keywords)$/.test(r[0])) risk('Captions or comments');
            else if (/^(City|State|Country)$/.test(r[0])) risk('Place names written in the picture');
          });
        }
        M.comments.forEach(function (c) { if (c) { add('Notes and ownership', 'JPEG comment', clip(c, 200)); risk('Captions or comments'); } });
        if (M.mpf) add('Hidden and embedded data', 'Multi-picture data', 'Present (extra pictures, such as depth or HDR data, may be stored in this file)');
        if (M.trailing > 0) { add('Hidden and embedded data', 'Extra data after the picture', FP.formatBytes(M.trailing)); risk('Extra data attached to the end of the file'); }
      }
    } else if (type === 'png') {
      var pb = new Uint8Array(await file.arrayBuffer()), P = IT.readPngMeta(pb);
      fillExif(P.exif);
      if (P.ihdr) {
        add('Color and format details', 'Bit depth', P.ihdr.depth + ' bits per channel');
        add('Color and format details', 'Color type', PNG_CT[P.ihdr.ct]);
        add('Color and format details', 'Interlaced', P.ihdr.il ? 'Yes' : 'No');
      }
      if (P.anim) add('Color and format details', 'Animated', P.anim + ' frames');
      if (P.dpi) add('Color and format details', 'Stored DPI', dpiText(P.dpi.x, P.dpi.y));
      if (P.icc) add('Color and format details', 'Color profile', P.icc);
      if (P.srgb) add('Color and format details', 'Color space', 'sRGB');
      if (P.time) { add('Dates', 'Last modified (stored in the file)', P.time); risk('Date and time stored in the picture'); }
      P.texts.forEach(function (t) {
        add('Notes and ownership', t[0], clip(t[1], 160));
        var k = t[0].toLowerCase();
        if (/^(author|artist|copyright|creator)$/.test(k)) risk('Author or copyright text');
        else if (/^(comment|description|title)$/.test(k)) risk('Captions or comments');
        else if (k === 'software') risk('Software used to edit the picture');
        else if (k === 'creation time') risk('Date and time stored in the picture');
        else if (k.indexOf('xml:com.adobe.xmp') === 0) risk('XMP data (editing history, authors)');
      });
      add('Hidden and embedded data', 'PNG sections', uniq(P.chunks));
    } else if (type === 'webp') {
      var wb = new Uint8Array(await file.arrayBuffer()), W = IT.readWebpMeta(wb);
      fillExif(W.exif);
      if (W.vp8x) add('Color and format details', 'Transparency', W.alpha ? 'Yes' : 'No');
      if (W.anim) add('Color and format details', 'Animated', W.frames + ' frames');
      if (W.icc) add('Color and format details', 'Color profile', 'Present (' + FP.formatBytes(W.icc) + ')');
      if (W.xmp) { add('Hidden and embedded data', 'XMP data', 'Present (' + FP.formatBytes(W.xmp) + ')'); risk('XMP data (editing history, authors)'); }
      add('Hidden and embedded data', 'WebP sections', uniq(W.chunks));
    } else if (type === 'svg') {
      var txt = (await file.text()).slice(0, 300000);
      try {
        var sz = IT.svgSize(new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement);
        add('File', 'Declared size', sz.w + ' × ' + sz.h + ' px (an SVG is made of shapes, so it has no fixed pixels)');
      } catch (e) { /* the size is optional */ }
      if (/<metadata[\s>]/i.test(txt)) add('Hidden and embedded data', 'Metadata block', 'Present');
      if (/<title[\s>]/i.test(txt)) add('Notes and ownership', 'Title element', 'Present');
      if (/<desc[\s>]/i.test(txt)) add('Notes and ownership', 'Description element', 'Present');
      var made = /inkscape:|sodipodi:/i.test(txt) ? 'Inkscape' : (/Adobe Illustrator/i.test(txt) ? 'Adobe Illustrator' : (/Sketch/i.test(txt) && /sketch:/i.test(txt) ? 'Sketch' : ''));
      if (made) { add('Hidden and embedded data', 'Created or edited with', made); risk('Software used to edit the picture'); }
    } else {
      add('Hidden and embedded data', 'Metadata', 'This format does not store readable camera or location details that this tool can show.');
    }

    if (risks.length) {
      add('Privacy check', 'Result', 'This file contains: ' + risks.join('; ') + '.');
      add('Privacy check', 'What to do', 'Remove it with the EXIF Remover before you share the picture online.');
    } else {
      add('Privacy check', 'Result', 'No personal details such as location, camera or author were found.');
    }
    var rows = [];
    order.forEach(function (t) {
      if (S[t].length) { rows.push([t]); S[t].forEach(function (r) { rows.push(r); }); }
    });
    return metaResult(file, rows);
  };

  IT.register('image-metadata-viewer', {
    kinds: ['image-any'], multiple: true, maxFiles: 20, actionLabel: 'Read Metadata', doneWord: 'read',
    emptyText: 'Add your pictures above, then press “Read Metadata” to see the hidden details inside them.',
    settings: [],
    note: 'Metadata is the hidden information stored inside a picture file. This tool only reads your files. Nothing is changed or uploaded.',
    run: function (file) { return IT.readMeta(file); }
  });

  /* ---------- EXIF Remover ---------- */
  var REMOVED_NAMES = { tEXt: 'Text notes (title, author, software)', zTXt: 'Text notes (title, author, software)', iTXt: 'Text notes (title, author, software)', eXIf: 'EXIF (camera and location details)', tIME: 'Last-modified time' };
  function pickRemoved(m, k, n) { m[k] = (m[k] || 0) + n; }

  // A tiny EXIF section that holds only the "rotate" note, so photos stay upright.
  function miniExif(o) {
    return new Uint8Array([0xFF, 0xE1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
      0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00,
      0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, o, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  }

  IT.stripJpeg = function (u8, o) {
    var w = IT.jpegWalk(u8);
    if (w.eoi < 0) throw new Error('This JPG file looks damaged (it ends too early).');
    var kept = [], removed = {}, orientation = 1, gps = false;
    w.segs.forEach(function (sg) {
      var m = sg.m, len = sg.e - sg.s, d = sg.s + 4, drop = false, id;
      if ((m >= 0xE0 && m <= 0xEF) || m === 0xFE) {
        id = ascii(u8, d, 30);
        if (m === 0xE0) {
          drop = id.indexOf('JFIF\0') !== 0;
          if (drop) pickRemoved(removed, 'Other embedded data', len);
        } else if (m === 0xE1) {
          drop = true;
          if (id.indexOf('Exif\0\0') === 0) {
            pickRemoved(removed, 'EXIF (camera and location details)', len);
            var ex = IT.parseExif(u8, d + 6);
            if (ex.ok) {
              orientation = Number(ex.ifd0[0x0112]) || 1;
              if (Object.keys(ex.gps).length) gps = true;
            }
          } else if (id.indexOf('http://ns.adobe.com/') === 0) {
            pickRemoved(removed, 'XMP data (editing history, authors)', len);
          } else {
            pickRemoved(removed, 'Other embedded data', len);
          }
        } else if (m === 0xE2) {
          if (id.indexOf('ICC_PROFILE\0') === 0) {
            if (!o.keepProfile) { drop = true; pickRemoved(removed, 'Color profile', len); }
          } else { drop = true; pickRemoved(removed, 'Other embedded data', len); }
        } else if (m === 0xED) {
          drop = true; pickRemoved(removed, 'IPTC / Photoshop data (captions, authors)', len);
        } else if (m === 0xEE) {
          if (id.indexOf('Adobe') !== 0) { drop = true; pickRemoved(removed, 'Other embedded data', len); }
        } else if (m === 0xFE) {
          drop = true; pickRemoved(removed, 'Comments', len);
        } else {
          drop = true; pickRemoved(removed, 'Other embedded data', len);
        }
      }
      if (!drop) kept.push(u8.subarray(sg.s, m === 0xDA ? sg.scanEnd : sg.e));
    });
    var out = [u8.subarray(0, 2)].concat(kept), keptNote = false;
    if (o.keepOrientation && orientation > 1 && orientation <= 8) {
      var at = (out[1] && out[1][0] === 0xFF && out[1][1] === 0xE0) ? 2 : 1;
      out.splice(at, 0, miniExif(orientation));
      keptNote = true;
    }
    if (u8.length > w.eoi) pickRemoved(removed, 'Extra data after the picture', u8.length - w.eoi);
    return { blob: new Blob(out, { type: 'image/jpeg' }), removed: removed, gps: gps, keptNote: keptNote };
  };

  IT.stripPng = function (u8, o) {
    var sig = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], i;
    for (i = 0; i < 8; i++) { if (u8[i] !== sig[i]) throw new Error('This PNG file looks damaged.'); }
    var keepAnc = { tRNS: 1, gAMA: 1, cHRM: 1, sRGB: 1, sBIT: 1, bKGD: 1, hIST: 1, pHYs: 1, sPLT: 1, acTL: 1, fcTL: 1, fdAT: 1, cICP: 1 };
    var out = [u8.subarray(0, 8)], removed = {}, gps = false, pos = 8, ended = false;
    while (pos + 12 <= u8.length) {
      var len = rd32(u8, pos, false), type = ascii(u8, pos + 4, 4), end = pos + 12 + len;
      if (end > u8.length) throw new Error('This PNG file looks damaged (a section is cut short).');
      var critical = (u8[pos + 4] & 0x20) === 0;
      if (critical || keepAnc[type] || (type === 'iCCP' && o.keepProfile)) {
        out.push(u8.subarray(pos, end));
      } else {
        pickRemoved(removed, REMOVED_NAMES[type] || (type === 'iCCP' ? 'Color profile' : 'Other embedded data (' + type + ')'), end - pos);
        if (type === 'eXIf') {
          var ex = IT.parseExif(u8, ascii(u8, pos + 8, 4) === 'Exif' ? pos + 14 : pos + 8);
          if (ex.ok && Object.keys(ex.gps).length) gps = true;
        }
      }
      pos = end;
      if (type === 'IEND') { ended = true; break; }
    }
    if (!ended) throw new Error('This PNG file looks damaged (it ends too early).');
    if (pos < u8.length) pickRemoved(removed, 'Extra data after the picture', u8.length - pos);
    return { blob: new Blob(out, { type: 'image/png' }), removed: removed, gps: gps };
  };

  IT.stripWebp = function (u8, o) {
    if (ascii(u8, 0, 4) !== 'RIFF' || ascii(u8, 8, 4) !== 'WEBP') throw new Error('This WebP file looks damaged.');
    var end = Math.min(u8.length, 8 + rd32(u8, 4, true)), pos = 12, parts = [], removed = {}, gps = false, total = 4;
    while (pos + 8 <= end) {
      var f = ascii(u8, pos, 4), size = rd32(u8, pos + 4, true), next = pos + 8 + size;
      if (next > end) throw new Error('This WebP file looks damaged (a section is cut short).');
      var bytes = u8.subarray(pos, next), drop = false;
      if (f === 'EXIF') {
        drop = true;
        pickRemoved(removed, 'EXIF (camera and location details)', bytes.length);
        var st = pos + 8;
        if (ascii(u8, st, 4) === 'Exif') st += 6;
        var ex = IT.parseExif(u8, st);
        if (ex.ok && Object.keys(ex.gps).length) gps = true;
      } else if (f === 'XMP ') {
        drop = true; pickRemoved(removed, 'XMP data (editing history, authors)', bytes.length);
      } else if (f === 'ICCP' && !o.keepProfile) {
        drop = true; pickRemoved(removed, 'Color profile', bytes.length);
      }
      if (!drop) {
        if (f === 'VP8X') {
          bytes = u8.slice(pos, next);
          bytes[8] = bytes[8] & ~(0x08 | 0x04 | (o.keepProfile ? 0 : 0x20));
        }
        parts.push(bytes); total += bytes.length;
        if (size & 1) { parts.push(new Uint8Array(1)); total += 1; }
      }
      pos = next + (size & 1);
    }
    var head = new Uint8Array(12);
    head.set([0x52, 0x49, 0x46, 0x46], 0);
    head[4] = total & 255; head[5] = (total >>> 8) & 255; head[6] = (total >>> 16) & 255; head[7] = (total >>> 24) & 255;
    head.set([0x57, 0x45, 0x42, 0x50], 8);
    return { blob: new Blob([head].concat(parts), { type: 'image/webp' }), removed: removed, gps: gps };
  };

  IT.register('exif-remover', {
    kinds: ['image-web'], multiple: true, maxFiles: 50, actionLabel: 'Remove Hidden Data', doneWord: 'cleaned', zipName: 'clean-images.zip',
    emptyText: 'Add your photos above, then press “Remove Hidden Data”. You will see what was removed from each one.',
    settings: [
      { id: 'method', type: 'select', label: 'Method', value: 'strip', options: [['strip', 'Remove data only (no quality loss)'], ['resave', 'Re-save the picture']], hint: '“Remove data only” cuts the hidden sections out of the file and leaves the picture itself untouched. “Re-save” draws the picture again, which also removes anything else, but JPG and WebP lose a little quality and animations are lost.' },
      { id: 'keepOrientation', type: 'checkbox', label: 'Keep the “rotate” note so photos stay upright', value: true, hint: 'Phones often store photos sideways with a note on how to turn them. That note holds no personal information.', show: function (s) { return s.method === 'strip'; } },
      { id: 'keepProfile', type: 'checkbox', label: 'Keep the color profile', value: true, hint: 'It keeps colors accurate and is not personal information.', show: function (s) { return s.method === 'strip'; } },
      { id: 'quality', type: 'range', label: 'Quality (JPG and WebP)', min: 50, max: 100, step: 1, value: 92, unit: '%', show: function (s) { return s.method === 'resave'; } }
    ],
    note: 'Check a result with the Image Metadata Viewer if you want proof. File names get “-clean” added.',
    run: async function (file, s) {
      var type = await FP.sniff(file), before = file.size;
      var mime = type === 'png' ? 'image/png' : (type === 'webp' ? 'image/webp' : 'image/jpeg');
      if (s.method === 'resave') {
        var ld = await IT.load(file);
        try {
          IT.checkPixels(ld.w, ld.h);
          var canvas = IT.scale(ld.img, ld.w, ld.h, ld.w, ld.h, mime === 'image/jpeg' ? '#ffffff' : null);
          var blob = await IT.encode(canvas, mime, (s.quality || 92) / 100);
          return { blob: blob, name: IT.outName(file, mime, '-clean'), compare: false, beforeBytes: before, afterBytes: blob.size,
            stats: [{ text: 'All hidden data removed', good: true }, 'Picture saved again at ' + ld.w + ' × ' + ld.h + ' px', FP.formatBytes(before) + ' → ' + FP.formatBytes(blob.size)] };
        } finally { URL.revokeObjectURL(ld.url); }
      }
      var u8 = new Uint8Array(await file.arrayBuffer());
      var opts = { keepProfile: s.keepProfile !== false, keepOrientation: s.keepOrientation !== false };
      var res = type === 'png' ? IT.stripPng(u8, opts) : (type === 'webp' ? IT.stripWebp(u8, opts) : IT.stripJpeg(u8, opts));
      var stats = [], keys = Object.keys(res.removed);
      if (res.gps) stats.push({ text: 'Location (GPS) removed', good: true });
      if (keys.length) keys.forEach(function (k) { stats.push('Removed: ' + k + ' (' + FP.formatBytes(res.removed[k]) + ')'); });
      else stats.push({ text: 'No hidden data found. The file was already clean.', good: true });
      if (res.keptNote) stats.push('Kept only the rotate note (no personal data)');
      stats.push('Picture untouched', FP.formatBytes(before) + ' → ' + FP.formatBytes(res.blob.size));
      return { blob: res.blob, name: IT.outName(file, mime, '-clean'), compare: false, beforeBytes: before, afterBytes: res.blob.size, stats: stats };
    }
  });

  /* ---------- Image Color Picker ---------- */
  function toHex(r, g, b) { return '#' + [r, g, b].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('').toUpperCase(); }
  function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  }
  function inkFor(r, g, b) { return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#17283B' : '#FFFFFF'; }

  // Finds the main colors of a picture (groups similar colors, then keeps distinct ones).
  IT.palette = function (data, w, h, n) {
    var step = Math.max(1, Math.floor(Math.sqrt(w * h / 40000))), buckets = {}, total = 0, x, y;
    for (y = 0; y < h; y += step) {
      for (x = 0; x < w; x += step) {
        var i = (y * w + x) * 4;
        if (data[i + 3] < 128) continue;
        var key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4), bk = buckets[key];
        if (!bk) bk = buckets[key] = { c: 0, r: 0, g: 0, b: 0 };
        bk.c++; bk.r += data[i]; bk.g += data[i + 1]; bk.b += data[i + 2];
        total++;
      }
    }
    var arr = Object.keys(buckets).map(function (k) { return buckets[k]; }).sort(function (a, b) { return b.c - a.c; });
    var out = [];
    for (var j = 0; j < arr.length && out.length < n; j++) {
      var c = [Math.round(arr[j].r / arr[j].c), Math.round(arr[j].g / arr[j].c), Math.round(arr[j].b / arr[j].c)];
      var far = out.every(function (o) {
        var dr = o.rgb[0] - c[0], dg = o.rgb[1] - c[1], db = o.rgb[2] - c[2];
        return Math.sqrt(dr * dr + dg * dg + db * db) > 48;
      });
      if (far) out.push({ rgb: c, pct: Math.max(1, Math.round(arr[j].c / Math.max(1, total) * 100)) });
    }
    return out;
  };

  IT.loadForIcon = async function (file) {
    if (FP.ext(file.name) !== 'svg') return IT.load(file);
    var parsed = new DOMParser().parseFromString(await file.text(), 'image/svg+xml'), svg = parsed.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg' || parsed.querySelector('parsererror')) throw new Error('This SVG file could not be read. It may be damaged or not a valid SVG.');
    var sz = IT.svgSize(svg), k = 1024 / Math.max(sz.w, sz.h);
    if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 ' + sz.w + ' ' + sz.h);
    svg.setAttribute('width', String(Math.max(1, Math.round(sz.w * k))));
    svg.setAttribute('height', String(Math.max(1, Math.round(sz.h * k))));
    return IT.load(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  };

  IT.mountColorPicker = function (root) {
    root.innerHTML =
      '<div class="tool-main"><div data-upload></div>' +
      '<div class="picker" data-picker hidden>' +
        '<div><div class="picker-stage"><canvas data-cv tabindex="0" aria-label="Your picture. Click or tap to pick a color. When focused, use the arrow keys to move and Enter to pick."></canvas>' +
        '<div class="loupe" data-loupe hidden><canvas data-lc width="99" height="99"></canvas></div></div>' +
        '<p class="hint center">Click or tap the picture to pick a color, and drag to explore. Keyboard: arrow keys move, Enter picks.</p></div>' +
        '<aside class="picker-side" aria-label="Colors">' +
          '<div class="color-now"><span class="color-big" data-big></span><div data-vals></div></div>' +
          '<h3 class="settings-group">Picked colors</h3><div class="swatches" data-hist></div><p class="hint" data-hist-empty>Nothing picked yet. Click the picture.</p>' +
          '<h3 class="settings-group">Main colors in this picture</h3><div class="swatches" data-pal></div>' +
          '<div class="action-bar"><button type="button" class="btn btn-outline btn-sm" data-copy-all>Copy picked colors</button><button type="button" class="btn btn-outline btn-sm" data-clear>Clear picked</button></div>' +
        '</aside></div></div>';

    var $ = function (s) { return root.querySelector(s); };
    var picker = $('[data-picker]'), cv = $('[data-cv]'), loupe = $('[data-loupe]'), lc = $('[data-lc]'), big = $('[data-big]');
    var vals = $('[data-vals]'), histEl = $('[data-hist]'), histEmpty = $('[data-hist-empty]'), palEl = $('[data-pal]');
    var ctx = cv.getContext('2d', { willReadFrequently: true }), lctx = lc.getContext('2d');
    var hist = [], cur = null, down = false, token = 0;

    function swatch(hex) {
      var b = doc.createElement('button');
      b.type = 'button'; b.className = 'swatch'; b.textContent = hex;
      b.setAttribute('data-copy', hex); b.setAttribute('aria-label', 'Copy ' + hex);
      b.style.setProperty('--c', hex);
      b.style.setProperty('--sw-text', inkFor(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)));
      return b;
    }
    function row(label, value) {
      var r = doc.createElement('div'), l = doc.createElement('span'), c = doc.createElement('code'), btn = doc.createElement('button');
      r.className = 'val-row'; l.className = 'val-label'; l.textContent = label; c.textContent = value;
      btn.type = 'button'; btn.className = 'btn btn-outline btn-sm'; btn.textContent = 'Copy'; btn.setAttribute('data-copy', value);
      btn.setAttribute('aria-label', 'Copy ' + label + ' ' + value);
      r.appendChild(l); r.appendChild(c); r.appendChild(btn);
      return r;
    }
    function renderCurrent() {
      var p = cur.px, hex = toHex(p.r, p.g, p.b), hsl = toHsl(p.r, p.g, p.b);
      big.style.setProperty('--c', p.a === 0 ? 'transparent' : hex);
      vals.innerHTML = '';
      if (p.a === 0) {
        var t = doc.createElement('p');
        t.className = 'hint'; t.textContent = 'This pixel is transparent, so it has no color.';
        vals.appendChild(t);
        return;
      }
      vals.appendChild(row('HEX', hex));
      vals.appendChild(row('RGB', 'rgb(' + p.r + ', ' + p.g + ', ' + p.b + ')'));
      vals.appendChild(row('HSL', 'hsl(' + hsl[0] + ', ' + hsl[1] + '%, ' + hsl[2] + '%)'));
      var info = doc.createElement('p');
      info.className = 'hint';
      info.textContent = 'Pixel ' + cur.x + ', ' + cur.y + (p.a < 255 ? ' · partly transparent (' + Math.round(p.a / 2.55) + '% opaque)' : '');
      vals.appendChild(info);
    }
    function renderHist() {
      histEl.innerHTML = '';
      hist.forEach(function (h) { histEl.appendChild(swatch(h)); });
      histEmpty.hidden = hist.length > 0;
    }
    function renderPalette(list) {
      palEl.innerHTML = '';
      list.forEach(function (c) {
        var b = swatch(toHex(c.rgb[0], c.rgb[1], c.rgb[2]));
        b.title = 'About ' + c.pct + '% of the picture';
        palEl.appendChild(b);
      });
    }
    function drawLoupe(x, y) {
      lctx.imageSmoothingEnabled = false;
      lctx.fillStyle = '#ffffff'; lctx.fillRect(0, 0, 99, 99);
      lctx.drawImage(cv, x - 5, y - 5, 11, 11, 0, 0, 99, 99);
      lctx.lineWidth = 2; lctx.strokeStyle = '#ffffff'; lctx.strokeRect(44, 44, 11, 11);
      lctx.lineWidth = 1; lctx.strokeStyle = '#17283B'; lctx.strokeRect(45.5, 45.5, 8, 8);
      var rect = cv.getBoundingClientRect(), stage = cv.parentNode.getBoundingClientRect();
      var lx = (x + 0.5) * rect.width / cv.width + (rect.left - stage.left);
      var ly = (y + 0.5) * rect.height / cv.height + (rect.top - stage.top);
      loupe.style.left = lx + 'px'; loupe.style.top = ly + 'px';
      loupe.style.marginTop = ly < 130 ? '30px' : '';
      loupe.hidden = false;
    }
    function show(x, y, withLoupe) {
      var d = ctx.getImageData(x, y, 1, 1).data;
      cur = { x: x, y: y, px: { r: d[0], g: d[1], b: d[2], a: d[3] } };
      renderCurrent();
      if (withLoupe) drawLoupe(x, y); else loupe.hidden = true;
    }
    function commit() {
      if (!cur) return;
      if (cur.px.a === 0) { FP.ui.toast('That spot is transparent. Pick another spot.', 'info', 3000); return; }
      var hex = toHex(cur.px.r, cur.px.g, cur.px.b);
      if (hist[0] !== hex) hist.unshift(hex);
      hist = hist.slice(0, 24);
      renderHist();
    }
    function pos(e) {
      var r = cv.getBoundingClientRect();
      return {
        x: clampN(Math.floor((e.clientX - r.left) * cv.width / r.width), 0, cv.width - 1),
        y: clampN(Math.floor((e.clientY - r.top) * cv.height / r.height), 0, cv.height - 1)
      };
    }

    cv.addEventListener('pointerdown', function (e) {
      down = true;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* not needed */ }
      var p = pos(e); show(p.x, p.y, true);
      e.preventDefault();
    });
    cv.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' && !down) return;
      var p = pos(e); show(p.x, p.y, true);
    });
    cv.addEventListener('pointerup', function (e) {
      if (!down) return;
      down = false; commit();
      if (e.pointerType !== 'mouse') loupe.hidden = true;
    });
    cv.addEventListener('pointercancel', function () { down = false; loupe.hidden = true; });
    cv.addEventListener('pointerleave', function () { if (!down) loupe.hidden = true; });
    cv.addEventListener('blur', function () { loupe.hidden = true; });
    cv.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (k) {
        e.preventDefault();
        var st = e.shiftKey ? 10 : 1, c = cur || { x: 0, y: 0 };
        show(clampN(c.x + k[0] * st, 0, cv.width - 1), clampN(c.y + k[1] * st, 0, cv.height - 1), true);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); commit();
      }
    });

    root.addEventListener('click', function (e) {
      var c = e.target.closest('[data-copy]');
      if (c) { FP.toolkit.copyText(c.getAttribute('data-copy'), 'Copied ' + c.getAttribute('data-copy')); return; }
      if (e.target.closest('[data-copy-all]')) {
        if (hist.length) FP.toolkit.copyText(hist.join('\n'), 'Picked colors copied.');
        else FP.ui.toast('Pick a color first.', 'info', 3000);
      } else if (e.target.closest('[data-clear]')) {
        hist = []; renderHist();
      }
    });

    function unload() { token++; picker.hidden = true; hist = []; cur = null; renderHist(); }
    async function loadFile(file) {
      var my = ++token;
      try {
        var ld = await IT.loadForIcon(file);
        IT.checkPixels(ld.w, ld.h);
        var k = Math.min(1, 2400 / Math.max(ld.w, ld.h));
        var w = Math.max(1, Math.round(ld.w * k)), h = Math.max(1, Math.round(ld.h * k));
        var sc = IT.scale(ld.img, ld.w, ld.h, w, h);
        URL.revokeObjectURL(ld.url);
        if (my !== token) return;
        cv.width = w; cv.height = h;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(sc, 0, 0);
        picker.hidden = false;
        hist = []; renderHist();
        renderPalette(IT.palette(ctx.getImageData(0, 0, w, h).data, w, h, 8));
        show(Math.floor(w / 2), Math.floor(h / 2), false);
      } catch (err) { FP.ui.toast(err.message, 'error'); }
    }

    FP.upload.mount($('[data-upload]'), {
      kinds: ['image-any'], multiple: false, acceptHandoff: true,
      onChange: function (files) { if (files[0]) loadFile(files[0]); else unload(); }
    });
  };

  IT.register('image-color-picker', { custom: IT.mountColorPicker });

  /* ---------- Favicon Generator ---------- */
  function roundPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  IT.drawIcon = function (src, sw, sh, size, s) {
    var c = doc.createElement('canvas');
    c.width = size; c.height = size;
    var ctx = c.getContext('2d');
    if (s.shape === 'circle') { ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.closePath(); ctx.clip(); }
    else if (s.shape === 'rounded') { roundPath(ctx, 0, 0, size, size, size * 0.22); ctx.clip(); }
    if (s.bg === 'color') { ctx.fillStyle = s.bgColor || '#ffffff'; ctx.fillRect(0, 0, size, size); }
    var pad = Math.round(size * (s.padding || 0) / 100), inner = Math.max(1, size - 2 * pad);
    if (s.fit === 'cover') {
      var m = Math.min(sw, sh), sq = doc.createElement('canvas');
      sq.width = m; sq.height = m;
      sq.getContext('2d').drawImage(src, (sw - m) / 2, (sh - m) / 2, m, m, 0, 0, m, m);
      ctx.drawImage(IT.scale(sq, m, m, inner, inner), pad, pad);
    } else {
      var k = Math.min(inner / sw, inner / sh), dw = Math.max(1, Math.round(sw * k)), dh = Math.max(1, Math.round(sh * k));
      ctx.drawImage(IT.scale(src, sw, sh, dw, dh), pad + Math.round((inner - dw) / 2), pad + Math.round((inner - dh) / 2));
    }
    return c;
  };

  // Builds a .ico file that holds PNG pictures of several sizes.
  IT.buildIco = async function (items) {
    var head = new DataView(new ArrayBuffer(6 + 16 * items.length)), datas = [], offset = 6 + 16 * items.length, i;
    head.setUint16(0, 0, true); head.setUint16(2, 1, true); head.setUint16(4, items.length, true);
    for (i = 0; i < items.length; i++) {
      var buf = new Uint8Array(await items[i].blob.arrayBuffer()), o = 6 + 16 * i, sz = items[i].size >= 256 ? 0 : items[i].size;
      head.setUint8(o, sz); head.setUint8(o + 1, sz); head.setUint8(o + 2, 0); head.setUint8(o + 3, 0);
      head.setUint16(o + 4, 1, true); head.setUint16(o + 6, 32, true);
      head.setUint32(o + 8, buf.length, true); head.setUint32(o + 12, offset, true);
      offset += buf.length; datas.push(buf);
    }
    return new Blob([head.buffer].concat(datas), { type: 'image/x-icon' });
  };

  function favSnippet(s) {
    var l = [
      '<link rel="icon" href="/favicon.ico" sizes="48x48">',
      '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
      '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
      '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">'
    ];
    if (s.extras) l.push('<link rel="manifest" href="/site.webmanifest">');
    return l.join('\n');
  }

  var FAV_SIZES = [16, 32, 48, 180, 192, 512];

  IT.register('favicon-generator', {
    kinds: ['image-any'], multiple: false, actionLabel: 'Create Favicon Package', doneWord: 'turned into a favicon package',
    emptyText: 'Add a picture above. A live preview of your icon appears here.',
    settings: [
      { id: 'shape', type: 'select', label: 'Shape', value: 'square', options: [['square', 'Square (as is)'], ['rounded', 'Rounded corners'], ['circle', 'Circle']] },
      { id: 'fit', type: 'select', label: 'Picture fit', value: 'contain', options: [['contain', 'Show the whole picture'], ['cover', 'Fill the square (crops the edges)']], hint: 'Use “Fill” for a photo, or “Show the whole picture” for a logo.' },
      { id: 'padding', type: 'range', label: 'Space around the picture', min: 0, max: 30, step: 1, value: 0, unit: '%' },
      { id: 'bg', type: 'select', label: 'Background', value: 'transparent', options: [['transparent', 'Transparent'], ['color', 'Solid color']], hint: 'iPhones fill transparent areas of the home-screen icon with black, so a solid color is often better.' },
      { id: 'bgColor', type: 'color', label: 'Background color', value: '#ffffff', show: function (s) { return s.bg === 'color'; } },
      { id: 'extras', type: 'checkbox', label: 'Include the web manifest and an HTML code file', value: true },
      { id: 'appName', type: 'text', label: 'App or site name (for the manifest)', placeholder: 'Optional', maxlength: 60, show: function (s) { return s.extras; } }
    ],
    note: 'Start from a square picture of at least 512 × 512 px for the sharpest icons. Upload all the files to the main folder of your website, then paste the code into your pages’ <head>.',
    onReady: function (ui) {
      var host = ui.stage, base = null, timer = 0;
      host.innerHTML =
        '<div class="fav-preview" data-prev></div>' +
        '<div class="code-box"><div class="code-head"><strong>HTML to paste into your page’s &lt;head&gt;</strong><button type="button" class="btn btn-primary btn-sm" data-copy-code>Copy code</button></div><pre><code data-code></code></pre></div>';
      var prev = host.querySelector('[data-prev]'), code = host.querySelector('[data-code]');
      function draw() {
        if (!base) return;
        var s = ui.values();
        prev.innerHTML = '';
        [16, 32, 48, 180].forEach(function (sz) {
          var f = doc.createElement('figure'), c = IT.drawIcon(base, base.width, base.height, sz, s), cap = doc.createElement('figcaption');
          c.className = 'checker'; cap.textContent = sz + ' px';
          f.appendChild(c); f.appendChild(cap); prev.appendChild(f);
        });
        code.textContent = favSnippet(s);
      }
      host.addEventListener('click', function (e) {
        if (e.target.closest('[data-copy-code]')) FP.toolkit.copyText(code.textContent, 'HTML code copied.');
      });
      ui.onSettings(function () { clearTimeout(timer); timer = setTimeout(draw, 40); });
      ui.onFiles(async function (files) {
        if (!files[0]) { base = null; host.hidden = true; return; }
        try {
          var ld = await IT.loadForIcon(files[0]);
          IT.checkPixels(ld.w, ld.h);
          var k = Math.min(1, 512 / Math.max(ld.w, ld.h));
          base = IT.scale(ld.img, ld.w, ld.h, Math.max(1, Math.round(ld.w * k)), Math.max(1, Math.round(ld.h * k)));
          URL.revokeObjectURL(ld.url);
          host.hidden = false;
          draw();
        } catch (err) { FP.ui.toast(err.message, 'error'); }
      });
    },
    run: async function (file, s) {
      var ld = await IT.loadForIcon(file);
      try {
        IT.checkPixels(ld.w, ld.h);
        var pngs = {}, i;
        for (i = 0; i < FAV_SIZES.length; i++) {
          pngs[FAV_SIZES[i]] = await IT.encode(IT.drawIcon(ld.img, ld.w, ld.h, FAV_SIZES[i], s), 'image/png');
          await K.tick();
        }
        var ico = await IT.buildIco([16, 32, 48].map(function (sz) { return { size: sz, blob: pngs[sz] }; }));
        var files = [
          { name: 'favicon.ico', blob: ico },
          { name: 'favicon-16x16.png', blob: pngs[16] },
          { name: 'favicon-32x32.png', blob: pngs[32] },
          { name: 'favicon-48x48.png', blob: pngs[48] },
          { name: 'apple-touch-icon.png', blob: pngs[180] },
          { name: 'android-chrome-192x192.png', blob: pngs[192] },
          { name: 'android-chrome-512x512.png', blob: pngs[512] }
        ];
        if (s.extras) {
          var man = {};
          if (s.appName && String(s.appName).trim()) { man.name = String(s.appName).trim(); man.short_name = man.name.slice(0, 12); }
          man.icons = [
            { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' }
          ];
          files.push({ name: 'site.webmanifest', blob: new Blob([JSON.stringify(man, null, 2)], { type: 'application/manifest+json' }) });
          files.push({ name: 'favicon-snippet.html', blob: new Blob([favSnippet(s) + '\n'], { type: 'text/html' }) });
        }
        var zip = await K.zip(files);
        return { blob: zip, name: 'favicon-package.zip', compare: false,
          stats: [files.length + ' files in the ZIP', 'ICO holds 16, 32 and 48 px', 'PNG sizes: 16, 32, 48, 180, 192, 512', FP.formatBytes(zip.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

    /* ===== Batch 6: HEIC photos (heic-to library, loaded only when a HEIC file is used) ===== */
  FP.KINDS['image-heic'] = { label: 'HEIC', fmt: 'HEIC, HEIF', exts: ['heic', 'heif'] };
  IT.HEIC_SRC = 'javascript/vendor/heic-to-1.6.7.js';

  IT.loadHeicLib = function () {
    if (global.HeicTo) return Promise.resolve(global.HeicTo);
    return K.loadScript(FP.url(IT.HEIC_SRC), 'HEIC converter').then(function () {
      if (!global.HeicTo) throw new Error('The HEIC converter did not start. Please reload the page and try again.');
      return global.HeicTo;
    });
  };

  function heicProblem(e) {
    var t = String((e && (e.message || e.error)) || (typeof e === 'string' ? e : '') || '').replace(/^ERR_LIBHEIF:?\s*/i, '');
    if (/memory|allocation|out of/i.test(t)) {
      return 'Your device ran out of memory while opening this photo. Close other tabs, or try a smaller photo.';
    }
    return 'This HEIC photo could not be opened' + (t ? ' (' + t.slice(0, 120) + ')' : '') +
      '. It may use a HEIC feature that browsers cannot decode, or the file may be damaged. On an iPhone you can switch to JPG at Settings → Camera → Formats → Most Compatible.';
  }

  // Opens a HEIC photo and returns an ImageBitmap (the upright picture).
  IT.decodeHeic = async function (file) {
    var type = await FP.sniff(file);
    if (type !== 'heic') throw new Error('This file does not look like a HEIC photo.');
    var H = await IT.loadHeicLib();
    try { return await H({ blob: file, type: 'bitmap' }); }
    catch (e) { throw new Error(heicProblem(e)); }
  };

  function heicRun(fixedMime) {
    return async function (file, s) {
      var bmp = await IT.decodeHeic(file);
      try {
        var w = bmp.width, h = bmp.height;
        IT.checkPixels(w, h);
        var mime = fixedMime || IT.MIME[s.target];
        var max = Number(s.maxSide) || 0, k = max && Math.max(w, h) > max ? max / Math.max(w, h) : 1;
        var tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k));
        var canvas = IT.scale(bmp, w, h, tw, th, mime === 'image/jpeg' ? '#ffffff' : null);
        var blob = await IT.encode(canvas, mime, (s.quality || 92) / 100);
        return { blob: blob, name: IT.outName(file, mime), compare: false, beforeBytes: file.size, afterBytes: blob.size,
          stats: ['HEIC → ' + IT.LABEL[mime], tw + ' × ' + th + ' px' + (k < 1 ? ' (from ' + w + ' × ' + h + ')' : ''), FP.formatBytes(file.size) + ' → ' + FP.formatBytes(blob.size), 'Location and camera details not copied'] };
      } finally { if (bmp && bmp.close) bmp.close(); }
    };
  }

  var HEIC_SIZE = { id: 'maxSide', type: 'select', label: 'Limit the longest side', value: '0', options: [['0', 'Keep original size'], ['4096', '4096 px'], ['2560', '2560 px'], ['1920', '1920 px'], ['1280', '1280 px']] };
  var HEIC_NOTE = 'The first time you use this tool, a 3 MB converter is loaded from this website (it is kept in your browser afterwards). Large photos can take several seconds each. Only the still picture of a Live Photo is converted. Location and camera details are not copied into the new file.';

  IT.register('heic-to-jpg', {
    kinds: ['image-heic'], multiple: true, maxFiles: 30, actionLabel: 'Convert to JPG', zipName: 'jpg-photos.zip',
    emptyText: 'Add your HEIC photos above, then press “Convert to JPG”.',
    settings: [
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 92, unit: '%', hint: 'Higher quality means a larger file. Around 90% looks very close to the original.' },
      HEIC_SIZE
    ],
    note: HEIC_NOTE,
    run: heicRun('image/jpeg')
  });

  IT.register('heic-converter', {
    kinds: ['image-heic'], multiple: true, maxFiles: 30, actionLabel: 'Convert Photos', zipName: 'converted-photos.zip',
    emptyText: 'Add your HEIC photos above, choose the format, then press “Convert Photos”.',
    settings: [
      { id: 'target', type: 'select', label: 'Convert to', value: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], hint: 'JPG opens everywhere. PNG is lossless but very large for photos. WebP is small but not supported everywhere.' },
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 92, unit: '%', show: function (s) { return s.target !== 'png'; } },
      HEIC_SIZE
    ],
    note: HEIC_NOTE,
    run: heicRun(null)
  });

    /* ===== Batch 7: SVG Converter and TIFF Converter ===== */
  FP.KINDS['image-tiff'] = { label: 'TIFF', fmt: 'TIFF', exts: ['tif', 'tiff'] };

  /* ---------- SVG Converter (PNG, JPG or WebP) ---------- */
  IT.register('svg-converter', {
    kinds: ['image-svg'], multiple: true, actionLabel: 'Convert SVG Files', zipName: 'converted-svg.zip',
    settings: [
      { id: 'target', type: 'select', label: 'Convert to', value: 'png', options: [['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP']], hint: 'PNG and WebP can keep a transparent background. JPG cannot.' },
      { id: 'scale', type: 'select', label: 'Output size', value: '2', options: [['1', '1× (original size)'], ['2', '2×'], ['3', '3×'], ['4', '4×'], ['custom', 'Custom width']], hint: 'The picture is made of pixels, so choose a larger size if you need it sharp when printed or zoomed.' },
      { id: 'width', type: 'number', label: 'Width (px)', min: 1, max: 8000, value: 1024, show: function (s) { return s.scale === 'custom'; } },
      { id: 'transparent', type: 'checkbox', label: 'Transparent background', value: true, show: function (s) { return s.target !== 'jpg'; } },
      { id: 'bg', type: 'color', label: 'Background color', value: '#ffffff', show: function (s) { return s.target === 'jpg' || !s.transparent; } },
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 92, unit: '%', show: function (s) { return s.target !== 'png'; } }
    ],
    note: 'SVG files that depend on fonts or pictures stored elsewhere may look slightly different, because browsers do not load outside files into an image. Scripts inside an SVG never run.',
    run: async function (file, s) {
      var mime = IT.MIME[s.target];
      var step = await REG['svg-to-png'].run(file, Object.assign({}, s, { transparent: s.target === 'jpg' ? false : s.transparent }));
      if (mime === 'image/png') return step;
      var ld = await IT.load(step.blob);
      try {
        var canvas = IT.scale(ld.img, ld.w, ld.h, ld.w, ld.h, mime === 'image/jpeg' ? (s.bg || '#ffffff') : null);
        var blob = await IT.encode(canvas, mime, (s.quality || 92) / 100);
        return { blob: blob, name: IT.outName(file, mime), compare: false,
          stats: ['SVG → ' + IT.LABEL[mime], ld.w + ' × ' + ld.h + ' px', FP.formatBytes(blob.size)] };
      } finally { URL.revokeObjectURL(ld.url); }
    }
  });

  /* ---------- TIFF Converter (utif2 + pako, loaded only when needed) ---------- */
  IT.TIFF_LIBS = ['javascript/vendor/pako_inflate-1.0.11.min.js', 'javascript/vendor/UTIF-4.1.0.js'];
  var TIFF_MAX_PIXELS = 40e6, TIFF_MAX_PAGES = 50;

  IT.loadTiffLib = async function () {
    if (global.UTIF) return global.UTIF;
    await K.loadScript(FP.url(IT.TIFF_LIBS[0]), 'TIFF converter');     // pako first: UTIF reads it when it loads
    await K.loadScript(FP.url(IT.TIFF_LIBS[1]), 'TIFF converter');
    if (!global.UTIF) throw new Error('The TIFF converter did not start. Please reload the page and try again.');
    return global.UTIF;
  };

  function tiffProblem(e) {
    var t = String((e && e.message) || e || '');
    if (e instanceof RangeError || /memory|allocation/i.test(t)) return 'Your device ran out of memory while opening this TIFF. Try a smaller file.';
    return 'This TIFF file could not be read' + (t ? ' (' + t.slice(0, 100) + ')' : '') + '. It may be damaged, or it may use a rare TIFF type such as BigTIFF.';
  }

  // Matrix [a, b, c, d, e, f] that turns a stored w x h picture upright (TIFF orientation tag 1 to 8).
  function tiffMatrix(o, w, h) {
    switch (o) {
      case 2: return [-1, 0, 0, 1, w, 0];
      case 3: return [-1, 0, 0, -1, w, h];
      case 4: return [1, 0, 0, -1, 0, h];
      case 5: return [0, 1, 1, 0, 0, 0];
      case 6: return [0, 1, -1, 0, h, 0];
      case 7: return [0, -1, -1, 0, h, w];
      case 8: return [0, -1, 1, 0, 0, w];
      default: return [1, 0, 0, 1, 0, 0];
    }
  }

  function tiffPageCanvas(UT, ab, ifd, pageNo) {
    var w0 = ifd.t256 ? ifd.t256[0] : 0, h0 = ifd.t257 ? ifd.t257[0] : 0;
    if (!w0 || !h0) throw new Error('Page ' + pageNo + ' has no picture size.');
    if (w0 * h0 > TIFF_MAX_PIXELS) throw new Error('Page ' + pageNo + ' is very large (' + Math.round(w0 * h0 / 1e6) + ' megapixels), which is too much for a browser.');
    UT.decodeImage(ab, ifd);
    var w = ifd.width, h = ifd.height, rgba = UT.toRGBA8(ifd);
    var raw = doc.createElement('canvas');
    raw.width = w; raw.height = h;
    raw.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, w * h * 4), w, h), 0, 0);
    var o = ifd.t274 ? ifd.t274[0] : 1;
    if (o > 1 && o <= 8) {
      var swap = o >= 5, out = doc.createElement('canvas'), m = tiffMatrix(o, w, h), c;
      out.width = swap ? h : w; out.height = swap ? w : h;
      c = out.getContext('2d');
      c.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      c.drawImage(raw, 0, 0);
      return out;
    }
    return raw;
  }

  IT.register('tiff-converter', {
    kinds: ['image-tiff'], multiple: true, maxFiles: 20, actionLabel: 'Convert TIFF Files', zipName: 'converted-tiff.zip',
    emptyText: 'Add your TIFF files above, then press “Convert TIFF Files”.',
    settings: [
      { id: 'target', type: 'select', label: 'Convert to', value: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], hint: 'JPG makes the smallest files for photos and scans. PNG keeps every pixel.' },
      { id: 'quality', type: 'range', label: 'Quality', min: 50, max: 100, step: 1, value: 92, unit: '%', show: function (s) { return s.target !== 'png'; } },
      { id: 'bg', type: 'color', label: 'Background for transparent areas', value: '#ffffff', show: function (s) { return s.target === 'jpg'; } },
      { id: 'pages', type: 'select', label: 'Pages', value: 'first', options: [['first', 'First page only'], ['all', 'All pages (one picture each, up to 50)']], hint: 'Some TIFF files, such as scanned documents, hold many pages.' },
      { id: 'maxSide', type: 'select', label: 'Limit the longest side', value: '0', options: [['0', 'Keep original size'], ['4096', '4096 px'], ['2560', '2560 px'], ['1920', '1920 px'], ['1280', '1280 px']] }
    ],
    note: 'The first time you use this tool, a small converter (about 120 KB) is loaded from this website. Large scans can take several seconds. TIFF files with a very rare compression type, or BigTIFF files, may not open.',
    runAll: async function (files, s, tick) {
      var UT = await IT.loadTiffLib(), mime = IT.MIME[s.target], results = [], failed = [], i, p;
      for (i = 0; i < files.length; i++) {
        await tick(i, files[i].name);
        try {
          var ab = await files[i].arrayBuffer(), ifds;
          try { ifds = UT.decode(ab); } catch (e) { throw new Error(tiffProblem(e)); }
          ifds = ifds.filter(function (f) { return f.t256 && f.t257; });
          if (!ifds.length) throw new Error('No picture was found in this TIFF file.');
          var list = s.pages === 'all' ? ifds.slice(0, TIFF_MAX_PAGES) : ifds.slice(0, 1);
          var base = FP.safeName(String(files[i].name).replace(/\.[^.]+$/, ''), 'tiff');
          for (p = 0; p < list.length; p++) {
            if (p > 0) await tick(i, files[i].name + ' (page ' + (p + 1) + ' of ' + list.length + ')');
            var canvas;
            try { canvas = tiffPageCanvas(UT, ab, list[p], p + 1); }
            catch (e2) { throw (e2 && /^Page \d/.test(e2.message || '')) ? e2 : new Error(tiffProblem(e2)); }
            var w = canvas.width, h = canvas.height, max = Number(s.maxSide) || 0, k = max && Math.max(w, h) > max ? max / Math.max(w, h) : 1;
            var tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k));
            var out = (mime !== 'image/jpeg' && k === 1) ? canvas : IT.scale(canvas, w, h, tw, th, mime === 'image/jpeg' ? (s.bg || '#ffffff') : null);
            var blob = await IT.encode(out, mime, (s.quality || 92) / 100);
            results.push({ blob: blob, name: base + (list.length > 1 ? '-page-' + (p + 1) : '') + '.' + IT.EXT[mime], compare: false,
              stats: ['TIFF → ' + IT.LABEL[mime], tw + ' × ' + th + ' px' + (k < 1 ? ' (from ' + w + ' × ' + h + ')' : ''), FP.formatBytes(blob.size)].concat(list.length > 1 ? ['Page ' + (p + 1) + ' of ' + list.length] : []) });
            await K.tick();
          }
        } catch (err) {
          failed.push({ file: files[i], error: err });
        }
      }
      return { results: results, failed: failed };
    }
  });

  /* === MORE IMAGE TOOLS ARE ADDED ABOVE THIS LINE === */

  function boot() {
    var slug = doc.body.getAttribute('data-tool'), root = doc.querySelector('[data-fp-tool-ui]');
    if (!slug || !root || !REG[slug]) return;
    if (REG[slug].custom) REG[slug].custom(root); else FP.toolkit.mount(root, Object.assign({ slug: slug }, REG[slug]));
  }
  doc.addEventListener('fp:ready', boot);
})(window, document);