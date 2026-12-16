#!/usr/bin/env node
/**
 * GitHub Pages needs three things that a Next static export does not produce:
 *
 *  - out/.nojekyll, or Pages runs Jekyll and drops the _next/ directory;
 *  - out/index.html, because every route lives under a locale and there is no
 *    root page to export. This file does the language negotiation the server
 *    used to do, in the browser, from navigator.languages;
 *  - hreflang alternates, so a crawler sees the language split.
 */
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "out");
const MESSAGES = path.join(process.cwd(), "src", "i18n", "messages");
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

if (!fs.existsSync(OUT)) {
  console.error("out/ not found — run next build first.");
  process.exit(1);
}

const locales = fs
  .readdirSync(MESSAGES)
  .filter((file) => file.endsWith(".json"))
  .map((file) => {
    const data = JSON.parse(fs.readFileSync(path.join(MESSAGES, file), "utf8"));
    return { code: file.replace(/\.json$/, ""), bcp47: data._meta?.bcp47 ?? file, isDefault: data._meta?.isDefault === true };
  });

const fallback = (locales.find((locale) => locale.isDefault) ?? locales[0])?.code ?? "en";
const codes = locales.map((locale) => locale.code);

const alternates = locales
  .map((locale) => `    <link rel="alternate" hreflang="${locale.bcp47}" href="${basePath}/${locale.code}/">`)
  .join("\n");

const html = `<!doctype html>
<html lang="${fallback}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Ultra Food</title>
${alternates}
    <link rel="alternate" hreflang="x-default" href="${basePath}/${fallback}/">
    <meta http-equiv="refresh" content="0;url=${basePath}/${fallback}/">
    <script>
      // Same order the server used: the device's languages first, then the
      // default. Kept inline so there is no flash of the wrong language.
      (function () {
        var supported = ${JSON.stringify(codes)};
        var base = ${JSON.stringify(basePath)};
        var fallback = ${JSON.stringify(fallback)};
        var tags = navigator.languages || [navigator.language || ""];
        var pick = null;
        for (var i = 0; i < tags.length && !pick; i++) {
          var tag = String(tags[i] || "").toLowerCase();
          if (supported.indexOf(tag) !== -1) { pick = tag; break; }
          var primary = tag.split("-")[0];
          if (supported.indexOf(primary) !== -1) { pick = primary; }
        }
        location.replace(base + "/" + (pick || fallback) + "/");
      })();
    </script>
  </head>
  <body>
    <p><a href="${basePath}/${fallback}/">Ultra Food</a></p>
  </body>
</html>
`;

fs.writeFileSync(path.join(OUT, "index.html"), html, "utf8");
fs.writeFileSync(path.join(OUT, ".nojekyll"), "", "utf8");

if (!fs.existsSync(path.join(OUT, "404.html"))) {
  console.warn("warning: out/404.html was not generated");
}

console.log(`postbuild: out/index.html -> ${fallback}, .nojekyll written, locales: ${codes.join(", ")}`);
