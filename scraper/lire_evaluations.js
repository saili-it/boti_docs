/**
 * LECTURE SEULE d'un écran de référence.
 *
 * Ouvre une adresse, lit sa structure, écrit un JSON. C'est tout.
 *
 * Ce script ne clique sur RIEN, ne soumet AUCUN formulaire et ne suit aucun
 * lien : il fait un `goto` et lit le DOM. La connexion est le seul envoi de
 * formulaire, et elle est indispensable pour voir la page.
 *
 * Les identifiants viennent de l'ENVIRONNEMENT. En dur dans le fichier, ils
 * partent au dépôt — `crawl.js` les y a déjà emportés.
 *
 *   BOTI_IDENT=… BOTI_PASS=… node scraper/lire_evaluations.js "<url>"
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const LOGIN = process.env.BOTI_LOGIN || 'https://boti.education/p/jeancocteau/login';
const IDENT = process.env.BOTI_IDENT;
const PASS = process.env.BOTI_PASS;
const CIBLE = process.argv[2];

if (!IDENT || !PASS) {
  console.error('BOTI_IDENT et BOTI_PASS sont requis dans l’environnement.');
  process.exit(1);
}
if (!CIBLE) {
  console.error('Usage : node scraper/lire_evaluations.js "<url>"');
  process.exit(1);
}

(async () => {
  const navigateur = await chromium.launch({ headless: true });
  const page = await navigateur.newPage({ viewport: { width: 1600, height: 1200 } });

  await page.goto(LOGIN, { waitUntil: 'networkidle' });
  await page.fill('#user-name', IDENT);
  await page.fill('#user-password', PASS);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => {}),
    page.press('#user-password', 'Enter'),
  ]);

  await page.goto(CIBLE, { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForTimeout(1500);

  const vue = await page.evaluate(() => {
    const txt = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

    // Les listes déroulantes : ce sur quoi l'écran se filtre.
    const filtres = [...document.querySelectorAll('select')].map((s) => ({
      nom: s.name || s.id || '',
      choisi: txt(s.selectedOptions?.[0]),
      options: [...s.options].slice(0, 12).map((o) => txt(o)),
    }));

    // Les tableaux : en-têtes et premières lignes.
    const tables = [...document.querySelectorAll('table')].slice(0, 4).map((t) => ({
      entetes: [...t.querySelectorAll('thead th, thead td')].map(txt),
      lignes: [...t.querySelectorAll('tbody tr')].slice(0, 12).map((tr) =>
        [...tr.querySelectorAll('td, th')].map(txt)),
    }));

    // Les titres et les liens d'action visibles (LUS, jamais suivis).
    const titres = [...document.querySelectorAll('h1,h2,h3,h4,legend')].map(txt).filter(Boolean);
    const liens = [...document.querySelectorAll('a')]
      .map((a) => ({ texte: txt(a), href: a.getAttribute('href') }))
      .filter((l) => l.texte)
      .slice(0, 40);
    const boutons = [...document.querySelectorAll('button')].map(txt).filter(Boolean).slice(0, 30);

    return {
      url: location.href,
      titre: document.title,
      titres,
      filtres,
      tables,
      liens,
      boutons,
      // Le squelette, pour comprendre la grille quand ce n'est pas un <table>.
      corps: (document.body.innerText || '').replace(/\n{3,}/g, '\n\n').slice(0, 6000),
    };
  });

  const dossier = path.join(__dirname, 'out');
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(
    path.join(dossier, 'evaluations_reference.json'),
    JSON.stringify(vue, null, 2),
    'utf8'
  );
  await page.screenshot({
    path: path.join(dossier, 'evaluations_reference.png'),
    fullPage: true,
  });

  console.log('URL     :', vue.url);
  console.log('Titres  :', vue.titres.join(' | '));
  console.log('Filtres :', vue.filtres.map((f) => `${f.nom}=${f.choisi}`).join(' · '));
  console.log('Tables  :', vue.tables.length);
  console.log('\n--- texte de la page ---\n');
  console.log(vue.corps.slice(0, 3500));

  await navigateur.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
