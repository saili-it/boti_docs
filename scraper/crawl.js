// Read-only crawl of boti.education (authorized account).
// Logs in, BFS over same-origin links, captures structure + screenshots.
// NEVER submits forms or follows mutating links/buttons.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const START_LOGIN = 'https://boti.education/p/jeancocteau/login';
const IDENT = '0668435880';
const PASS = '0G0tpb';
const ORIGIN = new URL(START_LOGIN).origin;

const OUT = path.join(__dirname, 'out');
const SHOTS = path.join(OUT, 'screens');
fs.mkdirSync(SHOTS, { recursive: true });

// Links whose href/text signals a mutating or session-ending action: skip.
const DANGER = /(delete|remove|destroy|logout|signout|disconnect|supprim|effac|ajout|cr[ée]er|nouveau|nouvelle|enregistr|modifier|valider|envoyer|d[ée]connexion|deconnex|export|download|t[ée]l[ée]charg)/i;

const MAX_PAGES = 80;
const visited = new Set();
const queue = [];
const pages = [];

function norm(u) {
  try {
    const url = new URL(u, ORIGIN);
    url.hash = '';
    return url.toString();
  } catch { return null; }
}
function slug(u) {
  return (u.replace(ORIGIN, '').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 70)) || 'root';
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();

  // ---- LOGIN ----
  console.log('Logging in...');
  await page.goto(START_LOGIN, { waitUntil: 'networkidle' });
  await page.fill('#user-name', IDENT);
  await page.fill('#user-password', PASS);
  await Promise.all([
    page.waitForLoadState('networkidle'),
    page.press('#user-password', 'Enter'),
  ]).catch(() => {});
  await page.waitForTimeout(1500);

  const afterLogin = page.url();
  console.log('After login, at:', afterLogin);
  if (/login/i.test(afterLogin)) {
    console.log('WARNING: still on a login URL — credentials may have failed. Capturing page for inspection.');
  }

  const home = norm(afterLogin) || ORIGIN;
  queue.push(home);

  // ---- BFS CRAWL ----
  while (queue.length && pages.length < MAX_PAGES) {
    const url = queue.shift();
    if (!url || visited.has(url)) continue;
    if (!url.startsWith(ORIGIN)) continue;
    if (/login|logout|deconnex/i.test(url) && url !== home) continue;
    visited.add(url);

    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    } catch { continue; }
    await page.waitForTimeout(400);

    const info = await page.evaluate(() => {
      const txt = el => (el?.innerText || '').trim().replace(/\s+/g, ' ');
      return {
        title: document.title,
        h1: [...document.querySelectorAll('h1')].map(e => txt(e)).slice(0, 10),
        h2: [...document.querySelectorAll('h2')].map(e => txt(e)).slice(0, 20),
        h3: [...document.querySelectorAll('h3')].map(e => txt(e)).slice(0, 30),
        nav: [...document.querySelectorAll('nav a, .menu a, .sidebar a, aside a')]
          .map(a => ({ text: txt(a), href: a.getAttribute('href') })).filter(x => x.text).slice(0, 60),
        forms: [...document.querySelectorAll('form')].map(f => ({
          action: f.getAttribute('action'), method: f.getAttribute('method'),
          fields: [...f.querySelectorAll('input,select,textarea')]
            .map(i => ({ tag: i.tagName, type: i.type, name: i.name, label: i.placeholder || i.getAttribute('aria-label') || '' }))
        })),
        tables: [...document.querySelectorAll('table')].map(t => ({
          headers: [...t.querySelectorAll('th')].map(th => txt(th)).slice(0, 20),
          rowCount: t.querySelectorAll('tr').length
        })),
        bodyText: (document.body.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 2500),
        links: [...document.querySelectorAll('a[href]')].map(a => ({ text: (a.innerText||'').trim(), href: a.getAttribute('href') }))
      };
    });

    const s = slug(url);
    await page.screenshot({ path: path.join(SHOTS, s + '.png'), fullPage: true }).catch(() => {});

    pages.push({
      url, title: info.title, headings: { h1: info.h1, h2: info.h2, h3: info.h3 },
      nav: info.nav, forms: info.forms, tables: info.tables, bodyText: info.bodyText, screenshot: s + '.png'
    });
    console.log(`[${pages.length}] ${url}  — ${info.title}`);

    // enqueue safe same-origin links
    for (const l of info.links) {
      const n = norm(l.href);
      if (!n || !n.startsWith(ORIGIN) || visited.has(n)) continue;
      const label = (l.text || '') + ' ' + (l.href || '');
      if (DANGER.test(label)) continue;                 // skip mutating/destructive
      if (/login|logout|deconnex/i.test(n)) continue;    // never re-login/logout
      queue.push(n);
    }
  }

  fs.writeFileSync(path.join(OUT, 'pages.json'), JSON.stringify(pages, null, 2));
  fs.writeFileSync(path.join(OUT, 'sitemap.txt'), pages.map(p => `${p.url}\t${p.title}`).join('\n'));
  console.log(`\nDone. ${pages.length} pages captured. See scraper/out/pages.json and scraper/out/screens/.`);

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
