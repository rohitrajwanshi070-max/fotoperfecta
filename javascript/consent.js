/* ============================================================
   FotoPerfecta – javascript/consent.js
   Privacy-choice banner. Ads are allowed only after the visitor
   accepts. The choice is saved in this browser only and can be
   changed any time from "Cookie Settings" in the footer.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  var C = (FP.consent = {});
  var KEY = 'consent', VERSION = 1, banner = null;

  C.get = function () {
    var c = FP.storage.get(KEY, null);
    return c && c.v === VERSION ? c : null;
  };

  C.allowsAds = function () {
    var c = C.get();
    return !!(c && c.ads === true);
  };

  function save(ads) {
    FP.storage.set(KEY, { v: VERSION, ads: !!ads, ts: Date.now() });
    doc.dispatchEvent(new CustomEvent('fp:consent', { detail: { ads: !!ads } }));
  }

  function hide() {
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
  }

  function show() {
    if (banner) {
      var first = banner.querySelector('button');
      if (first) first.focus();
      return;
    }
    var current = C.get();
    banner = doc.createElement('div');
    banner.className = 'consent';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Privacy choices');
    banner.innerHTML =
      '<h2>Your privacy choices</h2>' +
      '<p>FotoPerfecta saves your theme and recently used tools in your browser. With your permission we also show ads from Google AdSense, which can use cookies. Your files are never used for advertising. See our ' +
      '<a href="' + FP.esc(FP.url('html/cookie-policy.html')) + '">Cookie Policy</a> and ' +
      '<a href="' + FP.esc(FP.url('html/privacy-policy.html')) + '">Privacy Policy</a>.</p>' +
      (current ? '<p>Your current choice: ' + (current.ads ? 'ads are allowed.' : 'ads are not allowed.') + '</p>' : '') +
      '<div class="consent-actions">' +
      '<button type="button" class="btn btn-primary btn-sm" data-choice="accept">Accept ads</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-choice="reject">Reject non-essential</button>' +
      '</div>';
    banner.addEventListener('click', function (e) {
      var b = e.target.closest('[data-choice]');
      if (!b) return;
      var accept = b.getAttribute('data-choice') === 'accept';
      save(accept);
      hide();
      FP.ui.toast(accept ? 'Thanks. Ads are allowed in this browser.' : 'Saved. Ads will not be requested in this browser.', 'success');
    });
    doc.body.appendChild(banner);
  }

  // Adds "Cookie Settings" to the Legal column of the footer.
  function addFooterLink() {
    var ul = doc.querySelector('[data-fp-legal]');
    if (!ul || ul.querySelector('[data-fp-consent-open]')) return;
    var li = doc.createElement('li');
    li.innerHTML = '<a href="#privacy-choices" data-fp-consent-open>Cookie Settings</a>';
    ul.appendChild(li);
  }

  doc.addEventListener('click', function (e) {
    if (e.target.closest('[data-fp-consent-open]')) {
      e.preventDefault();
      show();
    }
  });

  C.init = function () {
    addFooterLink();
    if (!C.get()) show();
  };
})(window, document);