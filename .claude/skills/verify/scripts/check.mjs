// Browser check of the whole site. Usage: node check.mjs <base url> <screenshot folder> [page to screenshot ...]
// Expects <screenshot folder>/../ to be the folder made by build.sh. Exits 1 if anything is wrong.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [base, shots, ...shotPages] = process.argv.slice(2);
if (!base || !shots) { console.error('usage: node check.mjs <base url> <screenshot folder> [pages]'); process.exit(2); }
const origin = base.replace(/\/$/, '');
const build = path.resolve(shots, '..');

function loadPlaywright() {
  const roots = [process.cwd() + '/', import.meta.url];
  try { roots.push(execSync('npm root -g').toString().trim() + '/'); } catch {}
  for (const r of roots) { try { return createRequire(r)('playwright'); } catch {} }
  console.error('Playwright not found: do the checks by hand (see SKILL.md step 3)'); process.exit(2);
}
const { chromium } = loadPlaywright();

// Expected facts, read straight from content/
const salons = {}; let cur;
for (const line of fs.readFileSync(path.join(build, 'content/salons.yml'), 'utf8').split('\n')) {
  let m;
  if ((m = line.match(/^(\w+):\s*$/))) salons[cur = m[1]] = {};
  else if (cur && (m = line.match(/^  (phone|text|book):\s*["']?(.*?)["']?\s*$/))) salons[cur][m[1]] = m[2];
}
const unquote = s => {
  s = s.trim();
  if (s[0] === '"' && s.endsWith('"')) return JSON.parse(s);
  if (s[0] === "'" && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
  return s;
};
const menus = {};
for (const k of Object.keys(salons)) {
  const src = fs.readFileSync(path.join(build, `content/menus/${k}.yml`), 'utf8');
  menus[k] = [...src.matchAll(/^\s*- name: (.+)\n\s+price: (.+)$/gm)].map(m => [unquote(m[1]), unquote(m[2])]);
  const listed = (src.match(/^\s*(- )?price:/gm) || []).length;
  if (!menus[k].length || menus[k].length !== listed) { console.error(`Read ${menus[k].length} of ${listed} prices in ${k}.yml: update the parser in check.mjs`); process.exit(2); }
}
const e164 = n => '+1' + n.replace(/\D/g, '');
const all = Object.values(salons);
const okTel = new Set(all.map(s => 'tel:' + e164(s.phone)));
const okSms = new Set(all.map(s => 'sms:' + e164(s.text || s.phone)));
const okWa = new Set([salons.warden, salons.yonge].filter(Boolean).flatMap(s => [s.phone, s.text || s.phone]).map(n => e164(n).slice(1)));
const okBook = new Set(all.map(s => s.book));
const allowedVenues = new Set(all.map(s => s.book.replace(/\/booking\?.*$/, '')));   // plain venue links

const out = path.join(build, 'opus-site-production');
const pages = fs.readdirSync(out, { recursive: true }).map(String).filter(f => /(^|[\\/])index\.html$/.test(f))
  .map(f => ('/' + f.replace(/\\/g, '/')).replace(/index\.html$/, '')).sort();
for (const p of shotPages) if (!pages.includes(p)) { console.error(`${p} is not a page in the build`); process.exit(2); }
fs.mkdirSync(shots, { recursive: true });

const problems = new Set();
let links = 0, prices = 0;
const browser = await chromium.launch();
const norm = s => s.replace(/\s+/g, ' ').trim();

async function check(ctx, width, url) {
  const page = await ctx.newPage();
  const bad = m => problems.add(`${url} @${width}: ${m}`);
  page.on('pageerror', e => bad(`script error: ${e.message}`));
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(origin)) bad(`${r.status()} ${r.url()}`); });
  try {
    const res = await page.goto(origin + url, { waitUntil: 'load', timeout: 30000 });
    if (!res.ok()) { bad(`page returned ${res.status()}`); return; }
    const d = await page.evaluate(async () => {
      const imgs = [...document.images];
      imgs.forEach(i => { i.loading = 'eager'; });
      await Promise.race([Promise.all(imgs.map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 10000))]);
      return {
        broken: imgs.filter(i => i.getAttribute('src') && !i.naturalWidth).map(i => i.getAttribute('src')),
        over: document.documentElement.scrollWidth - innerWidth,
        hrefs: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
        rows: [...document.querySelectorAll('li')].filter(l => l.querySelector(':scope > .pr'))
          .map(l => [l.querySelector('span').textContent, l.querySelector(':scope > .pr').textContent]),
      };
    });
    d.broken.forEach(s => bad(`broken image ${s}`));
    if (d.over > 1) bad(`page scrolls sideways by ${d.over}px`);
    if (width === 1440) for (const h of d.hrefs) {
      if (h.startsWith('tel:')) { links++; if (!okTel.has(h)) bad(`wrong phone link ${h}`); }
      else if (h.startsWith('sms:')) { links++; if (!okSms.has(h.split('?')[0])) bad(`wrong text link ${h}`); }
      else if (h.includes('wa.me/')) { links++; if (!okWa.has(h.match(/wa\.me\/(\d*)/)[1])) bad(`wrong WhatsApp link ${h}`); }
      else if (h.includes('fresha.com')) { links++; if (!okBook.has(h) && !allowedVenues.has(h)) bad(`wrong booking link ${h}`); }
    }
    const loc = url.match(/^\/locations\/(\w+)\/$/)?.[1];
    if (width === 1440 && menus[loc]) {
      const shown = new Set(d.rows.map(r => r.map(norm).join(' | ')));
      for (const r of menus[loc]) { prices++; const t = r.map(norm).join(' | '); if (!shown.has(t)) bad(`menu price not shown: ${t}`); }
    }
    if (url === '/') {
      const open = () => page.locator('.book-dialog').evaluate(x => x.open);
      const btn = page.locator('[data-book]:visible').first();
      if (!await btn.count()) bad('no visible Book button');
      else {
        await btn.click();
        if (!await open()) bad('Book button did not open the salon chooser');
        const hrefs = await page.locator('.book-dialog a').evaluateAll(as => as.map(a => a.getAttribute('href')));
        for (const [k, s] of Object.entries(salons)) if (!hrefs.includes(s.book)) bad(`salon chooser is missing ${k}`);
        await page.keyboard.press('Escape');
        if (await open()) bad('Escape did not close the salon chooser');
      }
    }
    if (shotPages.includes(url)) {
      // Scroll through once so sections that fade in on scroll are visible
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
        scrollTo(0, 0); await new Promise(r => setTimeout(r, 300));
      });
      await page.screenshot({ path: path.join(shots, `${url.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home'}-${width}.png`), fullPage: true });
    }
  } catch (e) { bad(e.message.split('\n')[0]); } finally { await page.close(); }
}

await Promise.all([1440, 390, 360].map(async width => {
  const ctx = await browser.newContext({ viewport: { width, height: width > 700 ? 900 : 800 } });
  await ctx.route(/googletagmanager|google-analytics|doubleclick|googleadservices/, r => r.abort());
  const queue = [...pages];
  await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await check(ctx, width, queue.shift()); }));
}));
await browser.close();

console.log(`${pages.length} pages at 3 widths, ${links} contact/booking links, ${prices} menu prices checked`);
if (problems.size) { console.log(`${problems.size} problem(s):\n` + [...problems].sort().map(p => ' - ' + p).join('\n')); process.exit(1); }
console.log('No problems found by the script. Now look at the screenshots.');
