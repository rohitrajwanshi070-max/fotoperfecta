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