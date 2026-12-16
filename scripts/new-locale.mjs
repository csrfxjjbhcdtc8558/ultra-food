#!/usr/bin/env node
/**
 * Adds a language by copying the default translation file.
 *
 *   npm run add-locale -- fr
 *
 * Nothing else in the codebase lists the languages: the new file's _meta
 * carries the code, direction and BCP47 tag, and the app picks it up on the
 * next request. Fill in the strings and it is live.
 */
import fs from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "src", "i18n", "messages");
const code = process.argv[2];

if (!code || !/^[a-z]{2,3}(-[A-Za-z]{2,8})?$/.test(code)) {
  console.error("Usage: npm run add-locale -- <locale-code>   e.g. fr, pt-BR");
  process.exit(1);
}

const files = fs.readdirSync(DIR).filter((file) => file.endsWith(".json"));
const bundles = files.map((file) => ({
  file,
  data: JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")),
}));
const source = bundles.find((bundle) => bundle.data._meta?.isDefault) ?? bundles[0];

if (!source) {
  console.error("No translation file to copy from.");
  process.exit(1);
}

const target = path.join(DIR, `${code}.json`);
if (fs.existsSync(target)) {
  console.error(`${code}.json already exists.`);
  process.exit(1);
}

const next = structuredClone(source.data);
next._meta = {
  code,
  nativeName: code,
  englishName: code,
  bcp47: code,
  // Arabic, Urdu, Hebrew, Persian and Farsi-family scripts are RTL. Override
  // this by hand for anything unusual.
  dir: /^(ar|ur|he|fa|yi|dv|ps|sd|ug)/.test(code) ? "rtl" : "ltr",
  isDefault: false,
};

fs.writeFileSync(target, `${JSON.stringify(next, null, 2)}\n`, "utf8");
console.log(`Created src/i18n/messages/${code}.json — translate it and the language is live.`);
