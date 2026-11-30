# fotoperfecta
my foto croping web repo


## Security headers and Google AdSense

The `_headers` file keeps browser security headers such as MIME sniffing protection, frame restrictions, referrer policy, and permissions policy. A restrictive static Content Security Policy was intentionally removed because it allowed only same-origin scripts and could block the Google AdSense loader already included on the pages.

Google's current AdSense guidance recommends a nonce-based strict CSP when a publisher chooses to use CSP. This static site does not currently generate a fresh per-response nonce, so do not reintroduce a restrictive CSP without implementing and testing a nonce-based setup. Review Google's current [AdSense CSP integration guidance](https://support.google.com/adsense/answer/16283098) before changing this configuration.
