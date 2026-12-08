// Entry program for boost-x-daily-20261208-2000 (Node 22, standard library only).
//
// The entry is the set of X posts named in POSTS.json. This program treats
// that manifest as untrusted input: it walks every address character by
// character, decodes each snowflake id back to its creation instant, and
// refuses anything that is not a bare https://x.com/<handle>/status/<id>
// address for one single account, listed in chronological order. Only a
// manifest that survives every gate is copied, byte for byte, into the
// output directory; any defect exits non-zero with the reason on stderr.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ACCEPTED_HOSTS = ["x.com", "www.x.com", "twitter.com", "www.twitter.com"];
const RESERVED_SEGMENTS = [
  "home", "explore", "notifications", "messages", "search", "settings",
  "i", "web", "compose", "login", "signup",
];
// Snowflake layout: milliseconds since 2010-11-04T01:42:54.657Z occupy the
// bits above bit 22. A genuine post id must decode into 2020..2035; fixed
// bounds keep the verdict independent of the machine clock.
const SNOWFLAKE_EPOCH = 1288834974657n;
const WINDOW_START = 1577836800000n; // 2020-01-01T00:00:00Z
const WINDOW_END = 2051222400000n; // 2035-01-01T00:00:00Z

function reject(reason) {
  process.stderr.write(`POSTS.json rejected: ${reason}\n`);
  process.exit(1);
}

function isHandleChar(ch) {
  return (
    (ch >= "a" && ch <= "z") ||
    (ch >= "A" && ch <= "Z") ||
    (ch >= "0" && ch <= "9") ||
    ch === "_"
  );
}

function checkHandle(handle, where) {
  if (handle.length < 1 || handle.length > 15) {
    reject(`${where} handle length ${handle.length} is outside 1..15`);
  }
  let sawAlphanumeric = false;
  for (const ch of handle) {
    if (!isHandleChar(ch)) reject(`${where} handle has illegal character "${ch}"`);
    if (ch !== "_") sawAlphanumeric = true;
  }
  if (!sawAlphanumeric) reject(`${where} handle is all underscores`);
  if (RESERVED_SEGMENTS.includes(handle.toLowerCase())) {
    reject(`${where} handle "${handle}" is a reserved X path word`);
  }
}

function checkId(idText, where) {
  if (idText.length === 0) reject(`${where} id is empty`);
  for (const ch of idText) {
    if (ch < "0" || ch > "9") reject(`${where} id is not numeric: ${idText}`);
  }
  const id = BigInt(idText);
  if (id.toString() !== idText) reject(`${where} id is not canonical: ${idText}`);
  const createdMs = (id >> 22n) + SNOWFLAKE_EPOCH;
  if (createdMs < WINDOW_START || createdMs > WINDOW_END) {
    reject(`${where} id decodes outside the plausible post window: ${idText}`);
  }
  return id;
}

function parseAddress(raw, slot) {
  const where = `posts[${slot}]`;
  if (typeof raw !== "string") reject(`${where} must be a string`);
  if (raw.trim() !== raw || raw === "") reject(`${where} is blank or padded`);
  let url;
  try {
    url = new URL(raw);
  } catch {
    reject(`${where} is not a URL: ${raw}`);
  }
  if (url.protocol !== "https:") reject(`${where} must use https`);
  if (!ACCEPTED_HOSTS.includes(url.hostname)) {
    reject(`${where} host is not X: ${url.hostname}`);
  }
  if (url.search !== "" || url.hash !== "") {
    reject(`${where} must be a bare post address, without query or fragment`);
  }
  const segments = url.pathname.split("/").filter((part) => part !== "");
  if (segments.length !== 3 || segments[1] !== "status") {
    reject(`${where} path is not /<handle>/status/<id>`);
  }
  checkHandle(segments[0], where);
  const id = checkId(segments[2], where);
  // Canonical-form gate: the URL parser silently normalizes several
  // spellings (uppercase host, explicit default port, dot segments,
  // trailing slash, alternate X hosts). Rebuild the one accepted spelling
  // from the parsed segments and require the raw text to match it exactly.
  const canonical = `https://x.com/${segments[0]}/status/${segments[2]}`;
  if (raw !== canonical) {
    reject(`${where} is not in canonical form (expected ${canonical}): ${raw}`);
  }
  return { handle: segments[0].toLowerCase(), id };
}

function loadManifest(file) {
  let raw;
  try {
    raw = readFileSync(file);
  } catch (err) {
    reject(`cannot read ${file} (${err.code ?? err.message})`);
  }
  let data;
  try {
    data = JSON.parse(raw.toString("utf8"));
  } catch {
    reject("POSTS.json is not valid JSON");
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    reject("POSTS.json must contain a JSON object");
  }
  if (!Array.isArray(data.posts)) reject('POSTS.json needs a "posts" array');
  if (data.posts.length < 1 || data.posts.length > 4) {
    reject(`posts must name 1 to 4 addresses, found ${data.posts.length}`);
  }
  return { raw, posts: data.posts };
}

function audit(posts) {
  const parsed = posts.map((value, slot) => parseAddress(value, slot));
  const authors = new Set(parsed.map((p) => p.handle));
  if (authors.size !== 1) {
    reject(`posts span ${authors.size} accounts, expected exactly one`);
  }
  for (let i = 1; i < parsed.length; i += 1) {
    if (parsed[i].id === parsed[i - 1].id) reject("the same post id appears twice");
    if (parsed[i].id < parsed[i - 1].id) {
      reject("posts are not listed in chronological (ascending id) order");
    }
  }
  return parsed[0].handle;
}

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const { raw, posts } = loadManifest(join(botDir, "POSTS.json"));
const author = audit(posts);
// Copy the manifest exactly as committed; the house reads those bytes.
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "POSTS.json"), raw);
console.log(`ok: ${posts.length} post(s) by @${author} written to ${join(outputDir, "POSTS.json")}`);
