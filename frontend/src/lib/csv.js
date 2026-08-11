/**
 * Exporter un tableau vers Excel.
 *
 * Le même bout de code existait déjà en deux exemplaires — le journal des
 * paiements et les rapports financiers — et une troisième copie s'annonçait.
 * Il tient en quinze lignes, mais chacune est une convention qu'on ne peut pas
 * deviner et qu'un copier-coller finit par perdre :
 *
 *   - le SÉPARATEUR est le point-virgule. Excel en français attend cela ; avec
 *     une virgule, tout le fichier atterrit dans la première colonne.
 *   - la MARQUE D'ORDRE DES OCTETS en tête. Sans elle, Excel lit le fichier en
 *     ANSI et « Mathématiques » devient « MathÃ©matiques ».
 *   - les points-virgules DANS une valeur deviennent des virgules, sinon ils
 *     décalent toutes les colonnes de la ligne.
 *
 * Écrite avec `String.fromCharCode` plutôt qu'en caractère littéral : le BOM est
 * invisible dans un éditeur, il passe pour une coquille et les analyseurs
 * statiques le refusent.
 */
const BOM = String.fromCharCode(0xfeff);

/** Une cellule : jamais de séparateur, jamais de retour à la ligne. */
const cell = (v) =>
  v === null || v === undefined
    ? ''
    : String(v).replace(/;/g, ',').replace(/[\r\n]+/g, ' ');

/**
 * @param {string} filename sans extension — la date du jour est ajoutée
 * @param {string[]} headers
 * @param {Array<Array<unknown>>} rows
 */
export function downloadCsv(filename, headers, rows) {
  const body = rows.map((r) => r.map(cell).join(';')).join('\n');
  const blob = new Blob([`${BOM}${headers.map(cell).join(';')}\n${body}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
