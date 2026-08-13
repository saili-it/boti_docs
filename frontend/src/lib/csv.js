/**
 * Exporter un tableau vers Excel.
 *
 * Le même bout de code existait déjà en deux exemplaires — le journal des
 * paiements et les rapports financiers — et une troisième copie s'annonçait.
 * Il tient en quelques lignes, mais chacune est une convention qu'on ne peut
 * pas deviner et qu'un copier-coller finit par perdre :
 *
 *   - le SÉPARATEUR est le point-virgule. Excel en français attend cela ; avec
 *     une virgule, tout le fichier atterrit dans la première colonne.
 *   - la MARQUE D'ORDRE DES OCTETS en tête. Sans elle, Excel lit le fichier en
 *     ANSI et « Mathématiques » devient « MathÃ©matiques ».
 *   - une cellule qui contient un séparateur, un guillemet ou un retour à la
 *     ligne est ENTOURÉE DE GUILLEMETS, les guillemets internes doublés.
 *   - un MONTANT s'écrit avec une VIRGULE décimale.
 *
 * Écrite avec `String.fromCharCode` plutôt qu'en caractère littéral : le BOM est
 * invisible dans un éditeur, il passe pour une coquille et les analyseurs
 * statiques le refusent.
 */
const BOM = String.fromCharCode(0xfeff);

/**
 * Une cellule, échappée selon le format — et non mutilée.
 *
 * La version précédente remplaçait les `;` par des virgules et écrasait les
 * retours à la ligne : les colonnes ne se décalaient plus, mais la donnée
 * sortait abîmée, et un guillemet dans une note cassait quand même la ligne.
 * L'échappement par guillemets règle les trois cas sans rien perdre.
 */
const cell = (v) => {
  if (v === null || v === undefined) return '';
  const s = String(v);
  const doitCiter =
    s.includes(';') || s.includes('"') || s.includes('\n') || s.includes('\r') || s !== s.trim();
  return doitCiter ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * Un MONTANT, pour un tableur français : virgule décimale, deux décimales, et
 * AUCUN séparateur de milliers.
 *
 * C'est le défaut qui rendait l'export du journal des règlements inutilisable :
 * `1234.5` dans un fichier séparé par des points-virgules est lu comme du TEXTE
 * par un Excel français. La colonne ne s'additionne pas — or additionner la
 * colonne est toute la raison d'exporter. Un « 1 234,50 » avec espace des
 * milliers retomberait dans le même piège.
 */
export const csvMontant = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? v.toFixed(2).replace('.', ',') : '';
};

/**
 * @param {string} filename sans extension — la date du jour est ajoutée
 * @param {string[]} headers
 * @param {Array<Array<unknown>>} rows — passez les montants par `csvMontant`
 */
export function downloadCsv(filename, headers, rows) {
  // CRLF : ce qu'attendent Excel et LibreOffice sous Windows, et la machine de
  // l'école en est une.
  const body = rows.map((r) => r.map(cell).join(';')).join('\r\n');
  const blob = new Blob([`${BOM}${headers.map(cell).join(';')}\r\n${body}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
