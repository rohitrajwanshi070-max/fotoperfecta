/* ============================================================
   FotoPerfecta – javascript/toolkit.js
   Shared building blocks for every tool page:
   - the standard tool layout (upload, settings, progress,
     results, before/after preview, downloads, info tables)
   - a "stage" area for tools that need their own interactive view
     (crop box, live editor preview)
   - phone-friendly behaviour: collapsible settings and a sticky
     action bar at the bottom of the screen
   - a small ZIP writer and CRC32 with no outside libraries
   A tool only describes its settings and a run() function.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  var K = (FP.toolkit = {});

  K.tick = function () { return new Promise(function (r) { setTimeout(r, 16); }); };
  
  // Loads one extra script file (a library) the first time it is needed.
  var loadedScripts = {};
  K.loadScript = function (src, label) {
    if (loadedScripts[src]) return loadedScripts[src];
    loadedScripts[src] = new Promise(function (resolve, reject) {
      var s = doc.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () {
        delete loadedScripts[src];
        s.remove();
        reject(new Error('The ' + (label || 'required') + ' component could not be loaded. Check your connection. If you run this site yourself, make sure the file ' + src.replace(/^.*\/javascript\//, 'javascript/') + ' exists.'));
      };
      doc.head.appendChild(s);
    });
    return loadedScripts[src];
  };
  // Makes "photo.jpg" unique inside a set: "photo (2).jpg"
  K.uniqueName = function (name, used) {
    var key = name.toLowerCase();
    if (!used[key]) { used[key] = 1; return name; }
    var ext = FP.ext(name), base = ext ? name.slice(0, -(ext.length + 1)) : name, n = 2, cand;
    do { cand = base + ' (' + n + ')' + (ext ? '.' + ext : ''); n++; } while (used[cand.toLowerCase()]);
    used[cand.toLowerCase()] = 1;
    return cand;
  };

  /* ---------- CRC32 (also used by the ZIP writer and PNG padding) ---------- */
  var CRC = (function () {
    var t = new Uint32Array(256), n, k, c;
    for (n = 0; n < 256; n++) {
      c = n;
      for (k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  // crc32(bytes) or crc32(moreBytes, previousCrc) to continue a running checksum
  function crc32(u8, prev) {
    var c = prev === undefined ? 0xFFFFFFFF : (prev ^ 0xFFFFFFFF) >>> 0;
    for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  K.crc32 = crc32;

  /* ---------- ZIP writer (files are stored, not compressed) ---------- */
  // entries: [{ name, blob }]  ->  Promise<Blob>
  K.zip = async function (entries) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, used = {};
    var d = new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var date = ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (var i = 0; i < entries.length; i++) {
      var name = K.uniqueName(FP.safeName(entries[i].name, 'file'), used);
      var nameBytes = enc.encode(name);
      var data = new Uint8Array(await entries[i].blob.arrayBuffer());
      var crc = crc32(data), size = data.length;

      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, size, true); lh.setUint32(22, size, true);
      lh.setUint16(26, nameBytes.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, nameBytes, data);

      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, size, true); ch.setUint32(24, size, true); ch.setUint16(28, nameBytes.length, true);
      ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true);
      ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
      central.push(ch.buffer, nameBytes);

      offset += 30 + nameBytes.length + size;
    }
    var cdSize = 0;
    central.forEach(function (p) { cdSize += p.byteLength; });
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(4, 0, true); end.setUint16(6, 0, true);
    end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true); end.setUint16(20, 0, true);
    return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
  };

  K.copyText = copyText;
  function copyText(text, msg) {
    if (!text) return;
    function done() { FP.ui.toast(msg || 'Details copied.', 'success', 2500); }
    function legacy() {
      var ta = doc.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.className = 'sr-only';
      doc.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) done(); else FP.ui.toast('Could not copy. Please select the text and copy it yourself.', 'error');
    }
    if (global.navigator.clipboard && global.isSecureContext) global.navigator.clipboard.writeText(text).then(done, legacy);
    else legacy();
  }

  /* ---------- Settings fields ---------- */
  function fieldHTML(f, uid) {
    if (f.type === 'heading') return '<h3 class="settings-group" data-field="' + f.id + '">' + FP.esc(f.label) + '</h3>';
    var id = uid + '-' + f.id, h = '<div class="field" data-field="' + f.id + '">';
    if (f.type === 'checkbox') {
      h += '<label class="check" for="' + id + '"><input type="checkbox" id="' + id + '"' + (f.value ? ' checked' : '') + '><span>' + FP.esc(f.label) + '</span></label>';
    } else {
      h += '<div class="setting-row"><label for="' + id + '">' + FP.esc(f.label) + '</label>' +
        (f.type === 'range' ? '<span class="setting-value" data-out>' + f.value + FP.esc(f.unit || '') + '</span>' : '') + '</div>';
      if (f.type === 'range') {
        h += '<input type="range" id="' + id + '" min="' + f.min + '" max="' + f.max + '" step="' + (f.step || 1) + '" value="' + f.value + '">';
      } else if (f.type === 'number') {
        h += '<input class="input" type="number" id="' + id + '" inputmode="numeric" min="' + (f.min == null ? '' : f.min) + '" max="' + (f.max == null ? '' : f.max) + '" step="1" value="' + (f.value == null ? '' : f.value) + '" placeholder="' + FP.esc(f.placeholder || '') + '">';
      } else if (f.type === 'text') {
        h += '<input class="input" type="text" id="' + id + '" maxlength="' + (f.maxlength || 120) + '" value="' + FP.esc(f.value || '') + '" placeholder="' + FP.esc(f.placeholder || '') + '" autocomplete="off">';
      } else if (f.type === 'select') {
        h += '<select class="select" id="' + id + '">' + f.options.map(function (o) {
          return '<option value="' + FP.esc(o[0]) + '"' + (String(o[0]) === String(f.value) ? ' selected' : '') + '>' + FP.esc(o[1]) + '</option>';
        }).join('') + '</select>';
      } else if (f.type === 'color') {
        h += '<input class="color-input" type="color" id="' + id + '" value="' + FP.esc(f.value || '#ffffff') + '">';
      }
    }
    if (f.hint) h += '<p class="hint">' + FP.esc(f.hint) + '</p>';
    return h + '</div>';
  }

  /* ---------- Standard tool layout ----------
     cfg: kinds, multiple, maxFiles, actionLabel, doneWord, zipName, settings[],
          run(file, settings) -> { blob, name, stats[], ... }  or  { name, info:{rows,text} },
          onReady(ui), note, emptyText, emptyIcon, privacyNote
     ui (given to onReady): field(id), setValue(id, v), values(), note(text), onFiles(fn),
          onSettings(fn), files(), stage (a hidden <div> the tool can fill)                */
  K.mount = function (root, cfg) {
    var uid = 'tk' + Math.random().toString(36).slice(2, 7);
    var fields = cfg.settings || [];
    var state = { results: [], used: {}, urls: [], busy: false, listeners: [], setListeners: [] };

    root.innerHTML =
      '<div class="tool-main">' +
        '<div data-upload></div>' +
        '<div class="workspace">' +
          '<div class="work-main">' +
            '<div class="stage" data-stage hidden></div>' +
            '<div class="empty" data-empty>' + FP.icon(cfg.emptyIcon || 'image', 32) + '<p>' + FP.esc(cfg.emptyText || 'Add your files above, check the settings, then press the button.') + '</p></div>' +
            '<div class="preview-box" data-preview hidden></div>' +
            '<div class="progress-wrap" data-progress hidden>' +
              '<div class="progress-label"><span data-p-label>Working…</span><span data-p-pct>0%</span></div>' +
              '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>' +
            '</div>' +
            '<div class="summary" data-summary hidden></div>' +
            '<div class="results" data-results aria-live="polite"></div>' +
          '</div>' +
          '<details class="settings" data-settings open>' +
            '<summary><h2>Settings</h2><span class="settings-state" data-settings-state aria-hidden="true"></span></summary>' +
            '<div class="settings-body">' +
              '<p class="hint" data-note hidden></p>' +
              '<form data-form novalidate>' +
                (fields.length ? fields.map(function (f) { return fieldHTML(f, uid); }).join('') : '<p class="hint">This tool needs no settings. Add your files and press the button.</p>') +
              '</form>' +
              (fields.length > 3 ? '<button type="button" class="btn btn-outline btn-sm" data-act="reset-settings">Reset settings</button>' : '') +
              (cfg.note ? '<p class="hint">' + FP.esc(cfg.note) + '</p>' : '') +
              '<p class="hint">' + FP.esc(cfg.privacyNote || 'Your files are processed in your browser. They are not uploaded.') + '</p>' +
            '</div>' +
          '</details>' +
          '<div class="action-dock is-idle" data-dock>' +
            '<button type="button" class="btn btn-primary btn-lg" data-act="process" disabled>' + FP.esc(cfg.actionLabel || 'Start') + '</button>' +
            '<button type="button" class="btn btn-outline" data-act="download-all" hidden></button>' +
            '<button type="button" class="btn btn-outline" data-act="clear-results" hidden>Clear results</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    var $ = function (s) { return root.querySelector(s); };
    var form = $('[data-form]'), note = $('[data-note]'), empty = $('[data-empty]'), preview = $('[data-preview]');
    var progress = $('[data-progress]'), pBar = progress.querySelector('.progress > span'), pBox = progress.querySelector('.progress');
    var summary = $('[data-summary]'), list = $('[data-results]');
    var settings = $('[data-settings]'), stateEl = $('[data-settings-state]'), dock = $('[data-dock]');
    var processBtn = $('[data-act="process"]'), dlBtn = $('[data-act="download-all"]'), clrBtn = $('[data-act="clear-results"]');

    /* phones: settings start closed, the page scrolls to what matters */
    var mqPhone = global.matchMedia ? global.matchMedia('(max-width: 720px)') : { matches: false };
    var mqCompact = global.matchMedia ? global.matchMedia('(max-width: 980px)') : { matches: false };
    function syncSettings() { settings.open = !mqPhone.matches; }
    syncSettings();
    settings.addEventListener('toggle', function () { if (!mqPhone.matches && !settings.open) settings.open = true; });
    if (mqPhone.addEventListener) mqPhone.addEventListener('change', syncSettings);
    function reveal(el, block) {
      if (mqCompact.matches && el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: block || 'start' });
    }
    function updateDock(count) { dock.classList.toggle('is-idle', !count && !list.children.length); }

    /* settings */
    function readValues() {
      var s = {};
      fields.forEach(function (f) {
        if (f.type === 'heading') return;
        var el = form.querySelector('#' + uid + '-' + f.id);
        if (f.type === 'checkbox') s[f.id] = el.checked;
        else if (f.type === 'range' || f.type === 'number') {
          var v = el.value === '' ? null : Number(el.value);
          s[f.id] = (v === null || isNaN(v)) ? null : v;
        } else s[f.id] = el.value;
      });
      return s;
    }
    function refresh() {
      var s = readValues(), parts = [];
      fields.forEach(function (f) {
        var wrap = form.querySelector('[data-field="' + f.id + '"]'), el = form.querySelector('#' + uid + '-' + f.id);
        if (f.show) wrap.hidden = !f.show(s);
        if (f.type === 'range') wrap.querySelector('[data-out]').textContent = s[f.id] + (f.unit || '');
        if (wrap.hidden || !el) return;
        if (f.type === 'select') parts.push(el.options[el.selectedIndex].text.replace(/\s*\(.*\)$/, ''));
        else if (f.type === 'range') parts.push(f.label + ' ' + el.value + (f.unit || ''));
        else if (f.type === 'number' && el.value !== '') parts.push(f.label.replace(/\s*\(.*\)/, '') + ' ' + el.value);
      });
      stateEl.textContent = parts.join(' · ');
      return s;
    }
    function notifySettings() {
      var v = readValues();
      state.setListeners.forEach(function (fn) { fn(v); });
    }
    function resetSettings() {
      fields.forEach(function (f) {
        if (f.type === 'heading') return;
        var el = form.querySelector('#' + uid + '-' + f.id);
        if (!el) return;
        if (f.type === 'checkbox') el.checked = !!f.value; else el.value = f.value == null ? '' : f.value;
      });
      refresh();
      notifySettings();
    }
    form.addEventListener('input', function () { refresh(); notifySettings(); });
    form.addEventListener('change', function () { refresh(); notifySettings(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    refresh();

    /* upload */
    var up = FP.upload.mount($('[data-upload]'), {
      kinds: cfg.kinds || ['image'],
      multiple: cfg.multiple !== false,
      maxFiles: cfg.maxFiles,
      reorder: cfg.reorder,
      acceptHandoff: true,
      onChange: function (files) {
        processBtn.disabled = !files.length || state.busy;
        updateDock(files.length);
        state.listeners.forEach(function (fn) { fn(files); });
      }
    });

        /* paste pictures with Ctrl+V (used by Screenshot to PDF) */
    if (cfg.paste) {
      var pasted = 0;
      doc.addEventListener('paste', function (e) {
        var t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        var picked = [];
        Array.prototype.forEach.call((e.clipboardData && e.clipboardData.items) || [], function (it) {
          if (it.kind !== 'file' || !/^image\//.test(it.type)) return;
          var f = it.getAsFile();
          if (!f) return;
          pasted++;
          var ext = (it.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\+.*$/, '');
          picked.push(new File([f], 'screenshot-' + pasted + '.' + ext, { type: f.type, lastModified: Date.now() }));
        });
        if (!picked.length) return;
        e.preventDefault();
        up.add(picked);
        FP.ui.toast(picked.length === 1 ? 'Picture pasted.' : picked.length + ' pictures pasted.', 'success', 2500);
      });
    }

    /* progress */
    function setProgress(pct, label) {
      progress.hidden = false;
      pBar.style.width = pct + '%';
      pBox.setAttribute('aria-valuenow', String(Math.round(pct)));
      progress.querySelector('[data-p-label]').textContent = label;
      progress.querySelector('[data-p-pct]').textContent = Math.round(pct) + '%';
    }

    /* results */
    function clearResults() {
      state.urls.forEach(function (u) { URL.revokeObjectURL(u); });
      state.urls = []; state.results = []; state.used = {};
      list.innerHTML = ''; preview.hidden = true; preview.innerHTML = '';
      summary.hidden = true; dlBtn.hidden = true; clrBtn.hidden = true;
      empty.hidden = false;
      updateDock(up ? up.getFiles().length : 0);
    }

    function chip(st) {
      if (!st) return '';
      var o = typeof st === 'string' ? { text: st } : st;
      return '<span class="stat' + (o.good ? ' stat-good' : '') + '">' + FP.esc(o.text) + '</span>';
    }

    function addResult(r, file) {
      if (r.info) { addInfo(r, file); return; }
      var name = K.uniqueName(r.name, state.used);
      var isImg = /^image\//.test(r.blob.type);
      var item = { blob: r.blob, name: name, file: file, afterUrl: null, beforeUrl: null, compare: isImg && r.compare !== false, beforeBytes: r.beforeBytes, afterBytes: r.afterBytes };
      if (isImg) { item.afterUrl = URL.createObjectURL(r.blob); state.urls.push(item.afterUrl); }
      state.results.push(item);
      var idx = state.results.length - 1;
      var card = doc.createElement('div');
      card.className = 'result-card';
      card.setAttribute('data-idx', String(idx));
      card.innerHTML =
        (isImg ? '<img class="result-thumb checker" alt="" src="' + item.afterUrl + '">' : '<span class="result-thumb result-icon">' + FP.icon('fileText', 28) + '</span>') +
        '<div><div class="result-name" title="' + FP.esc(name) + '">' + FP.esc(name) + '</div><div class="stats">' + (r.stats || []).map(chip).join('') + '</div></div>' +
        '<div class="result-actions">' +
          (item.compare ? '<button type="button" class="btn btn-outline btn-sm" data-act="compare">Compare</button>' : (isImg ? '<button type="button" class="btn btn-outline btn-sm" data-act="preview">Preview</button>' : '')) +
          '<button type="button" class="btn btn-primary btn-sm" data-act="download">' + FP.icon('download', 16) + 'Download</button>' +
        '</div>';
      list.appendChild(card);
    }

    // A table of facts about a file (used by the checker tools). Nothing to download.
    function addInfo(r, file) {
      var url = URL.createObjectURL(file);
      state.urls.push(url);
      var title = r.name || file.name;
      var rows = r.info.rows.map(function (p) {
        if (p.length === 1) return '<tr class="info-sect"><th colspan="2" scope="colgroup">' + FP.esc(p[0]) + '</th></tr>';
        return '<tr><th scope="row">' + FP.esc(p[0]) + '</th><td>' + FP.esc(p[1]) + '</td></tr>';
      }).join('');
      var card = doc.createElement('div');
      card.className = 'result-card info-card';
      card._text = r.info.text;
      card.innerHTML =
        '<img class="result-thumb checker" alt="" src="' + url + '">' +
        '<div><div class="result-name" title="' + FP.esc(title) + '">' + FP.esc(title) + '</div>' +
        '<div class="table-wrap"><table class="info-table"><tbody>' + rows + '</tbody></table></div></div>' +
        '<div class="result-actions"><button type="button" class="btn btn-outline btn-sm" data-act="copy-info">Copy details</button></div>';
      list.appendChild(card);
    }

    function addError(file, err) {
      var box = doc.createElement('div');
      box.className = 'alert alert-error';
      box.setAttribute('role', 'alert');
      box.innerHTML = FP.icon('alert', 20) + '<p><strong></strong> could not be processed: <span></span></p>';
      box.querySelector('strong').textContent = file.name;
      box.querySelector('span').textContent = (err && err.message) ? err.message : 'Something went wrong.';
      list.appendChild(box);
    }

    function renderSummary() {
      var rows = state.results.filter(function (r) { return r.beforeBytes != null && r.afterBytes != null; });
      if (!rows.length) { summary.hidden = true; return; }
      var b = 0, a = 0;
      rows.forEach(function (r) { b += r.beforeBytes; a += r.afterBytes; });
      var pct = b ? Math.round((1 - a / b) * 100) : 0;
      summary.hidden = false;
      summary.textContent = 'Total: ' + FP.formatBytes(b) + ' → ' + FP.formatBytes(a) + (pct >= 0 ? ' (' + pct + '% smaller)' : ' (' + (-pct) + '% larger)');
    }

    function markActive(idx) {
      Array.prototype.forEach.call(list.querySelectorAll('.result-card'), function (c) {
        c.classList.toggle('is-active', +c.getAttribute('data-idx') === idx);
      });
    }

    function showCompare(idx) {
      var it = state.results[idx];
      if (!it || !it.afterUrl) return;
      if (!it.beforeUrl) { it.beforeUrl = URL.createObjectURL(it.file); state.urls.push(it.beforeUrl); }
      preview.hidden = false;
      preview.innerHTML =
        '<div class="compare checker" data-compare>' +
          '<img src="' + it.beforeUrl + '" alt="Original image">' +
          '<div class="compare-after"><img src="' + it.afterUrl + '" alt="Processed image"></div>' +
          '<span class="compare-label before">Before</span><span class="compare-label after">After</span>' +
          '<span class="compare-bar"></span>' +
          '<input type="range" min="0" max="100" value="50" aria-label="Drag to compare the original and the result">' +
        '</div><p class="hint center"></p>';
      preview.querySelector('.hint').textContent = 'Drag the slider to compare. Showing: ' + it.name;
      var cmp = preview.querySelector('[data-compare]'), rng = cmp.querySelector('input');
      rng.addEventListener('input', function () { cmp.style.setProperty('--pos', rng.value + '%'); });
      markActive(idx);
    }

    // A single large preview, for results where a before/after slider would not line up.
    function showImage(idx) {
      var it = state.results[idx];
      if (!it || !it.afterUrl) return;
      preview.hidden = false;
      preview.innerHTML = '<img class="checker" alt="Preview of the result" src="' + it.afterUrl + '"><p class="hint center"></p>';
      preview.querySelector('.hint').textContent = 'Preview: ' + it.name;
      markActive(idx);
    }

    /* processing */
    function setBusy(b) {
      state.busy = b;
      processBtn.classList.toggle('is-loading', b);
      processBtn.disabled = b || !up.getFiles().length;
      root.setAttribute('aria-busy', b ? 'true' : 'false');
    }

    async function processAll() {
      var files = up.getFiles();
      if (!files.length || state.busy) return;
      var s = readValues(), ok = 0, bad = 0, k;
      clearResults();
      empty.hidden = true;
      setBusy(true);
      setProgress(0, 'Starting…');
      reveal(progress, 'center');
            if (cfg.runAll) {
        try {
          var batch = await cfg.runAll(files, s, function (i, name) {
            setProgress((i / files.length) * 100, 'Adding ' + (i + 1) + ' of ' + files.length + ': ' + name);
            return K.tick();
          });
          (batch.results || []).forEach(function (r) { addResult(r, files[0]); ok++; });
          (batch.failed || []).forEach(function (f) { addError(f.file, f.error); bad++; });
        } catch (err) {
          addError(files[0], err);
          bad++;
        }
        files = [];
      }
      for (var i = 0; i < files.length; i++) {
        setProgress((i / files.length) * 100, 'Processing ' + (i + 1) + ' of ' + files.length + ': ' + files[i].name);
        await K.tick();
        try {
          var r = await cfg.run(files[i], s, { index: i, total: files.length });
          addResult(r, files[i]);
          ok++;
        } catch (err) {
          addError(files[i], err);
          bad++;
        }
      }
      setProgress(100, 'Done');
      setTimeout(function () { progress.hidden = true; }, 700);
      setBusy(false);
      renderSummary();
      updateDock(files.length);
      if (ok) {
        clrBtn.hidden = false;
        var n = state.results.length;
        dlBtn.hidden = !n;
        if (n) dlBtn.innerHTML = FP.icon('download', 18) + (n === 1 ? 'Download file' : 'Download all (ZIP, ' + n + ' files)');
        var shown = false;
        for (k = 0; k < state.results.length; k++) { if (state.results[k].compare) { showCompare(k); shown = true; break; } }
        if (!shown) { for (k = 0; k < state.results.length; k++) { if (state.results[k].afterUrl) { showImage(k); break; } } }
        FP.ui.toast(ok + (ok === 1 ? ' file ' : ' files ') + (cfg.doneWord || 'processed') + (bad ? ', ' + bad + ' could not be processed.' : '.'), bad ? 'info' : 'success');
      } else {
        clrBtn.hidden = false;
        FP.ui.toast('No files could be processed. See the messages below.', 'error');
      }
      reveal(!preview.hidden ? preview : list, 'start');
    }

    async function downloadAll(btn) {
      if (!state.results.length) return;
      if (state.results.length === 1) { FP.download(state.results[0].blob, state.results[0].name); return; }
      btn.classList.add('is-loading');
      try {
        var zip = await K.zip(state.results.map(function (r) { return { name: r.name, blob: r.blob }; }));
        FP.download(zip, cfg.zipName || 'fotoperfecta-results.zip');
      } catch (err) {
        FP.ui.toast('The ZIP file could not be created: ' + err.message, 'error');
      } finally {
        btn.classList.remove('is-loading');
      }
    }

    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b || !root.contains(b)) return;
      var act = b.getAttribute('data-act'), card = b.closest('.result-card');
      var idx = card && card.hasAttribute('data-idx') ? +card.getAttribute('data-idx') : -1;
      if (act === 'process') processAll();
      else if (act === 'download') { var it = state.results[idx]; if (it) FP.download(it.blob, it.name); }
      else if (act === 'compare') showCompare(idx);
      else if (act === 'preview') showImage(idx);
      else if (act === 'copy-info') copyText(card && card._text);
      else if (act === 'download-all') downloadAll(b);
      else if (act === 'reset-settings') resetSettings();
      else if (act === 'clear-results') {
        if (!list.children.length) { clearResults(); return; }
        FP.ui.confirm('Remove all results from this page? You can process your files again afterwards.', { title: 'Clear results', okText: 'Clear results', danger: true }).then(function (ok) { if (ok) clearResults(); });
      }
    });

    /* helpers handed to a tool's onReady() hook */
    var ui = {
      field: function (id) { return form.querySelector('#' + uid + '-' + id); },
      setValue: function (id, v) {
        var el = ui.field(id);
        if (!el) return;
        if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
        refresh();
      },
      values: readValues,
      note: function (t) { note.hidden = !t; note.textContent = t || ''; },
      onFiles: function (fn) { state.listeners.push(fn); },
      onSettings: function (fn) { state.setListeners.push(fn); },
      files: function () { return up.getFiles(); },
      stage: $('[data-stage]')
    };
    if (cfg.onReady) cfg.onReady(ui);

    return { upload: up, ui: ui };
  };
})(window, document);