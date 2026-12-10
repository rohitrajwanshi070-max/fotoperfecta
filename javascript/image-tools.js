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

  /* === MORE IMAGE TOOLS ARE ADDED ABOVE THIS LINE === */

  function boot() {
    var slug = doc.body.getAttribute('data-tool'), root = doc.querySelector('[data-fp-tool-ui]');
    if (!slug || !root || !REG[slug]) return;
    FP.toolkit.mount(root, Object.assign({ slug: slug }, REG[slug]));
  }
  doc.addEventListener('fp:ready', boot);
})(window, document);