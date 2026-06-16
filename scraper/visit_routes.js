// Visit each discovered admin route READ-ONLY and capture its structure.
// Skips routes that create/import/generate/scan or target a specific record id.
// Records page structure (headings, tables, filters, buttons) + screenshot.
// Does NOT submit forms or click action buttons.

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

const routes = require('./out/routes.json');

// Skip mutating/record-specific/export routes — visit only safe list/index views.
const SKIP = /(\/add\b|\/new_|\/new\b|\/import\/|\/generate\b|\/scan\b|massar|installation|logout|\/users\/\d+|view\/\d+|\/3043)/i;

function slug(href){ return href.replace(/[^a-z0-9]+/gi,'_').replace(/^_+|_+$/g,'').slice(0,70) || 'root'; }

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();

  await page.goto(START_LOGIN, { waitUntil: 'networkidle' });
  await page.fill('#user-name', IDENT);
  await page.fill('#user-password', PASS);
  await Promise.all([page.waitForLoadState('networkidle'), page.press('#user-password', 'Enter')]).catch(()=>{});
  await page.waitForTimeout(1200);

  const toVisit = routes
    .map(r => r.href)
    .filter(h => h && h.includes('/admin'))
    .filter(h => !SKIP.test(h))
    .filter((h,i,a)=>a.indexOf(h)===i);

  console.log(`Visiting ${toVisit.length} safe routes (of ${routes.length} total)...`);
  const results = [];

  for (const href of toVisit) {
    const url = ORIGIN + href;
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    } catch { console.log('  skip (load fail):', href); continue; }
    await page.waitForTimeout(500);

    const info = await page.evaluate(() => {
      const t = el => (el?.innerText||'').trim().replace(/\s+/g,' ');
      const label = routeLabel => routeLabel;
      return {
        title: document.title,
        pageHeading: t(document.querySelector('h1, .page-title, .panel-title, .card-title')),
        h2: [...document.querySelectorAll('h2')].map(t).filter(Boolean).slice(0,15),
        // column headers reveal the data model of each list
        tableHeaders: [...document.querySelectorAll('table thead th, table tr:first-child th')].map(t).filter(Boolean).slice(0,30),
        rowCount: document.querySelectorAll('table tbody tr').length,
        // filter controls reveal how data is queried
        filters: [...document.querySelectorAll('select, input[type=search], input[type=text], input[type=date]')]
          .map(e => e.name || e.placeholder || e.getAttribute('aria-label') || '').filter(Boolean).slice(0,20),
        // action buttons reveal available operations (we read labels, never click)
        actions: [...document.querySelectorAll('button, .btn, a.button')]
          .map(t).filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).slice(0,25),
        // tabs reveal sub-sections of a module
        tabs: [...document.querySelectorAll('.nav-tabs a, .tabs a, [role=tab]')].map(t).filter(Boolean).slice(0,20),
      };
    });

    const s = slug(href);
    await page.screenshot({ path: path.join(SHOTS, s + '.png'), fullPage: false }).catch(()=>{});
    const label = (routes.find(r=>r.href===href)||{}).text || '';
    results.push({ href, label, ...info, screenshot: s + '.png' });
    console.log(`  ✓ ${href}  [${info.rowCount} rows, ${info.tableHeaders.length} cols]`);
  }

  fs.writeFileSync(path.join(OUT, 'routes_detail.json'), JSON.stringify(results, null, 2));
  console.log(`\nDone. Captured ${results.length} routes -> scraper/out/routes_detail.json`);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
