/* ============================================================
   FotoPerfecta – javascript/main.js
   Starts everything: dark mode, toast messages, confirm dialog,
   "email" forms and the page start-up sequence.
   Load this file LAST.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  FP.ui = FP.ui || {};

  /* ---------- Light / dark theme ---------- */
  var theme = {
    get: function () {
      var saved = FP.storage.get('theme', null);
      if (saved === 'dark' || saved === 'light') return saved;
      return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    },
    apply: function (mode) {
      doc.documentElement.setAttribute('data-theme', mode);
      var meta = doc.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', mode === 'dark' ? '#0E1A28' : '#17283B');
      Array.prototype.forEach.call(doc.querySelectorAll('[data-fp-theme-toggle]'), function (b) {
        b.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
      });
    },
    toggle: function () {
      var next = theme.get() === 'dark' ? 'light' : 'dark';
      FP.storage.set('theme', next);
      theme.apply(next);
    }
  };
  FP.ui.theme = theme;
  theme.apply(theme.get());

  /* ---------- Toast messages ---------- */
  FP.ui.toast = function (message, type, ms) {
    var box = doc.querySelector('.toasts');
    if (!box) {
      box = doc.createElement('div');
      box.className = 'toasts';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      doc.body.appendChild(box);
    }
    var el = doc.createElement('div');
    el.className = 'toast toast-' + (type || 'info');
    el.innerHTML = '<span class="toast-icon">' + FP.icon(type === 'success' ? 'check' : type === 'error' ? 'alert' : 'info', 20) + '</span>' +
      '<span class="toast-msg"></span>' +
      '<button type="button" class="toast-close" aria-label="Dismiss message">' + FP.icon('x', 16) + '</button>';
    el.querySelector('.toast-msg').textContent = message;   // textContent keeps it XSS-safe
    function remove() { if (el.parentNode) el.parentNode.removeChild(el); }
    el.querySelector('.toast-close').addEventListener('click', remove);
    box.appendChild(el);
    if (ms !== 0) setTimeout(remove, ms || (type === 'error' ? 8000 : 5000));
  };

  /* ---------- Confirm dialog (used before destructive actions) ---------- */
  FP.ui.confirm = function (message, o) {
    o = o || {};
    return new Promise(function (resolve) {
      var d = doc.createElement('dialog');
      d.className = 'fp-dialog';
      d.innerHTML = '<div class="dialog-body"><h2 class="dialog-title"></h2><p class="dialog-text"></p></div>' +
        '<div class="dialog-actions"><button type="button" class="btn btn-outline" data-v="0"></button>' +
        '<button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-v="1"></button></div>';
      d.querySelector('.dialog-title').textContent = o.title || 'Please confirm';
      d.querySelector('.dialog-text').textContent = message;
      d.querySelector('[data-v="0"]').textContent = o.cancelText || 'Cancel';
      d.querySelector('[data-v="1"]').textContent = o.okText || 'OK';
      if (typeof d.showModal !== 'function') { resolve(global.confirm(message)); return; }
      var result = false;
      d.addEventListener('click', function (e) {
        var b = e.target.closest('[data-v]');
        if (b) { result = b.getAttribute('data-v') === '1'; d.close(); }
      });
      d.addEventListener('close', function () { d.remove(); resolve(result); });
      doc.body.appendChild(d);
      d.showModal();
      d.querySelector('[data-v="0"]').focus();
    });
  };

  /* ---------- "Email" forms: <form data-fp-mailto data-email="you@example.com"> ----------
     Nothing is sent by the website. The form checks the fields, then opens the
     visitor's own email app with the message ready to send.                        */
  var EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

  function bindMailtoForms() {
    Array.prototype.forEach.call(doc.querySelectorAll('form[data-fp-mailto]'), function (form) {
      var to = (form.getAttribute('data-email') || '').trim();
      var ready = EMAIL.test(to);
      var missing = doc.querySelector('[data-fp-email-missing]');
      var status = form.querySelector('[data-fp-form-status]');
      var submit = form.querySelector('[type="submit"]');
      if (missing) missing.hidden = ready;
      if (!ready && submit) submit.disabled = true;

      function say(type, text) {
        status.hidden = false;
        status.className = 'alert alert-' + type;
        status.querySelector('p').textContent = text;
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!ready) return;
        var f = form.elements;
        var name = f['name'].value.trim(), from = f['email'].value.trim(), topic = f['topic'].value, msg = f['message'].value.trim();
        if (!name) { say('error', 'Please enter your name.'); f['name'].focus(); return; }
        if (!EMAIL.test(from)) { say('error', 'Please enter a valid email address so we can reply.'); f['email'].focus(); return; }
        if (msg.length < 10) { say('error', 'Please write a little more (at least 10 characters).'); f['message'].focus(); return; }
        var subject = '[FotoPerfecta] ' + topic;
        var body = 'Name: ' + name + '\nEmail: ' + from + '\nTopic: ' + topic + '\n\n' + msg;
        say('success', 'Your email app should open with the message ready. Press send there to deliver it. If nothing opens, copy ' + to + ' and write to us directly.');
        global.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body.replace(/\r?\n/g, '\r\n'));
      });
    });
  }

  /* ---------- Page-wide click handlers ---------- */
  doc.addEventListener('click', function (e) {
    if (e.target.closest('[data-fp-theme-toggle]')) { theme.toggle(); return; }
    if (e.target.closest('[data-fp-clear-recent]')) {
      FP.ui.confirm('Clear your list of recently used tools? This only affects this browser.', { title: 'Clear recent tools', okText: 'Clear', danger: true }).then(function (ok) {
        if (!ok) return;
        FP.tools.recent.clear();
        Array.prototype.forEach.call(doc.querySelectorAll('[data-fp-render="recent"]'), FP.tools.renderOne);
        FP.hydrateIcons();
      });
    }
  });

  /* ---------- Start-up ---------- */
  function init() {
    FP.nav.render();
    theme.apply(theme.get());
    FP.tools.render();
    FP.nav.breadcrumbs();
    FP.upload.autoMount();
    bindMailtoForms();
    var slug = doc.body.getAttribute('data-tool');
    if (slug) FP.tools.recent.add(slug);
    ['consent', 'ads', 'seo'].forEach(function (name) {
      if (FP[name] && typeof FP[name].init === 'function') {
        try { FP[name].init(); } catch (err) { console.error('FotoPerfecta: ' + name + ' failed to start', err); }
      }
    });
    doc.dispatchEvent(new CustomEvent('fp:ready'));
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window, document);