/* ============================================================
   FotoPerfecta – javascript/tools.js
   Icons, the registry of all 79 tool pages, search, related and
   recent tools, and the shared renderers (tool cards, categories,
   All Tools panel). Any element with data-fp-render="..." is
   filled automatically.
   ============================================================ */
(function (global, doc) {
  'use strict';
  var FP = (global.FP = global.FP || {});
  var API = (FP.tools = {});

  /* ---------- Icons (24x24 stroke icons) ---------- */
  var ICONS = {
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    file: '<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>',
    crop: '<path d="M6.13 1L6 16a2 2 0 0 0 2 2h15"/><path d="M1 6.13L16 6a2 2 0 0 1 2 2v15"/>',
    rotate: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    archive: '<polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    unlock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    type: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>',
    hash: '<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>',
    droplet: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    phone: '<rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
    shrink: '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>',
    expand: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
    move: '<polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1"/>',
    barcode: '<path d="M4 5v14M7 5v14M11 5v14M14 5v14M18 5v14M20 5v14"/>',
    flip: '<path d="M12 3v18"/><path d="M8 7l-5 5 5 5V7z"/><path d="M16 7l5 5-5 5V7z"/>',
    sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    eraser: '<path d="M20 20H9.5l-5-5a2 2 0 0 1 0-2.8l8-8a2 2 0 0 1 2.8 0l5 5a2 2 0 0 1 0 2.8L12 20"/><path d="M9 11l5 5"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    chevDown: '<polyline points="6 9 12 15 18 9"/>',
    chevRight: '<polyline points="9 18 15 12 9 6"/>',
    arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    mail: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><polyline points="22 6 12 13 2 6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    drive: '<line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    merge: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
    columns: '<path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7m0-18H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7m0-18v18"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'
  };

  FP.icon = function (name, size, cls) {
    var s = size || 24;
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONS[name] || ICONS.wrench) + '</svg>';
  };

  // Fills <span data-icon="name" data-size="20"></span> placeholders from static HTML.
  FP.hydrateIcons = function (root) {
    Array.prototype.forEach.call((root || doc).querySelectorAll('[data-icon]'), function (el) {
      if (el.getAttribute('data-icon-done')) return;
      el.innerHTML = FP.icon(el.getAttribute('data-icon'), +el.getAttribute('data-size') || 20);
      el.setAttribute('data-icon-done', '1');
    });
  };

  /* ---------- Categories ---------- */
  var CATS = [
    { id: 'image', name: 'Image Tools', icon: 'image', page: 'html/image-tools.html', blurb: 'Compress, resize, crop, convert and edit your images.' },
    { id: 'pdf', name: 'PDF Tools', icon: 'fileText', page: 'html/pdf-tools.html', blurb: 'Merge, split, convert, protect and edit PDF files.' },
    { id: 'converter', name: 'File Converters', icon: 'refresh', page: 'html/file-converter.html', blurb: 'Convert between image, document and web formats.' },
    { id: 'files', name: 'File Management', icon: 'archive', page: 'html/file-management.html', blurb: 'Zip, unzip, rename, split, merge and inspect files.' },
    { id: 'other', name: 'Other Useful Tools', icon: 'zap', page: 'html/all-tools.html#cat-other', blurb: 'QR codes, barcodes, text tools and color utilities.' }
  ];
  var CAT = {};
  CATS.forEach(function (c) { CAT[c.id] = c; });

  /* ---------- Tool registry ----------
     t(slug, name, category, icon, engine, accepted kinds, description, [other categories it is also listed in])
     engine: b = runs in the browser, s = needs a server, a = needs an AI model/service          */
  var T = [];
  function t(slug, name, cat, icon, eng, acc, desc, also) {
    T.push({ slug: slug, name: name, cat: cat, icon: icon, engine: eng, acc: acc, desc: desc, also: also || [] });
  }

  /* Image tools (26) */
  t('image-compressor', 'Image Compressor', 'image', 'shrink', 'b', ['image'], 'Reduce image file size while keeping good quality.');
  t('image-upscaler', 'Image Upscaler', 'image', 'sparkles', 'b', ['image'], 'Enlarge images 2x, 3x or 4x with smooth resampling.');
  t('image-resizer', 'Image Resizer', 'image', 'expand', 'b', ['image'], 'Resize by pixels or percentage with aspect ratio lock.');
  t('image-cropper', 'Image Cropper', 'image', 'crop', 'b', ['image'], 'Crop images freely or to a fixed aspect ratio.');
  t('image-converter', 'Image Converter', 'image', 'refresh', 'b', ['image'], 'Convert between JPG, PNG, WebP, BMP and more.');
  t('jpg-to-png', 'JPG to PNG', 'image', 'refresh', 'b', ['image'], 'Convert JPG photos to lossless PNG images.');
  t('png-to-jpg', 'PNG to JPG', 'image', 'refresh', 'b', ['image'], 'Turn PNG images into smaller JPG files.');
  t('webp-converter', 'WebP Converter', 'image', 'refresh', 'b', ['image'], 'Convert WebP images to JPG or PNG and back.');
  t('heic-to-jpg', 'HEIC to JPG', 'image', 'camera', 'b', ['image'], 'Convert iPhone HEIC photos to widely supported JPG.');
  t('svg-to-png', 'SVG to PNG', 'image', 'image', 'b', ['image'], 'Render SVG graphics as PNG images at any size.');
  t('image-to-pdf', 'Image to PDF', 'image', 'fileText', 'b', ['image'], 'Combine one or many images into a single PDF.');
  t('background-remover', 'Background Remover', 'image', 'eraser', 'a', ['image'], 'Remove image backgrounds using an AI model.');
  t('image-rotator', 'Image Rotator', 'image', 'rotate', 'b', ['image'], 'Rotate images by 90°, 180° or a custom angle.');
  t('image-flipper', 'Image Flipper', 'image', 'flip', 'b', ['image'], 'Flip images horizontally or vertically.');
  t('image-editor', 'Image Editor', 'image', 'edit', 'b', ['image'], 'Adjust colors, rotate, flip and add text to your images.');
  t('photo-enhancer', 'Photo Enhancer', 'image', 'sparkles', 'b', ['image'], 'Improve brightness, contrast, color and sharpness.');
  t('passport-photo-maker', 'Passport Photo Maker', 'image', 'user', 'b', ['image'], 'Make passport and ID photos in standard sizes.');
  t('bulk-image-compressor', 'Bulk Image Compressor', 'image', 'layers', 'b', ['image'], 'Compress many images at once and download a ZIP.');
  t('bulk-image-resizer', 'Bulk Image Resizer', 'image', 'layers', 'b', ['image'], 'Resize many images at once and download a ZIP.');
  t('image-metadata-viewer', 'Image Metadata Viewer', 'image', 'info', 'b', ['image'], 'View EXIF, camera and file details of an image.');
  t('exif-remover', 'EXIF Remover', 'image', 'shield', 'b', ['image'], 'Strip location and camera data from your photos.');
  t('favicon-generator', 'Favicon Generator', 'image', 'star', 'b', ['image'], 'Create favicon files in all common sizes.');
  t('image-color-picker', 'Image Color Picker', 'image', 'droplet', 'b', ['image'], 'Pick colors from an image and copy HEX or RGB codes.');
  t('image-dpi-checker', 'Image DPI Checker', 'image', 'search', 'b', ['image'], 'Check the DPI stored inside an image file.', [['other', 'Image DPI Checker']]);
  t('image-resolution-checker', 'Image Resolution Checker', 'image', 'search', 'b', ['image'], 'See width, height and megapixels of any image.', [['other', 'Image Resolution Checker']]);
  t('increase-image-size', 'Increase Image Size', 'image', 'expand', 'b', ['image'], 'Raise an image toward a target size in KB or MB.');

  /* PDF tools (23) */
  t('pdf-compressor', 'PDF Compressor', 'pdf', 'shrink', 'b', ['pdf'], 'Make PDF files smaller for sharing and uploading.');
  t('merge-pdf', 'Merge PDF', 'pdf', 'merge', 'b', ['pdf'], 'Combine multiple PDFs into one document.');
  t('split-pdf', 'Split PDF', 'pdf', 'columns', 'b', ['pdf'], 'Split a PDF by page range or into single pages.');
  t('pdf-to-jpg', 'PDF to JPG', 'pdf', 'image', 'b', ['pdf'], 'Turn every PDF page into a JPG image.');
  t('pdf-to-png', 'PDF to PNG', 'pdf', 'image', 'b', ['pdf'], 'Turn every PDF page into a PNG image.');
  t('jpg-to-pdf', 'JPG to PDF', 'pdf', 'fileText', 'b', ['image'], 'Convert JPG images into a PDF file.');
  t('png-to-pdf', 'PNG to PDF', 'pdf', 'fileText', 'b', ['image'], 'Convert PNG images into a PDF file.');
  t('word-to-pdf', 'Word to PDF', 'pdf', 'fileText', 's', ['word'], 'Convert Word documents (DOC, DOCX) to PDF.', [['converter', 'DOCX to PDF']]);
  t('pdf-to-word', 'PDF to Word', 'pdf', 'fileText', 's', ['pdf'], 'Convert PDF files into editable Word documents.');
  t('excel-to-pdf', 'Excel to PDF', 'pdf', 'fileText', 's', ['excel'], 'Convert Excel spreadsheets to PDF.', [['converter', 'XLSX to PDF']]);
  t('ppt-to-pdf', 'PPT to PDF', 'pdf', 'fileText', 's', ['ppt'], 'Convert PowerPoint presentations to PDF.', [['converter', 'PPTX to PDF']]);
  t('pdf-to-text', 'PDF to Text', 'pdf', 'type', 'b', ['pdf'], 'Extract plain text from a PDF.');
  t('text-to-pdf', 'Text to PDF', 'pdf', 'type', 'b', ['text'], 'Turn typed or uploaded text into a PDF.', [['converter', 'TXT to PDF']]);
  t('rotate-pdf', 'Rotate PDF', 'pdf', 'rotate', 'b', ['pdf'], 'Rotate selected or all pages of a PDF.');
  t('delete-pdf-pages', 'Delete PDF Pages', 'pdf', 'trash', 'b', ['pdf'], 'Remove unwanted pages from a PDF.');
  t('extract-pdf-pages', 'Extract PDF Pages', 'pdf', 'scissors', 'b', ['pdf'], 'Pull selected pages into a new PDF.');
  t('reorder-pdf-pages', 'Reorder PDF Pages', 'pdf', 'move', 'b', ['pdf'], 'Drag pages into a new order.');
  t('protect-pdf', 'Protect PDF', 'pdf', 'lock', 's', ['pdf'], 'Add a password to a PDF.');
  t('unlock-pdf', 'Unlock PDF', 'pdf', 'unlock', 's', ['pdf'], 'Remove a PDF password you already know.');
  t('add-watermark-to-pdf', 'Add Watermark', 'pdf', 'droplet', 'b', ['pdf'], 'Stamp a text or image watermark on PDF pages.');
  t('pdf-page-numbers', 'PDF Page Numbers', 'pdf', 'hash', 'b', ['pdf'], 'Add page numbers to a PDF.');
  t('sign-pdf', 'Sign PDF', 'pdf', 'edit', 'b', ['pdf'], 'Draw or type a signature and place it on a PDF.');
  t('pdf-editor', 'PDF Editor', 'pdf', 'edit', 'b', ['pdf'], 'Add text, shapes and images to a PDF.');

  /* File converters (12 own pages + 4 shared listings above) */
  t('any-file-to-png', 'Any File to PNG', 'converter', 'image', 'b', ['image', 'pdf'], 'Convert images and PDF pages to PNG.');
  t('any-file-to-jpg', 'Any File to JPG', 'converter', 'image', 'b', ['image', 'pdf'], 'Convert images and PDF pages to JPG.');
  t('png-to-webp', 'PNG to WebP', 'converter', 'refresh', 'b', ['image'], 'Convert PNG images to compact WebP.');
  t('jpg-to-webp', 'JPG to WebP', 'converter', 'refresh', 'b', ['image'], 'Convert JPG images to compact WebP.');
  t('webp-to-jpg', 'WebP to JPG', 'converter', 'refresh', 'b', ['image'], 'Convert WebP images to widely supported JPG.');
  t('html-to-pdf', 'HTML to PDF', 'converter', 'code', 'b', ['html'], 'Turn an HTML file or pasted code into a PDF.');
  t('svg-converter', 'SVG Converter', 'converter', 'image', 'b', ['image'], 'Convert SVG to PNG, JPG or WebP.');
  t('heic-converter', 'HEIC Converter', 'converter', 'camera', 'b', ['image'], 'Convert HEIC photos to JPG, PNG or WebP.');
  t('tiff-converter', 'TIFF Converter', 'converter', 'refresh', 'b', ['image'], 'Convert TIFF images to JPG, PNG or WebP.');
  t('bmp-converter', 'BMP Converter', 'converter', 'refresh', 'b', ['image'], 'Convert BMP images to JPG, PNG or WebP.');
  t('gif-to-png', 'GIF to PNG', 'converter', 'refresh', 'b', ['image'], 'Convert GIF images to PNG (first frame).');
  t('gif-to-jpg', 'GIF to JPG', 'converter', 'refresh', 'b', ['image'], 'Convert GIF images to JPG (first frame).');

  /* File management (10) */
  t('create-zip', 'Create ZIP', 'files', 'archive', 'b', ['any'], 'Pack many files into one ZIP archive.');
  t('zip-extractor', 'ZIP Extractor', 'files', 'archive', 'b', ['zip'], 'Safely open a ZIP and download its files.');
  t('file-merger', 'File Merger', 'files', 'merge', 'b', ['any'], 'Join PDFs, text files or split parts into one file.');
  t('file-splitter', 'File Splitter', 'files', 'columns', 'b', ['any'], 'Split a large file into smaller parts.');
  t('bulk-file-converter', 'Bulk File Converter', 'files', 'layers', 'b', ['image'], 'Convert many files to another format in one go.');
  t('multiple-file-downloader', 'Multiple File Downloader', 'files', 'download', 'b', ['any'], 'Download several selected files in one go.');
  t('file-size-checker', 'File Size Checker', 'files', 'drive', 'b', ['any'], 'See the exact size of any file.');
  t('file-type-detector', 'File Type Detector', 'files', 'search', 'b', ['any'], 'Detect a file’s real type from its contents.');
  t('file-renamer', 'File Renamer', 'files', 'list', 'b', ['any'], 'Rename many files with patterns, then download.');
  t('file-previewer', 'File Previewer', 'files', 'eye', 'b', ['any'], 'Preview images, PDFs and text without uploading.');

  /* Other useful tools (8 own pages + 2 shared listings above) */
  t('qr-code-generator', 'QR Code Generator', 'other', 'qr', 'b', [], 'Create QR codes for links, text, Wi-Fi and more.');
  t('barcode-generator', 'Barcode Generator', 'other', 'barcode', 'b', [], 'Generate common barcode formats as images.');
  t('word-counter', 'Word Counter', 'other', 'type', 'b', ['text'], 'Count words, sentences and reading time.');
  t('character-counter', 'Character Counter', 'other', 'hash', 'b', ['text'], 'Count characters with and without spaces.');
  t('text-formatter', 'Text Formatter', 'other', 'list', 'b', ['text'], 'Change case, clean spacing and tidy text.');
  t('color-picker', 'Color Picker', 'other', 'droplet', 'b', [], 'Choose colors and copy HEX, RGB or HSL codes.');
  t('screenshot-to-pdf', 'Screenshot to PDF', 'other', 'monitor', 'b', ['image'], 'Turn screenshots into a tidy PDF.');
  t('pdf-to-images', 'PDF to Images', 'other', 'image', 'b', ['pdf'], 'Export PDF pages as JPG or PNG images.');

  var ENGINE = {
    b: null,
    s: { tag: 'Needs server', title: 'This tool needs server-side processing.' },
    a: { tag: 'AI model', title: 'This tool needs an AI model or external service.' }
  };
  var POPULAR = ['image-compressor', 'merge-pdf', 'image-to-pdf', 'pdf-compressor', 'image-resizer', 'image-converter', 'split-pdf', 'create-zip', 'background-remover', 'word-to-pdf', 'image-cropper', 'qr-code-generator'];

  var BY = {};
  T.forEach(function (x, i) { x.i = i; BY[x.slug] = x; });

  /* ---------- Lookups ---------- */
  API.list = function () { return T.slice(); };
  API.cats = CATS;
  API.cat = function (id) { return CAT[id]; };
  API.get = function (slug) { return BY[slug]; };
  API.href = function (tool) { return FP.url('html/' + tool.slug + '.html'); };
  API.popular = POPULAR;

  function inCat(id) {
    var out = [];
    T.forEach(function (x) { if (x.cat === id) out.push({ tool: x, label: x.name }); });
    T.forEach(function (x) { x.also.forEach(function (a) { if (a[0] === id) out.push({ tool: x, label: a[1] }); }); });
    return out;
  }
  API.inCat = inCat;

  /* ---------- Search ---------- */
  var SYN = { photo: 'image', picture: 'image', pic: 'image', jpeg: 'jpg', shrink: 'compress', reduce: 'compress', smaller: 'compress', combine: 'merge', join: 'merge', unzip: 'zip', docx: 'word', doc: 'word', xlsx: 'excel', xls: 'excel', pptx: 'ppt', powerpoint: 'ppt', slides: 'ppt', password: 'protect', qrcode: 'qr' };
  var INDEX = null;
  function index() {
    if (INDEX) return INDEX;
    INDEX = [];
    T.forEach(function (x) {
      var base = x.slug.replace(/-/g, ' ') + ' ' + x.desc + ' ' + CAT[x.cat].name;
      INDEX.push({ tool: x, name: x.name, hay: (x.name + ' ' + base).toLowerCase() });
      x.also.forEach(function (a) { INDEX.push({ tool: x, name: a[1], hay: (a[1] + ' ' + base).toLowerCase() }); });
    });
    return INDEX;
  }
  function stem(w) { return w.length >= 6 ? w.slice(0, 5) : w; }

  API.search = function (q) {
    var toks = String(q || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(function (w) { return stem(SYN[w] || w); });
    if (!toks.length) return [];
    var best = {};
    index().forEach(function (e) {
      var nm = e.name.toLowerCase(), score = 0, ok = true;
      for (var i = 0; i < toks.length; i++) {
        var w = toks[i];
        if (nm.indexOf(w) === 0) score += 5;
        else if (nm.indexOf(' ' + w) > -1) score += 4;
        else if (nm.indexOf(w) > -1) score += 3;
        else if (e.hay.indexOf(w) > -1) score += 1;
        else { ok = false; break; }
      }
      if (ok && (!best[e.tool.slug] || best[e.tool.slug].score < score)) {
        best[e.tool.slug] = { tool: e.tool, label: e.name, score: score };
      }
    });
    return Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return b.score - a.score || a.tool.i - b.tool.i; });
  };

  /* ---------- Related, suggestions, recent ---------- */
  API.related = function (slug, n) {
    var me = BY[slug];
    if (!me) return [];
    var words = me.slug.split('-').filter(function (w) { return w.length > 2; });
    return T.filter(function (x) { return x.slug !== slug; }).map(function (x) {
      var s = x.cat === me.cat ? 3 : 0;
      x.slug.split('-').forEach(function (w) { if (words.indexOf(w) > -1) s += 2; });
      return { x: x, s: s };
    }).sort(function (a, b) { return b.s - a.s || a.x.i - b.x.i; }).slice(0, n || 6).map(function (o) { return o.x; });
  };

  API.suggestFor = function (files) {
    var kinds = files.map(function (f) { return FP.fileKind(f.name); });
    function rank(x) { var p = POPULAR.indexOf(x.slug); return p === -1 ? 99 : p; }
    return T.filter(function (x) {
      return x.acc.length && kinds.every(function (k) { return x.acc.indexOf('any') > -1 || x.acc.indexOf(k) > -1; });
    }).sort(function (a, b) { return rank(a) - rank(b) || a.i - b.i; }).slice(0, 10);
  };

  API.recent = {
    get: function () {
      var r = FP.storage.get('recent', []);
      return Array.isArray(r) ? r.filter(function (s) { return BY[s]; }) : [];
    },
    add: function (slug) {
      if (!BY[slug]) return;
      var r = API.recent.get().filter(function (s) { return s !== slug; });
      r.unshift(slug);
      FP.storage.set('recent', r.slice(0, 8));
    },
    clear: function () { FP.storage.remove('recent'); }
  };

  /* ---------- Renderers ---------- */
  function toolCard(tool, label) {
    var eng = ENGINE[tool.engine];
    return '<a class="tool-card" href="' + FP.esc(API.href(tool)) + '">' +
      (eng ? '<span class="tag" title="' + FP.esc(eng.title) + '">' + FP.esc(eng.tag) + '</span>' : '') +
      '<span class="tool-icon">' + FP.icon(tool.icon, 24) + '</span>' +
      '<h3>' + FP.esc(label || tool.name) + '</h3>' +
      '<p>' + FP.esc(tool.desc) + '</p>' +
      '<span class="tool-open">Open Tool ' + FP.icon('arrowRight', 16) + '</span></a>';
  }
  API.card = toolCard;

  function cardsHTML(entries) {
    return entries.map(function (e) { return toolCard(e.tool, e.label); }).join('');
  }

  var R = {
    popular: function (el) {
      var lim = +el.getAttribute('data-limit') || 8;
      el.innerHTML = POPULAR.slice(0, lim).map(function (s) { return toolCard(BY[s]); }).join('');
    },
    chips: function (el) {
      var lim = +el.getAttribute('data-limit') || 6;
      el.innerHTML = POPULAR.slice(0, lim).map(function (s) {
        var x = BY[s];
        return '<a class="chip" href="' + FP.esc(API.href(x)) + '">' + FP.icon(x.icon, 16) + FP.esc(x.name) + '</a>';
      }).join('');
    },
    category: function (el) {
      var lim = +el.getAttribute('data-limit') || 999;
      el.innerHTML = cardsHTML(inCat(el.getAttribute('data-cat')).slice(0, lim));
    },
    'category-section': function (el) {
      var c = CAT[el.getAttribute('data-cat')];
      if (!c) return;
      var lim = +el.getAttribute('data-limit') || 6, all = inCat(c.id);
      el.innerHTML = '<div class="section-head"><div class="cat-title"><span class="tool-icon lg">' + FP.icon(c.icon, 28) + '</span><div><h2>' + FP.esc(c.name) + '</h2><p>' + FP.esc(c.blurb) + '</p></div></div>' +
        '<a class="link-more" href="' + FP.esc(FP.url(c.page)) + '">View All (' + all.length + ') ' + FP.icon('arrowRight', 16) + '</a></div>' +
        '<div class="grid grid-auto">' + cardsHTML(all.slice(0, lim)) + '</div>';
    },
    'cat-tiles': function (el) {
      el.innerHTML = CATS.slice(0, 4).map(function (c) {
        return '<a class="cat-tile" href="' + FP.esc(FP.url(c.page)) + '"><span class="tool-icon">' + FP.icon(c.icon, 24) + '</span><span><strong>' + FP.esc(c.name) + '</strong><small>' + inCat(c.id).length + ' tools</small></span></a>';
      }).join('');
    },
    recent: function (el) {
      var r = API.recent.get();
      var clr = doc.querySelector('[data-fp-clear-recent]');
      if (clr) clr.hidden = !r.length;
      if (!r.length) {
        el.innerHTML = '<div class="empty">' + FP.icon('clock', 32) + '<p>No recent tools yet. Open any tool and it will show up here.</p></div>';
        return;
      }
      el.innerHTML = '<div class="mini-list">' + r.map(function (s) {
        var x = BY[s];
        return '<a class="mini-tool" href="' + FP.esc(API.href(x)) + '"><span class="tool-icon sm">' + FP.icon(x.icon, 18) + '</span><span>' + FP.esc(x.name) + '</span></a>';
      }).join('') + '</div>';
    },
    related: function (el) {
      var slug = el.getAttribute('data-tool') || doc.body.getAttribute('data-tool');
      var lim = +el.getAttribute('data-limit') || 6;
      el.innerHTML = API.related(slug, lim).map(function (x) { return toolCard(x); }).join('');
    },
    'all-tools': function (el) {
      var cur = doc.body.getAttribute('data-tool') || '';
      var cols = CATS.map(function (c) {
        var entries = inCat(c.id);
        var items = entries.map(function (e) {
          return '<li><a class="panel-link" href="' + FP.esc(API.href(e.tool)) + '"' + (e.tool.slug === cur ? ' aria-current="page"' : '') + '>' + FP.icon(e.tool.icon, 16) + '<span>' + FP.esc(e.label) + '</span></a></li>';
        }).join('');
        return '<div class="panel-col" id="cat-' + c.id + '"><h3>' + FP.icon(c.icon, 20) + FP.esc(c.name) + '<span class="count">' + entries.length + '</span></h3><ul>' + items + '</ul></div>';
      }).join('');
      el.innerHTML = '<section class="panel" aria-labelledby="allt-title">' +
        '<div class="panel-head"><div><h2 id="allt-title">All Tools</h2><p>Every FotoPerfecta tool in one place. Jump to any of them from any page.</p></div>' +
        '<div class="panel-filter"><label class="sr-only" for="allt-filter">Filter tools</label><input class="input" id="allt-filter" type="search" placeholder="Filter tools..." data-fp-filter autocomplete="off"></div></div>' +
        '<div class="panel-cols">' + cols + '</div><p class="panel-empty" hidden>No tools match your filter.</p></section>';
      bindFilter(el);
    }
  };

  function bindFilter(root) {
    var input = root.querySelector('[data-fp-filter]'), empty = root.querySelector('.panel-empty');
    if (!input) return;
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase(), any = false;
      Array.prototype.forEach.call(root.querySelectorAll('.panel-col'), function (col) {
        var vis = 0;
        Array.prototype.forEach.call(col.querySelectorAll('li'), function (li) {
          var m = !q || li.textContent.toLowerCase().indexOf(q) > -1;
          li.hidden = !m;
          if (m) vis++;
        });
        col.hidden = !vis;
        if (vis) any = true;
      });
      empty.hidden = any;
    });
  }

  /* ---------- Search box (combobox) ---------- */
  function bindSearch(form) {
    if (form.getAttribute('data-bound')) return;
    form.setAttribute('data-bound', '1');
    var input = form.querySelector('input'), box = form.querySelector('.search-results');
    var results = [], active = -1;

    function setActive(i) {
      var nodes = box.querySelectorAll('.search-item');
      Array.prototype.forEach.call(nodes, function (n, k) { n.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
      active = i;
      if (i >= 0 && nodes[i]) {
        input.setAttribute('aria-activedescendant', nodes[i].id);
        nodes[i].scrollIntoView({ block: 'nearest' });
      } else { input.removeAttribute('aria-activedescendant'); }
    }
    function close() { box.hidden = true; input.setAttribute('aria-expanded', 'false'); setActive(-1); }
    function update() {
      var q = input.value.trim();
      if (!q) { results = []; close(); return; }
      results = API.search(q).slice(0, 8);
      if (!results.length) {
        box.innerHTML = '<div class="search-empty">No tools found for “' + FP.esc(q) + '”. Try words like compress, merge or convert.</div>';
      } else {
        box.innerHTML = results.map(function (r, i) {
          return '<a class="search-item" role="option" id="' + box.id + '-' + i + '" aria-selected="false" href="' + FP.esc(API.href(r.tool)) + '">' +
            '<span class="tool-icon sm">' + FP.icon(r.tool.icon, 18) + '</span><span><strong>' + FP.esc(r.label) + '</strong><br><small>' + FP.esc(CAT[r.tool.cat].name) + '</small></span></a>';
        }).join('');
      }
      active = -1;
      box.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }

    input.addEventListener('input', update);
    input.addEventListener('focus', function () { if (input.value.trim()) update(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && box.hidden && input.value.trim()) update();
      var n = box.querySelectorAll('.search-item').length;
      if (e.key === 'ArrowDown' && n) { e.preventDefault(); setActive((active + 1) % n); }
      else if (e.key === 'ArrowUp' && n) { e.preventDefault(); setActive((active - 1 + n) % n); }
      else if (e.key === 'Escape') { close(); }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (box.hidden) update();
      var pick = results[active >= 0 ? active : 0];
      if (pick) global.location.href = API.href(pick.tool);
    });
    doc.addEventListener('click', function (e) { if (!form.contains(e.target)) close(); });
  }

  /* ---------- Render orchestration ---------- */
  API.renderOne = function (el) {
    var fn = R[el.getAttribute('data-fp-render')];
    if (fn) fn(el);
  };

  API.render = function (root) {
    root = root || doc;
    var els = [];
    if (root.getAttribute && root.getAttribute('data-fp-render')) els.push(root);
    Array.prototype.forEach.call(root.querySelectorAll('[data-fp-render]'), function (e) { els.push(e); });
    els.forEach(API.renderOne);
    Array.prototype.forEach.call(root.querySelectorAll('[data-fp-search]'), bindSearch);
    FP.hydrateIcons(root);
  };
})(window, document);