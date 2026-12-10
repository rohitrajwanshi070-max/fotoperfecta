/* ============================================================
   FotoPerfecta – javascript/seo.js
   Adds structured data (JSON-LD) to each page and, on your own
   computer only, prints a quick SEO / structure check in the
   browser Console. No reviews, ratings or addresses are invented.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  var S = (FP.seo = {});
  var ORG_ID = FP.config.siteUrl + '/#organization';

  function canonicalUrl() {
    var l = doc.querySelector('link[rel="canonical"]');
    return l ? l.href : FP.config.siteUrl + '/';
  }

  function absolute(href) {
    try { return new URL(href, canonicalUrl()).href.replace(/\/index\.html$/, '/'); }
    catch (e) { return ''; }
  }

  function inject(key, data) {
    if (doc.querySelector('script[data-fp-seo="' + key + '"]')) return;
    var s = doc.createElement('script');
    s.type = 'application/ld+json';
    s.setAttribute('data-fp-seo', key);
    s.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
    doc.head.appendChild(s);
  }

  function org() {
    return { '@type': 'Organization', '@id': ORG_ID, name: FP.config.siteName, url: FP.config.siteUrl + '/', slogan: FP.config.tagline };
  }

  function pageData() {
    var page = doc.body.getAttribute('data-page'), slug = doc.body.getAttribute('data-tool');
    var desc = doc.querySelector('meta[name="description"]');
    if (page === 'home') {
      inject('site', {
        '@context': 'https://schema.org',
        '@graph': [
          org(),
          { '@type': 'WebSite', '@id': FP.config.siteUrl + '/#website', name: FP.config.siteName, url: FP.config.siteUrl + '/', description: desc ? desc.content : FP.config.tagline, publisher: { '@id': ORG_ID } }
        ]
      });
    } else if (page === 'about-us') {
      var o = org();
      o['@context'] = 'https://schema.org';
      inject('org', o);
    }
    var tool = slug && FP.tools.get(slug);
    if (tool && tool.engine === 'b') {            // only tools that really run in the browser
      inject('app', {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: tool.name,
        url: canonicalUrl(),
        description: tool.desc,
        applicationCategory: tool.cat === 'image' ? 'MultimediaApplication' : 'UtilitiesApplication',
        operatingSystem: 'Any (web browser)',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        publisher: { '@id': ORG_ID }
      });
    }
  }

  function breadcrumbs() {
    var items = doc.querySelectorAll('[data-fp-breadcrumbs] li');
    if (items.length < 2) return;
    var list = [];
    Array.prototype.forEach.call(items, function (li, i) {
      var a = li.querySelector('a');
      list.push({ '@type': 'ListItem', position: i + 1, name: li.textContent.trim(), item: a ? absolute(a.getAttribute('href')) : canonicalUrl() });
    });
    inject('breadcrumbs', { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list });
  }

  // FAQ markup only on pages that show the questions and opt in with data-faq-schema.
  function faq() {
    if (!doc.body.hasAttribute('data-faq-schema')) return;
    var qa = [];
    Array.prototype.forEach.call(doc.querySelectorAll('.faq details'), function (d) {
      var q = d.querySelector('summary'), a = d.querySelector('p');
      if (q && a) qa.push({ '@type': 'Question', name: q.textContent.trim(), acceptedAnswer: { '@type': 'Answer', text: a.textContent.trim() } });
    });
    if (qa.length) inject('faq', { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa });
  }

  // Local-only page check (never runs on the live website).
  S.audit = function () {
    var h = global.location.hostname;
    var local = global.location.protocol === 'file:' || !h || h === 'localhost' || h === '127.0.0.1';
    if (!local) return;
    var w = [], q = function (s) { return doc.querySelector(s); };
    var noindex = !!q('meta[name="robots"][content*="noindex"]');
    var t = doc.title || '';
    if (!t) w.push('Missing <title>.');
    else if (t.length > 65) w.push('Title is ' + t.length + ' characters; aim for about 60 or fewer.');
    var d = q('meta[name="description"]');
    if (!d || !d.content) w.push('Missing meta description.');
    else if (d.content.length > 165) w.push('Meta description is ' + d.content.length + ' characters; aim for about 160 or fewer.');
    if (!noindex) {
      if (!q('link[rel="canonical"]')) w.push('Missing canonical link.');
      ['og:title', 'og:description', 'og:url'].forEach(function (p) { if (!q('meta[property="' + p + '"]')) w.push('Missing ' + p + '.'); });
      if (!q('meta[name="twitter:card"]')) w.push('Missing twitter:card.');
      if (doc.querySelectorAll('script[src*="adsbygoogle.js"]').length !== 1) w.push('The AdSense loader should appear exactly once on this page.');
    }
    var h1 = doc.querySelectorAll('h1').length;
    if (h1 !== 1) w.push('Expected exactly one <h1>, found ' + h1 + '.');
    var sheets = doc.querySelectorAll('link[rel="stylesheet"]');
    if (sheets.length !== 1 || !/css\/style\.css$/.test(sheets[0].getAttribute('href') || '')) w.push('The page must use exactly one stylesheet: css/style.css.');
    Array.prototype.forEach.call(doc.querySelectorAll('img:not([alt])'), function (i) { w.push('Image without alt text: ' + (i.getAttribute('src') || '')); });
    console[w.length ? 'warn' : 'info']('FotoPerfecta page check (local only)' + (w.length ? ':\n- ' + w.join('\n- ') : ': no problems found.'));
  };

  S.init = function () {
    pageData();
    breadcrumbs();
    faq();
    S.audit();
  };
})(window, document);