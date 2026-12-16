#!/usr/bin/env node
/*
 * RDCA data guard — validates phone numbers and website URLs in site-data.js
 * so a malformed value (e.g. a mobile with extra trailing digits, or a website
 * missing its domain) can never ship. Run before every deploy:
 *
 *     node validate-data.mjs
 *
 * Exits 0 when everything is valid, 1 (listing each problem) otherwise, so it
 * can gate a commit/deploy. No dependencies — plain Node.
 *
 * This is portable: any SportsWeb club site whose content lives in a
 * window.RDCA_DATA (or similar) clubs[] array can reuse it by pointing DATA_FILE
 * at its own data file.
 */
import { readFileSync } from "node:fs";

const DATA_FILE = "site-data.js";

// --- load the data file (it assigns window.RDCA_DATA) ---
const src = readFileSync(new URL(DATA_FILE, import.meta.url), "utf8");
const window = {};
// eslint-disable-next-line no-eval
eval(src);
const DATA = window.RDCA_DATA || {};
const clubs = DATA.clubs || [];

const digits = (s) => String(s == null ? "" : s).replace(/[^0-9]/g, "");

// Australian phone rules. Accepts:
//  - blank / "N/A"            (no number on file)
//  - 04xxxxxxxx               mobile (10 digits)
//  - 0[2378]xxxxxxxx          full landline incl. area code (10 digits)
//  - [2-9]xxxxxxx             Melbourne local landline, area code dropped (8 digits) — house style
//  - 1300/1800 xxxxxx         (10 digits)
//  - 13xxxx                   (6 digits)
function phoneProblem(v) {
  const raw = String(v == null ? "" : v).trim();
  if (raw === "" || /^n\/?a$/i.test(raw)) return null; // no number is allowed
  const d = digits(raw);
  if (/^04\d{8}$/.test(d)) return null;
  if (/^0[2378]\d{8}$/.test(d)) return null;
  if (/^[2-9]\d{7}$/.test(d)) return null;
  if (/^1[38]00\d{6}$/.test(d)) return null;
  if (/^13\d{4}$/.test(d)) return null;
  return `not a valid AU phone number (${d.length} digits)`;
}

// Website rule: absolute http(s) URL with a real host (a dot + TLD, no spaces).
function urlProblem(v) {
  if (v === undefined || v === null || String(v).trim() === "") return null; // optional
  const u = String(v).trim();
  if (!/^https?:\/\//i.test(u)) return "missing http(s):// scheme";
  let host;
  try {
    host = new URL(u).hostname;
  } catch {
    return "not a parseable URL";
  }
  if (!/\./.test(host)) return "host has no domain/TLD (e.g. a typo)";
  if (/\.$/.test(host)) return "host ends with a dot";
  if (/\s/.test(host)) return "host contains whitespace";
  return null;
}

const problems = [];

for (const c of clubs) {
  const who = c.key || c.name || "(unknown club)";

  // every phone-bearing field on a club
  const phones = [
    ["phone", c.phone],
    ["seniors.phone", c.seniors && c.seniors.phone],
    ["juniors.phone", c.juniors && c.juniors.phone],
    ["contact.phone", c.contact && c.contact.phone],
  ];
  (c.contacts || []).forEach((m, i) =>
    phones.push([`contacts[${i}].phone (${m.role || "contact"})`, m && m.phone])
  );

  for (const [field, val] of phones) {
    if (val === undefined) continue;
    const p = phoneProblem(val);
    if (p) problems.push(`${who}: ${field} = "${val}" — ${p}`);
  }

  const up = urlProblem(c.site);
  if (up) problems.push(`${who}: site = "${c.site}" — ${up}`);
}

if (problems.length) {
  console.error(`✗ data guard: ${problems.length} problem(s) in ${DATA_FILE}:`);
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}

console.log(
  `✓ data guard: ${clubs.length} clubs — all phone numbers and website URLs valid.`
);
