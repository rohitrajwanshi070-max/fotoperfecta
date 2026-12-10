/* ============================================================
   FotoPerfecta – javascript/ads.js
   Fills the empty ad areas (<div class="ad-slot" data-fp-ad="...">)
   ONLY when all of these are true:
     1. A.config.enabled is true (after Google AdSense approves the site)
     2. the visitor accepted ads in the privacy banner
     3. the area has a real numeric ad-unit ID below
   The publisher ID is read from the AdSense loader in the page <head>,
   so it can never differ from the one in your HTML.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  var A = (FP.ads = {});

  /* ===== SETTINGS YOU CONTROL =====
     enabled : keep false until AdSense has approved your site.
     slots   : after approval, create display ad units in AdSense and paste
               each unit's numeric ID here (for example '1234567890').
               Areas with an empty ID stay hidden.                          */
  A.config = {
    enabled: false,
    slots: {
      'home-top': '',
      'home-middle': '',
      'page-bottom': '',
      'tool-below': ''
    }
  };

  function publisherId() {
    var s = doc.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]');
    if (!s) return '';
    try {
      var id = new URL(s.src).searchParams.get('client') || '';
      return /^ca-pub-\d{10,20}$/.test(id) ? id : '';
    } catch (e) { return ''; }
  }

  A.refresh = function () {
    var pub = publisherId();
    var allowed = A.config.enabled === true && !!pub && !!(FP.consent && FP.consent.allowsAds());
    Array.prototype.forEach.call(doc.querySelectorAll('[data-fp-ad]'), function (box) {
      var id = String(A.config.slots[box.getAttribute('data-fp-ad')] || '');
      if (!allowed || !/^\d{6,15}$/.test(id)) {
        if (box.classList.contains('is-active')) {      // consent withdrawn: hide the area again
          box.classList.remove('is-active');
          box.removeAttribute('data-filled');
          box.innerHTML = '';
        }
        return;
      }
      if (box.getAttribute('data-filled')) return;
      box.innerHTML = '<ins class="adsbygoogle" data-ad-client="' + FP.esc(pub) + '" data-ad-slot="' + FP.esc(id) + '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
      box.classList.add('is-active');
      box.setAttribute('data-filled', '1');
      try { (global.adsbygoogle = global.adsbygoogle || []).push({}); } catch (e) { /* blocked by the browser or an ad blocker */ }
    });
  };

  A.init = function () {
    A.refresh();
    doc.addEventListener('fp:consent', A.refresh);
  };
})(window, document);