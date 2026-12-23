/* ============================================================
   FotoPerfecta – javascript/upload.js
   Shared upload component: drag & drop, "Choose Files" split
   button with all source options, validation (extension + real
   file content + size), safe URL import, tool suggestions, and
   a temporary hand-off of files from the homepage to a tool page.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  var U = (FP.upload = {});

  var BROWSE = {
    'browse-image': { label: 'Browse Images', icon: 'image', kinds: ['image'] },
    'browse-doc': { label: 'Browse Documents', icon: 'fileText', kinds: ['pdf', 'word', 'excel', 'ppt', 'text'] },
    'browse-pdf': { label: 'Browse PDFs', icon: 'fileText', kinds: ['pdf'] },
    'browse-excel': { label: 'Browse Excel Files', icon: 'fileText', kinds: ['excel'] },
    'browse-ppt': { label: 'Browse PowerPoint Files', icon: 'fileText', kinds: ['ppt'] },
    'browse-word': { label: 'Browse Word Files', icon: 'fileText', kinds: ['word'] }
  };
  var CLOUD = {
    gdrive: ['googleDrive', 'Google Drive'],
    dropbox: ['dropbox', 'Dropbox'],
    onedrive: ['onedrive', 'OneDrive'],
    gphotos: ['googlePhotos', 'Google Photos']
  };

  /* ---------- Formats & validation ---------- */
  U.extsFor = function (kinds) {
    if (!kinds || !kinds.length || kinds.indexOf('any') > -1) return null;
    var out = [];
    kinds.forEach(function (k) { if (FP.KINDS[k]) out = out.concat(FP.KINDS[k].exts); });
    return out;
  };
  U.acceptFor = function (kinds) {
    var e = U.extsFor(kinds);
    return e ? e.map(function (x) { return '.' + x; }).join(',') : '';
  };
  U.formatsText = function (kinds) {
    if (!kinds || !kinds.length || kinds.indexOf('any') > -1) {
      return 'Images (' + FP.KINDS.image.fmt + '), PDF, Word, Excel, PowerPoint, TXT, HTML and ZIP';
    }
    return kinds.map(function (k) { return FP.KINDS[k] ? FP.KINDS[k].fmt : ''; }).filter(Boolean).join(', ');
  };

  // Returns null when the file is fine, otherwise a short reason.
  U.validate = async function (file, o) {
    o = o || {};
    var ext = FP.ext(file.name), exts = U.extsFor(o.kinds), max = o.maxBytes || FP.config.maxFileBytes;
    if (!file.size) return 'is empty.';
    if (file.size > max) return 'is larger than ' + FP.formatBytes(max, 0) + ' (it is ' + FP.formatBytes(file.size) + ').';
    if (exts && exts.indexOf(ext) === -1) return 'is not a supported format' + (ext ? ' (.' + ext + ')' : '') + '.';
    if (/(x-msdownload|x-dosexec|x-executable|x-sh|x-bat|javascript|x-httpd-php|x-msi)/i.test(file.type || '')) {
      return 'looks like a program or script, which is not allowed.';
    }
    var expected = FP.SIGNATURES[ext];
    if (expected) {
      var seen = await FP.sniff(file);
      if (expected.indexOf(seen) === -1) return 'does not look like a real .' + ext + ' file (its content does not match its extension).';
    }
    return null;
  };

  /* ---------- Temporary hand-off (homepage -> tool page) ---------- */
  var DB_NAME = 'fp-handoff', STORE = 'files';
  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
      var req = global.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function run(db, mode, fn) {
    return new Promise(function (resolve, reject) {
      var t = db.transaction(STORE, mode), req = fn(t.objectStore(STORE));
      t.oncomplete = function () { resolve(req ? req.result : undefined); };
      t.onerror = function () { reject(t.error); };
      t.onabort = function () { reject(t.error); };
    });
  }
  FP.handoff = {
    // Keeps the chosen files in this browser only, just long enough to open the tool page.
    save: function (files) {
      return openDB().then(function (db) {
        return run(db, 'readwrite', function (st) { st.put({ id: 'current', created: Date.now(), files: files }); })
          .then(function () { db.close(); return true; });
      }).catch(function () { return false; });
    },
    // Returns the files and deletes them right away (also ignores anything older than 10 minutes).
    take: function () {
      return openDB().then(function (db) {
        return run(db, 'readwrite', function (st) { var r = st.get('current'); st.delete('current'); return r; })
          .then(function (rec) {
            db.close();
            if (!rec || !rec.files || Date.now() - rec.created > FP.config.handoffMaxAgeMs) return [];
            return rec.files;
          });
      }).catch(function () { return []; });
    }
  };

  /* ---------- URL import ---------- */
  async function fetchFromUrl(raw, maxBytes) {
    var v = FP.validateImportUrl(raw);
    if (!v.ok) throw new Error(v.error);
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, FP.config.urlImportTimeoutMs);
    try {
      var res;
      try {
        res = await fetch(v.url.href, { method: 'GET', mode: 'cors', credentials: 'omit', redirect: 'follow', referrerPolicy: 'no-referrer', cache: 'no-store', signal: ctrl.signal });
      } catch (e) {
        throw new Error(e && e.name === 'AbortError'
          ? 'The download took too long and was stopped.'
          : 'This link cannot be downloaded from the browser (the website may block downloads from other sites). Download the file yourself and upload it instead.');
      }
      if (!res.ok) throw new Error('The website answered with an error (' + res.status + ').');
      if (res.redirected && !FP.validateImportUrl(res.url).ok) throw new Error('The link redirected to a blocked address.');
      var len = +res.headers.get('content-length') || 0;
      if (len > maxBytes) throw new Error('The file is larger than ' + FP.formatBytes(maxBytes, 0) + '.');

      var blob;
      if (res.body && res.body.getReader) {
        var reader = res.body.getReader(), chunks = [], got = 0;
        for (;;) {
          var part = await reader.read();
          if (part.done) break;
          got += part.value.length;
          if (got > maxBytes) { ctrl.abort(); throw new Error('The file is larger than ' + FP.formatBytes(maxBytes, 0) + '.'); }
          chunks.push(part.value);
        }
        blob = new Blob(chunks);
      } else {
        blob = await res.blob();
        if (blob.size > maxBytes) throw new Error('The file is larger than ' + FP.formatBytes(maxBytes, 0) + '.');
      }

      var name = '';
      try { name = decodeURIComponent(v.url.pathname.split('/').filter(Boolean).pop() || ''); } catch (e2) { name = ''; }
      var ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!FP.ext(name) && FP.MIME_EXT[ct]) name = (name || 'imported-file') + '.' + FP.MIME_EXT[ct];
      return new File([blob], FP.safeName(name, 'imported-file'), { type: ct || blob.type, lastModified: Date.now() });
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------- UI builders ---------- */
  function menuItem(act, icon, label, badge) {
    return '<button type="button" class="menu-item" role="menuitem" data-act="' + act + '"' + (badge ? ' aria-disabled="true"' : '') + '>' +
      FP.icon(icon, 18) + '<span>' + FP.esc(label) + '</span>' + (badge ? '<small>' + FP.esc(badge) + '</small>' : '') + '</button>';
  }

  function buildMenu(kinds) {
    var any = kinds.indexOf('any') > -1;
    var h = '<div class="menu-group" role="presentation">From your device</div>' + menuItem('device', 'upload', 'Upload from Device');
    h += '<div class="menu-group" role="presentation">Cloud storage</div>';
    Object.keys(CLOUD).forEach(function (k) {
      h += menuItem(k, 'cloud', CLOUD[k][1], FP.config.cloud[CLOUD[k][0]] ? '' : 'Not connected');
    });
    h += '<div class="menu-group" role="presentation">From the web</div>' + menuItem('url', 'link', 'Import from URL');
    h += '<div class="menu-group" role="presentation">Browse by type</div>' + menuItem('browse-all', 'folder', 'Browse Files');
    Object.keys(BROWSE).forEach(function (k) {
      var show = any || BROWSE[k].kinds.some(function (x) { return kinds.indexOf(x) > -1; });
      if (show) h += menuItem(k, BROWSE[k].icon, BROWSE[k].label);
    });
    return h;
  }

  function buildUI(uid, kinds, multiple, maxBytes) {
    var accept = U.acceptFor(kinds);
    return '<div class="dropzone">' +
      '<div class="dropzone-icon">' + FP.icon('upload', 36) + '</div>' +
      '<h2 class="dz-title">' + (multiple ? 'Drag &amp; drop your files here' : 'Drag &amp; drop your file here') + '</h2>' +
      '<p class="dz-sub">or add ' + (multiple ? 'them' : 'it') + ' from your device, a link or the menu</p>' +
      '<div class="split">' +
      '<button type="button" class="btn btn-primary btn-lg" data-act="device">' + FP.icon('upload', 20) + (multiple ? 'Choose Files' : 'Choose File') + '</button>' +
      '<button type="button" class="btn btn-primary btn-lg split-caret" data-act="menu" aria-haspopup="menu" aria-expanded="false" aria-controls="' + uid + '-menu" aria-label="More ways to add files">' + FP.icon('chevDown', 20) + '</button>' +
      '<div class="menu" id="' + uid + '-menu" role="menu" aria-label="Add files from" hidden>' + buildMenu(kinds) + '</div>' +
      '</div>' +
      '<p class="formats">' + FP.esc(U.formatsText(kinds)) + ' · up to ' + FP.formatBytes(maxBytes, 0) + ' per file</p>' +
      '<input class="sr-only" type="file" id="' + uid + '-input"' + (multiple ? ' multiple' : '') + (accept ? ' accept="' + accept + '"' : '') + ' tabindex="-1" aria-label="Choose files from your device">' +
      '</div>' +
      '<div class="upload-errors" role="alert" hidden></div>' +
      '<ul class="file-list" aria-live="polite"></ul>' +
      '<div class="upload-actions" hidden><span class="upload-count"></span><button type="button" class="btn btn-outline btn-sm" data-act="clear">' + FP.icon('trash', 16) + 'Clear all</button></div>';
  }

  /* ---------- Mount ---------- */
  // opts: kinds (array), multiple, maxFiles, maxBytes, suggestInto (selector), acceptHandoff, onChange(files)
  U.mount = function (root, opts) {
    opts = opts || {};
    var kinds = opts.kinds && opts.kinds.length ? opts.kinds : ['any'];
    var multiple = opts.multiple !== false;
    var maxFiles = multiple ? (opts.maxFiles || FP.config.maxFiles) : 1;
    var maxBytes = opts.maxBytes || FP.config.maxFileBytes;
    var files = [];
    var uid = 'up' + Math.random().toString(36).slice(2, 8);

    root.innerHTML = buildUI(uid, kinds, multiple, maxBytes);
    var input = root.querySelector('input[type="file"]');
    var zone = root.querySelector('.dropzone');
    var menu = root.querySelector('.menu');
    var caret = root.querySelector('[data-act="menu"]');
    var list = root.querySelector('.file-list');
    var errBox = root.querySelector('.upload-errors');
    var actions = root.querySelector('.upload-actions');
    var suggestEl = opts.suggestInto ? doc.querySelector(opts.suggestInto) : null;

    /* menu behaviour */
    function openMenu() {
      menu.hidden = false;
      caret.setAttribute('aria-expanded', 'true');
      var first = menu.querySelector('.menu-item');
      if (first) first.focus();
    }
    function closeMenu(back) {
      if (menu.hidden) return;
      menu.hidden = true;
      caret.setAttribute('aria-expanded', 'false');
      if (back) caret.focus();
    }
    menu.addEventListener('keydown', function (e) {
      var items = Array.prototype.slice.call(menu.querySelectorAll('.menu-item')), i = items.indexOf(doc.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); }
      else if (e.key === 'Tab') { closeMenu(false); }
    });
    doc.addEventListener('click', function (e) {
      if (!menu.hidden && !menu.contains(e.target) && !caret.contains(e.target)) closeMenu(false);
    });

    /* picking files */
    function openPicker(accept) {
      if (accept) input.setAttribute('accept', accept); else input.removeAttribute('accept');
      input.click();
    }
    input.addEventListener('change', function () {
      var picked = Array.prototype.slice.call(input.files || []);
      input.value = '';
      addFiles(picked);
    });

    /* drag & drop */
    ['dragenter', 'dragover'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-dragover'); });
    });
    zone.addEventListener('dragleave', function (e) {
      if (e.relatedTarget && zone.contains(e.relatedTarget)) return;
      zone.classList.remove('is-dragover');
    });
    zone.addEventListener('drop', function (e) {
      e.preventDefault();
      zone.classList.remove('is-dragover');
      var dt = e.dataTransfer;
      if (dt && dt.files && dt.files.length) addFiles(Array.prototype.slice.call(dt.files));
    });

    /* adding files (validated) */
    async function addFiles(list0) {
      list0 = Array.prototype.slice.call(list0 || []);
      if (!list0.length) return;
      var errors = [];
      if (!multiple) { list0 = list0.slice(0, 1); files = []; }
      for (var i = 0; i < list0.length; i++) {
        var f = list0[i];
        if (files.length >= maxFiles) { errors.push('Only ' + maxFiles + ' files can be added at once. The rest were skipped.'); break; }
        var dup = files.some(function (x) { return x.name === f.name && x.size === f.size && x.lastModified === f.lastModified; });
        if (dup) continue;
        var why = await U.validate(f, { kinds: kinds, maxBytes: maxBytes });
        if (why) errors.push(FP.esc(f.name) + ' ' + FP.esc(why)); else files.push(f);
      }
      showErrors(errors);
      render();
    }

    function showErrors(errors) {
      if (!errors.length) { errBox.hidden = true; errBox.innerHTML = ''; return; }
      errBox.hidden = false;
      errBox.innerHTML = '<ul>' + errors.map(function (m) { return '<li>' + m + '</li>'; }).join('') + '</ul>';
    }

    function render() {
      list.innerHTML = files.map(function (f, i) {
        var k = FP.fileKind(f.name);
        return '<li class="file-item"><span class="file-ico">' + FP.icon(k === 'image' ? 'image' : k === 'zip' ? 'archive' : 'fileText', 20) + '</span>' +
          '<span class="name" title="' + FP.esc(f.name) + '">' + FP.esc(f.name) + '</span>' +
          '<span class="meta">' + FP.formatBytes(f.size) + '</span>' +
          (opts.reorder && files.length > 1 ? '<button type="button" class="icon-btn icon-btn-sm" data-act="up" data-idx="' + i + '" aria-label="Move ' + FP.esc(f.name) + ' up"' + (i === 0 ? ' disabled' : '') + '>' + FP.icon('chevDown', 16, 'i-flip') + '</button><button type="button" class="icon-btn icon-btn-sm" data-act="down" data-idx="' + i + '" aria-label="Move ' + FP.esc(f.name) + ' down"' + (i === files.length - 1 ? ' disabled' : '') + '>' + FP.icon('chevDown', 16) + '</button>' : '') +
          '<button type="button" class="icon-btn icon-btn-sm" data-act="remove" data-idx="' + i + '" aria-label="Remove ' + FP.esc(f.name) + ' from the list">' + FP.icon('x', 16) + '</button></li>';
      }).join('');
      actions.hidden = !files.length;
      var total = files.reduce(function (s, f) { return s + f.size; }, 0);
      root.querySelector('.upload-count').textContent = files.length + (files.length === 1 ? ' file' : ' files') + ' · ' + FP.formatBytes(total);
      if (suggestEl) renderSuggest();
      if (opts.onChange) opts.onChange(files.slice());
    }

    /* tool suggestions (homepage) */
    function renderSuggest() {
      if (!files.length) { suggestEl.hidden = true; suggestEl.innerHTML = ''; return; }
      var s = FP.tools.suggestFor(files), n = files.length;
      suggestEl.hidden = false;
      suggestEl.innerHTML = '<h3 class="suggest-title">What would you like to do with ' + (n === 1 ? 'this file' : 'these ' + n + ' files') + '?</h3>' +
        (s.length
          ? '<div class="chips">' + s.map(function (x) { return '<button type="button" class="chip" data-tool="' + FP.esc(x.slug) + '">' + FP.icon(x.icon, 16) + FP.esc(x.name) + '</button>'; }).join('') + '</div>' +
            '<p class="hint">Your files stay in this browser while they move to the tool page.</p>'
          : '<p class="hint">No single tool accepts this mix of files. Try choosing files of one type.</p>');
    }
    if (suggestEl) {
      suggestEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-tool]');
        if (!b) return;
        var tool = FP.tools.get(b.getAttribute('data-tool'));
        if (!tool) return;
        FP.handoff.save(files).then(function () { global.location.href = FP.tools.href(tool); });
      });
    }

    /* cloud + URL sources */
    function cloudClick(act) {
      var c = CLOUD[act];
      if (FP.config.cloud[c[0]] && FP.cloud && typeof FP.cloud[c[0]] === 'function') {
        FP.cloud[c[0]]({ add: addFiles, kinds: kinds });
        return;
      }
      FP.ui.toast(c[1] + ' import is not connected yet. It needs official ' + c[1] + ' API credentials and sign-in (OAuth), which have not been set up. Please use “Upload from Device” for now.', 'info', 9000);
    }

    function importUrl() {
      var d = doc.createElement('dialog');
      d.className = 'fp-dialog';
      d.innerHTML = '<form class="dialog-form" novalidate><div class="dialog-body"><h2 class="dialog-title">Import from URL</h2>' +
        '<p class="dialog-text">Paste a direct https:// link to a file. The website that hosts the file must allow downloads from other sites; if it does not, download the file yourself and upload it instead.</p>' +
        '<div class="field"><label for="' + uid + '-url">File link</label><input class="input" id="' + uid + '-url" type="url" inputmode="url" placeholder="https://example.com/photo.jpg" autocomplete="off" required></div>' +
        '<p class="dialog-status" role="status" aria-live="polite"></p></div>' +
        '<div class="dialog-actions"><button type="button" class="btn btn-outline" data-v="cancel">Cancel</button><button type="submit" class="btn btn-primary">Import file</button></div></form>';
      var form = d.querySelector('form'), field = d.querySelector('input'), status = d.querySelector('.dialog-status'), go = d.querySelector('[type="submit"]');
      d.querySelector('[data-v="cancel"]').addEventListener('click', function () { d.close(); });
      d.addEventListener('close', function () { d.remove(); });
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        status.textContent = 'Checking the link…';
        go.classList.add('is-loading');
        try {
          var file = await fetchFromUrl(field.value, maxBytes);
          d.close();
          addFiles([file]);
        } catch (err) {
          status.textContent = err && err.message ? err.message : 'The file could not be imported.';
          go.classList.remove('is-loading');
        }
      });
      if (typeof d.showModal !== 'function') { FP.ui.toast('Your browser does not support the import window. Please upload the file from your device.', 'error'); return; }
      doc.body.appendChild(d);
      d.showModal();
      field.focus();
    }

    /* clicks inside the component */
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b || !root.contains(b)) return;
      var act = b.getAttribute('data-act');
      if (act === 'menu') { menu.hidden ? openMenu() : closeMenu(true); return; }
            if (act === 'up' || act === 'down') {
        var from = +b.getAttribute('data-idx'), to = act === 'up' ? from - 1 : from + 1;
        if (files[from] && files[to]) {
          var tmp = files[from]; files[from] = files[to]; files[to] = tmp;
          render();
          var nb = list.querySelector('[data-act="' + act + '"][data-idx="' + to + '"]:not([disabled])') || list.querySelector('[data-idx="' + to + '"][data-act="' + (act === 'up' ? 'down' : 'up') + '"]');
          if (nb) nb.focus();
        }
        return;
      }
      if (act === 'remove') { files.splice(+b.getAttribute('data-idx'), 1); showErrors([]); render(); return; }
      if (act === 'clear') {
        FP.ui.confirm('Remove all ' + files.length + ' selected ' + (files.length === 1 ? 'file' : 'files') + ' from the list? Your original files on your device are not changed.', { title: 'Clear all files', okText: 'Clear all', danger: true }).then(function (ok) {
          if (ok) { files = []; showErrors([]); render(); }
        });
        return;
      }
      closeMenu(false);
      if (act === 'device') openPicker(U.acceptFor(kinds));
      else if (act === 'browse-all') openPicker('');
      else if (BROWSE[act]) openPicker(U.acceptFor(BROWSE[act].kinds));
      else if (CLOUD[act]) cloudClick(act);
      else if (act === 'url') importUrl();
    });

    /* files handed over from the homepage */
    if (opts.acceptHandoff) {
      FP.handoff.take().then(function (moved) { if (moved.length) addFiles(moved); });
    }

    return {
      getFiles: function () { return files.slice(); },
      add: addFiles,
      clear: function () { files = []; showErrors([]); render(); }
    };
  };

  // Stops the browser from opening a file that is dropped outside the drop zone.
  var guarded = false;
  function guardWindow() {
    if (guarded) return;
    guarded = true;
    ['dragover', 'drop'].forEach(function (ev) { global.addEventListener(ev, function (e) { e.preventDefault(); }); });
  }

  // Mounts every <div data-fp-upload data-kinds="image,pdf" data-multiple="true" ...>
  U.autoMount = function () {
    guardWindow();
    Array.prototype.forEach.call(doc.querySelectorAll('[data-fp-upload]'), function (el) {
      if (el._fpUpload) return;
      el._fpUpload = U.mount(el, {
        kinds: (el.getAttribute('data-kinds') || 'any').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        multiple: el.getAttribute('data-multiple') !== 'false',
        suggestInto: el.getAttribute('data-suggest'),
        acceptHandoff: el.getAttribute('data-handoff') === 'true'
      });
    });
  };
})(window, document);