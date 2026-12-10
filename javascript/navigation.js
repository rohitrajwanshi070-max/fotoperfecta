/* ============================================================
   FotoPerfecta – javascript/navigation.js
   One shared header, footer, logo, mobile menu and breadcrumbs for
   every page, plus the phone-friendly parts:
   - a bottom bar (Home, Image, PDF, All Tools)
   - an "All Tools" bottom sheet with search and category tabs
   - collapsible boxes and accordions that keep pages short
   Pages only contain <div id="site-header"> and <div id="site-footer">.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  var NAV = (FP.nav = {});

  var LINKS = [
    ['home', 'Home', 'index.html'],
    ['about-us', 'About Us', 'html/about-us.html'],
    ['contact-us', 'Contact Us', 'html/contact-us.html'],
    ['faq', 'FAQ', 'html/faq.html'],
    ['all-tools', 'All Tools', 'html/all-tools.html'],
    ['how-it-works', 'How It Works', 'html/how-it-works.html']
  ];

  // The same logo is used in the header and the footer.
  NAV.logo = function () {
    return '<a class="logo" href="' + FP.esc(FP.url('index.html')) + '" aria-label="FotoPerfecta – home">' +
      '<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" focusable="false">' +
      '<rect width="40" height="40" rx="11" fill="#F4C542"/>' +
      '<path d="M13 29V11h13.5v4.2H17.6v3.4h7.4v4.1h-7.4V29z" fill="#17283B"/>' +
      '<circle cx="28.5" cy="27.5" r="3.4" fill="#E88924" stroke="#17283B" stroke-width="1.6"/></svg>' +
      '<span class="logo-text">Foto<b>Perfecta</b></span></a>';
  };

  function headerHTML(active) {
    var items = LINKS.map(function (n) {
      return '<li><a class="nav-link" href="' + FP.esc(FP.url(n[2])) + '"' + (n[0] === active ? ' aria-current="page"' : '') + '>' + n[1] + '</a></li>';
    }).join('');
    return '<header class="site-header"><div class="container header-inner">' + NAV.logo() +
      '<nav class="nav" id="primary-nav" aria-label="Main navigation"><ul class="nav-list">' + items + '</ul>' +
      '<div class="nav-extra"><button type="button" class="btn btn-outline btn-sm" data-fp-theme-toggle>Switch light / dark mode</button></div></nav>' +
      '<div class="header-actions">' +
      '<button type="button" class="icon-btn theme-toggle" data-fp-theme-toggle aria-label="Switch between light and dark mode">' + FP.icon('moon', 20, 'i-moon') + FP.icon('sun', 20, 'i-sun') + '</button>' +
      '<a class="free-badge" href="' + FP.esc(FP.url('html/all-tools.html')) + '" title="Every FotoPerfecta tool is free to use">100% FREE</a>' +
      '<button type="button" class="icon-btn menu-toggle" aria-expanded="false" aria-controls="primary-nav" aria-label="Open menu">' + FP.icon('menu', 22) + '</button>' +
      '</div></div></header>';
  }

  function footerHTML() {
    function toolLinks(slugs) {
      return slugs.map(function (s) {
        var x = FP.tools.get(s);
        return '<li><a href="' + FP.esc(FP.tools.href(x)) + '">' + FP.esc(x.name) + '</a></li>';
      }).join('');
    }
    function pageLinks(list) {
      return list.map(function (p) { return '<li><a href="' + FP.esc(FP.url(p[1])) + '">' + FP.esc(p[0]) + '</a></li>'; }).join('');
    }
    return '<footer class="site-footer"><div class="container"><div class="footer-grid">' +
      '<div class="footer-brand">' + NAV.logo() + '<p>Free online tools to compress, convert, edit and manage images, PDFs and files.</p></div>' +
      '<div><h3>Image Tools</h3><ul>' + toolLinks(['image-compressor', 'image-resizer', 'image-cropper', 'image-converter', 'image-to-pdf', 'background-remover']) + pageLinks([['View all image tools', 'html/image-tools.html']]) + '</ul></div>' +
      '<div><h3>PDF Tools</h3><ul>' + toolLinks(['merge-pdf', 'split-pdf', 'pdf-compressor', 'pdf-to-jpg', 'jpg-to-pdf', 'sign-pdf']) + pageLinks([['View all PDF tools', 'html/pdf-tools.html']]) + '</ul></div>' +
      '<div><h3>More Tools</h3><ul>' + toolLinks(['heic-to-jpg', 'png-to-webp', 'create-zip', 'zip-extractor', 'qr-code-generator', 'word-counter']) + pageLinks([['File converters', 'html/file-converter.html'], ['File management', 'html/file-management.html']]) + '</ul></div>' +
      '<div><h3>Company</h3><ul>' + pageLinks([['About Us', 'html/about-us.html'], ['Contact Us', 'html/contact-us.html'], ['FAQ', 'html/faq.html'], ['How It Works', 'html/how-it-works.html'], ['Blog / Guides', 'html/blog.html']]) + '</ul></div>' +
      '<div><h3>Legal</h3><ul data-fp-legal>' + pageLinks([['Privacy Policy', 'html/privacy-policy.html'], ['Terms & Conditions', 'html/terms-and-conditions.html'], ['Disclaimer', 'html/disclaimer.html'], ['Cookie Policy', 'html/cookie-policy.html']]) + '</ul></div>' +
      '</div><div class="footer-bottom"><p>© ' + new Date().getFullYear() + ' FotoPerfecta. All rights reserved.</p><p>' + FP.esc(FP.config.tagline) + '</p><a href="#main">Back to top ↑</a></div></div></footer>';
  }

  function swap(id, html) {
    var slot = doc.getElementById(id);
    if (!slot) return;
    var tpl = doc.createElement('template');
    tpl.innerHTML = html;
    slot.replaceWith(tpl.content);
  }

  function bindMenu() {
    var btn = doc.querySelector('.menu-toggle'), nav = doc.getElementById('primary-nav');
    if (!btn || !nav) return;
    function set(open) {
      nav.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      btn.innerHTML = FP.icon(open ? 'x' : 'menu', 22);
    }
    btn.addEventListener('click', function () { set(!nav.classList.contains('is-open')); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { set(false); btn.focus(); }
    });
    doc.addEventListener('click', function (e) {
      if (nav.classList.contains('is-open') && !nav.contains(e.target) && !btn.contains(e.target)) set(false);
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    if (global.matchMedia) {
      global.matchMedia('(min-width: 1081px)').addEventListener('change', function (e) { if (e.matches) set(false); });
    }
  }

  /* ---------- Phone bottom bar ---------- */
  var ICON_HOME = '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>';
  var ICON_GRID = '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>';

  function rawIcon(inner, size) {
    return '<svg class="icon" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  function barHTML() {
    var body = doc.body, page = body.getAttribute('data-page') || '', slug = body.getAttribute('data-tool');
    var tool = slug && FP.tools.get(slug), cat = tool ? tool.cat : '';
    var now = { home: page === 'home', image: page === 'image-tools' || cat === 'image', pdf: page === 'pdf-tools' || cat === 'pdf', all: page === 'all-tools' };
    return '<nav class="bottom-bar" aria-label="Quick navigation">' +
      '<a class="bb-item' + (now.home ? ' is-current' : '') + '" href="' + FP.esc(FP.url('index.html')) + '"' + (now.home ? ' aria-current="page"' : '') + '>' + rawIcon(ICON_HOME, 22) + '<span>Home</span></a>' +
      '<button type="button" class="bb-item' + (now.image ? ' is-current' : '') + '" data-sheet="image" aria-haspopup="dialog">' + FP.icon('image', 22) + '<span>Image</span></button>' +
      '<button type="button" class="bb-item' + (now.pdf ? ' is-current' : '') + '" data-sheet="pdf" aria-haspopup="dialog">' + FP.icon('fileText', 22) + '<span>PDF</span></button>' +
      '<button type="button" class="bb-item bb-main" data-sheet="all" aria-haspopup="dialog">' + rawIcon(ICON_GRID, 22) + '<span>All Tools</span></button>' +
      '</nav>';
  }

  function addBar() {
    if (doc.querySelector('.bottom-bar')) return;
    var tpl = doc.createElement('template');
    tpl.innerHTML = barHTML();
    doc.body.appendChild(tpl.content);
  }

  /* ---------- "All Tools" bottom sheet ---------- */
  var TABS = [['all', 'All'], ['image', 'Image'], ['pdf', 'PDF'], ['converter', 'Convert'], ['files', 'Files'], ['other', 'More']];
  var sheet = null, sheetTab = 'all', sheetQuery = '';

  function tileHTML(t, label) {
    var tag = t.engine === 's' ? 'Needs server' : (t.engine === 'a' ? 'AI model' : '');
    return '<a class="sheet-tile" href="' + FP.esc(FP.tools.href(t)) + '"><span class="tool-icon">' + FP.icon(t.icon, 18) + '</span><span>' + FP.esc(label || t.name) + (tag ? '<small>' + tag + '</small>' : '') + '</span></a>';
  }

  function gridHTML(entries) {
    return '<div class="sheet-grid">' + entries.map(function (e) { return tileHTML(e.tool, e.label); }).join('') + '</div>';
  }

  function renderSheet() {
    var body = sheet.querySelector('.sheet-body'), html = '';
    if (sheetQuery) {
      var res = FP.tools.search(sheetQuery).slice(0, 40);
      html = res.length
        ? gridHTML(res.map(function (r) { return { tool: r.tool, label: r.label }; }))
        : '<p class="sheet-empty">No tools found. Try words like compress, merge or convert.</p>';
    } else if (sheetTab === 'all') {
      FP.tools.cats.forEach(function (c) {
        html += '<h3 class="sheet-group">' + FP.esc(c.name) + '</h3>' + gridHTML(FP.tools.inCat(c.id));
      });
    } else {
      html = gridHTML(FP.tools.inCat(sheetTab));
    }
    body.innerHTML = html;
    body.scrollTop = 0;
    Array.prototype.forEach.call(sheet.querySelectorAll('.sheet-tab'), function (b) {
      b.setAttribute('aria-selected', !sheetQuery && b.getAttribute('data-tab') === sheetTab ? 'true' : 'false');
    });
  }

  function buildSheet() {
    var d = doc.createElement('dialog');
    d.className = 'sheet';
    d.setAttribute('aria-label', 'All tools');
    d.innerHTML =
      '<div class="sheet-head"><h2>All Tools</h2><button type="button" class="icon-btn icon-btn-sm" data-sheet-close aria-label="Close">' + FP.icon('x', 18) + '</button></div>' +
      '<div class="sheet-search"><label class="sr-only" for="sheet-q">Search tools</label><input class="input" id="sheet-q" type="search" placeholder="Search for any tool..." autocomplete="off"></div>' +
      '<div class="sheet-tabs" role="tablist" aria-label="Tool categories">' + TABS.map(function (t) {
        return '<button type="button" role="tab" class="sheet-tab" data-tab="' + t[0] + '" aria-selected="false">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="sheet-body" role="tabpanel"></div>';
    var input = d.querySelector('input');
    d.addEventListener('click', function (e) {
      if (e.target === d || e.target.closest('[data-sheet-close]')) { d.close(); return; }
      var tab = e.target.closest('[data-tab]');
      if (tab) {
        sheetTab = tab.getAttribute('data-tab');
        sheetQuery = '';
        input.value = '';
        renderSheet();
      }
    });
    input.addEventListener('input', FP.debounce(function () { sheetQuery = input.value.trim(); renderSheet(); }, 120));
    doc.body.appendChild(d);
    return d;
  }

  NAV.openSheet = function (tab) {
    if (!sheet) sheet = buildSheet();
    if (typeof sheet.showModal !== 'function') { global.location.href = FP.url('html/all-tools.html'); return; }
    sheetTab = tab || 'all';
    sheetQuery = '';
    sheet.querySelector('input').value = '';
    renderSheet();
    if (!sheet.open) sheet.showModal();
  };

  doc.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sheet]');
    if (b) { e.preventDefault(); NAV.openSheet(b.getAttribute('data-sheet')); }
  });

  /* ---------- Keep long pages short on phones ---------- */
  function onChange(mq, fn) {
    if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn);
  }

  // "Supported formats" and "How to use" boxes become tap-to-open on phones.
  function infoCards(mq) {
    var cards = FP.$$('.info-grid > .card');
    if (!cards.length) return;
    function head(c) { var h = c.firstElementChild; return h && h.tagName === 'H2' ? h : null; }
    function apply() {
      cards.forEach(function (c) {
        var h = head(c);
        if (!h) return;
        if (mq.matches) {
          c.classList.add('is-collapsible');
          h.setAttribute('role', 'button');
          h.setAttribute('tabindex', '0');
          h.setAttribute('aria-expanded', c.classList.contains('is-open') ? 'true' : 'false');
        } else {
          c.classList.remove('is-collapsible', 'is-open');
          h.removeAttribute('role');
          h.removeAttribute('tabindex');
          h.removeAttribute('aria-expanded');
        }
      });
    }
    function toggle(c, h) {
      if (!c.classList.contains('is-collapsible')) return;
      var open = !c.classList.contains('is-open');
      c.classList.toggle('is-open', open);
      h.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    cards.forEach(function (c) {
      var h = head(c);
      if (!h) return;
      h.addEventListener('click', function () { toggle(c, h); });
      h.addEventListener('keydown', function (e) {
        if ((e.key === 'Enter' || e.key === ' ') && c.classList.contains('is-collapsible')) { e.preventDefault(); toggle(c, h); }
      });
    });
    apply();
    onChange(mq, apply);
  }

  // The All Tools panel becomes an accordion on phones.
  function panelAccordion(mq) {
    var panel = doc.querySelector('.panel');
    if (!panel) return;
    var cols = FP.$$('.panel-col', panel), filter = panel.querySelector('[data-fp-filter]');
    function startsClosed(c) { return !c.querySelector('[aria-current="page"]'); }
    function setCollapsed(c, closed) {
      c.classList.toggle('is-collapsed', closed);
      c.querySelector('h3').setAttribute('aria-expanded', closed ? 'false' : 'true');
    }
    function apply() {
      cols.forEach(function (c) {
        var h = c.querySelector('h3');
        if (mq.matches) {
          h.setAttribute('role', 'button');
          h.setAttribute('tabindex', '0');
          setCollapsed(c, startsClosed(c));
        } else {
          c.classList.remove('is-collapsed');
          h.removeAttribute('role');
          h.removeAttribute('tabindex');
          h.removeAttribute('aria-expanded');
        }
      });
    }
    function toggle(c) { if (mq.matches) setCollapsed(c, !c.classList.contains('is-collapsed')); }
    cols.forEach(function (c) {
      var h = c.querySelector('h3');
      h.addEventListener('click', function () { toggle(c); });
      h.addEventListener('keydown', function (e) {
        if ((e.key === 'Enter' || e.key === ' ') && mq.matches) { e.preventDefault(); toggle(c); }
      });
    });
    if (filter) {
      filter.addEventListener('input', function () {
        if (!mq.matches) return;
        var searching = !!filter.value.trim();
        cols.forEach(function (c) { setCollapsed(c, searching ? false : startsClosed(c)); });
      });
    }
    apply();
    onChange(mq, apply);
  }

  function enhance() {
    if (!global.matchMedia) return;
    var mq = global.matchMedia('(max-width: 720px)');
    infoCards(mq);
    panelAccordion(mq);
  }
  doc.addEventListener('fp:ready', enhance);

  NAV.render = function () {
    var body = doc.body;
    var active = body.getAttribute('data-nav') || body.getAttribute('data-page') || '';
    swap('site-header', headerHTML(active));
    swap('site-footer', footerHTML());
    bindMenu();
    addBar();
  };

  // Fills <nav data-fp-breadcrumbs> : Home › Category › Tool  (or Home › Page).
  NAV.breadcrumbs = function () {
    var el = doc.querySelector('[data-fp-breadcrumbs]');
    if (!el) return;
    var slug = doc.body.getAttribute('data-tool'), crumbs = [['Home', FP.url('index.html')]];
    var tool = slug && FP.tools.get(slug);
    if (tool) {
      var cat = FP.tools.cat(tool.cat);
      crumbs.push([cat.name, FP.url(cat.page)]);
      crumbs.push([tool.name, null]);
    } else if (doc.body.getAttribute('data-crumb')) {
      crumbs.push([doc.body.getAttribute('data-crumb'), null]);
    }
    el.setAttribute('aria-label', 'Breadcrumb');
    el.innerHTML = '<ol>' + crumbs.map(function (c) {
      return '<li>' + (c[1] ? '<a href="' + FP.esc(c[1]) + '">' + FP.esc(c[0]) + '</a>' : '<span aria-current="page">' + FP.esc(c[0]) + '</span>') + '</li>';
    }).join('') + '</ol>';
  };
})(window, document);