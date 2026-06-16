// Read-only exploration of boti.education (authorized account).
// Logs in, then crawls same-origin pages reachable via links.
// Captures: url, title, headings, nav/links, form STRUCTURE (never submits),
// visible text snapshot, and a screenshot per page.
// SAFETY: never clicks buttons/links whose text suggests mutation
// (create/add/delete/remove/save/submit/supprimer/ajouter/créer/enregistrer...).

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const START = 'https://boti.education/p/jeancocteau/login';
const IDENT = '0668435880';
const PASS = '0G0tpb';
const ORIGIN = new URL(START).origin;

const OUT = path.join(__dirname, 'out');
const SHOTS = path.join(OUT, 'screens');
fs.mkdirSync(SHOTS, { recursive: true });

// words that signal a mutating/dangerous control — we never navigate via these
const DANGER = /(delete|remove|create|add|new|save|submit|edit|update|logout|deconnex|supprim|ajout|cr[ée]er|nouveau|nouvelle|enregistr|modifier|valider|envoyer|d[ée]connexion)/i;

const MAX_PAGES = 60;

function slug(u) {
  return u.replace(ORIGIN, '').replace(/[^a-z0-9]+/gi, '_').slice(0, 80) || 'root';
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();

  // ---- LOGIN ----
  console.log('Loading login page...');
  await page.goto(START, { waitUntil: 'networkidle' });

  // Dump the login form fields so we can target them correctly.
  const inputs = await page.$$eval('input, select, textarea', els =>
    els.map(e => ({ tag: e.tagName, type: e.type, name: e.name, id: e.id, placeholder: e.placeholder })));
  console.log('Login form fields:', JSON.stringify(inputs, null, 2));

  fs.writeFileSync(path.join(OUT, '_login_fields.json'), JSON.stringify(inputs, null, 2));
  await page.screenshot({ path: path.join(SHOTS, '00_login.png'), fullPage: true });

  console.log('\nLogin fields captured. Pausing before submitting credentials.');
  console.log('Review out/_login_fields.json, then I will wire up the exact selectors and continue the crawl.');

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
