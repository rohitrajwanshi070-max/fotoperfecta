# FotoPerfecta

**Free Tools. Perfect Results.**
A free all-in-one website for image, PDF, converter and file-management tools, built with HTML5, CSS3 and vanilla JavaScript (ES6+).

> Local development only. Nothing in this project has been deployed or connected to Netlify or any live website.

## Status

Delivered so far: project structure, universal stylesheet, shared header/footer/All Tools system, homepage, upload component, consent banner, ad areas, SEO helpers, tool listing pages, 404, sitemap and robots.
Not finished yet: the 79 individual tool pages and the tool logic. Their files exist but are still empty. Nothing is marked complete until it has been tested.

## Run it on your computer

1. Open the FOTOPERFECTA folder in VS Code.
2. Install the "Live Server" extension, right-click `index.html` and choose "Open with Live Server".
3. Open `404.html` through Live Server too (it uses paths that start with `/`).

## Folder structure

    FOTOPERFECTA/
      index.html          homepage
      404.html            "page not found" page
      sitemap.xml  robots.txt  README.md
      css/style.css       the ONLY stylesheet
      javascript/         one module per job (utils, tools, navigation, upload, consent, ads, seo, ...)
      html/               site pages and one page per tool
      assets/             images, icons, logo

## Rules of this project

- Exactly one CSS file: `css/style.css`. No `<style>` tags or `style=""` attributes in HTML.
- No JavaScript written inside HTML files. Pages only load files from `javascript/`.
- Every page uses the same header, footer and All Tools panel. They are drawn by JavaScript from one source.
- Every tool has its own page. Tools that cannot run in a browser are labelled "Needs server" or "AI model".
- Nothing is shown as working until it works.

## Settings you control

- `javascript/utils.js`: site address (`siteUrl`), file size and count limits, cloud-storage switches.
- `javascript/ads.js`: `enabled` (keep `false` until AdSense approves the site) and the numeric ad-unit IDs.
- `javascript/tools.js`: the list of all tools (names, descriptions, icons, categories).

## Adding or renaming a tool

1. Edit its line in `javascript/tools.js`.
2. Create or update its page in `html/`.
3. Add or update its address in `sitemap.xml`.

## Privacy and ads

- Browser-based tools keep files on the visitor's device.
- Local storage is used only for the theme, recently used tools and the privacy choice.
- Ads are requested only after approval, a configured ad unit and the visitor's acceptance.
- Before relying on AdSense for visitors in the EEA, UK or Switzerland, set up Google's certified consent message in AdSense.
- Later, AdSense may ask for an `ads.txt` file in the project root.

## Before going live (not done yet)

- Test every page and tool, then produce the final feature checklist.
- Submit `sitemap.xml` to Google Search Console only after deployment.
- Get explicit approval before any deployment.

## Third-party software

- **heic-to 1.6.7** (https://github.com/hoppergee/heic-to), licence LGPL-3.0, contains libheif. It is used only by the HEIC tools to read HEIC photos in the browser.
  - File: `javascript/vendor/heic-to-1.6.7.js` (unmodified copy, 3,228,942 bytes).
  - SHA-384: `7f48f9ea2ffce53dbe6d9f58e6c49ac3b96fc4722612bdcbba77009b6b4d91fbc97617dc3413e3ec44bffd05af5c2602`
  - To update it: download the new version into the same folder, check its checksum, then change `IT.HEIC_SRC` in `javascript/image-tools.js`.
  - Keep this notice if you share or publish the site.


- **UTIF.js 4.1.0** (from the `utif2` package, https://github.com/photopea/UTIF.js), licence MIT. It is used only by the TIFF Converter to read TIFF files in the browser.
  - File: `javascript/vendor/UTIF-4.1.0.js` (unmodified copy, 95,737 bytes).
  - SHA-384: `dce9032ef6a728fe0710ad64666cc5030d6c3f8e3dee80579ff4f44dd3ca09615bb0abcf879559d6f41c8b2aeffc45db`
- **pako 1.0.11** (https://github.com/nodeca/pako), licence MIT and Zlib. Only the inflate build is used, so UTIF can read ZIP-compressed TIFFs.
  - File: `javascript/vendor/pako_inflate-1.0.11.min.js` (unmodified copy, 22,682 bytes).
  - SHA-384: `79510071e3579b89d793bed3a09144e58c9de7488ea9dc17c1e7c8df9b07feba9e493c3df7e0e14ede02cd6654fb1073`
  - The two files are loaded in this order (pako first), and the paths are set in `IT.TIFF_LIBS` in `javascript/image-tools.js`.