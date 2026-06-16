// Discover the full admin menu/route structure (read-only).
// Logs in, then collects EVERY href on the dashboard (including collapsed
// submenu items present in the DOM), plus any data-url / onclick routes.
// Does NOT click anything — just reads the DOM to map routes.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const START_LOGIN = 'https://boti.education/p/jeancocteau/login';
const IDENT = '0668435880';
const PASS = '0G0tpb';
const ORIGIN = new URL(START_LOGIN).origin;
const OUT = path.join(__dirname, 'out');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();

  await page.goto(START_LOGIN, { waitUntil: 'networkidle' });
  await page.fill('#user-name', IDENT);
  await page.fill('#user-password', PASS);
  await Promise.all([page.waitForLoadState('networkidle'), page.press('#user-password', 'Enter')]).catch(()=>{});
  await page.waitForTimeout(1500);
  console.log('At:', page.url());

  // Collect every route-ish reference in the DOM, even hidden submenu links.
  const routes = await page.evaluate(() => {
    const out = new Map();
    const push = (href, text) => {
      if (!href) return;
      if (!href.includes('/admin') && !href.startsWith('/p/')) return;
      const t = (text || '').trim().replace(/\s+/g, ' ');
      if (!out.has(href)) out.set(href, t);
      else if (t && !out.get(href)) out.set(href, t);
    };
    document.querySelectorAll('a[href]').forEach(a => push(a.getAttribute('href'), a.innerText));
    document.querySelectorAll('[data-url]').forEach(e => push(e.getAttribute('data-url'), e.innerText));
    document.querySelectorAll('[onclick]').forEach(e => {
      const m = (e.getAttribute('onclick')||'').match(/['"](\/[^'"]+)['"]/);
      if (m) push(m[1], e.innerText);
    });
    return [...out.entries()].map(([href, text]) => ({ href, text }));
  });

  // Also grab the top-level menu labels in order for structure.
  const menuTree = await page.evaluate(() => {
    const items = [];
    document.querySelectorAll('.sidebar a, .menu a, nav a, aside a, .nav-link, li a').forEach(a => {
      const t = (a.innerText||'').trim().replace(/\s+/g,' ');
      const href = a.getAttribute('href');
      if (t) items.push({ text: t, href });
    });
    return items;
  });

  fs.writeFileSync(path.join(OUT, 'routes.json'), JSON.stringify(routes, null, 2));
  fs.writeFileSync(path.join(OUT, 'menu_tree.json'), JSON.stringify(menuTree, null, 2));
  console.log(`Found ${routes.length} distinct admin routes. Sample:`);
  routes.slice(0, 80).forEach(r => console.log('  ', r.href, '—', r.text.slice(0,40)));

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
