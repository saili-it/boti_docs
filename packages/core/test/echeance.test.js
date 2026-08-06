import test from 'node:test';
import assert from 'node:assert/strict';
import {
  monthStart, chaseDay, dueBefore, dueDate, dueLabel, isOverdue,
} from '../src/echeance/index.js';

/**
 * Quand un mois devient exigible.
 *
 * Deux choses à protéger, et elles ne sont pas de même nature :
 *
 *   1. LA CONVENTION elle-même — tolérance N → dernier jour toléré le N,
 *      relance le N+1. Un décalage d'un jour ici relance des familles à jour,
 *      ou laisse passer un mois entier.
 *
 *   2. L'ACCORD entre les deux lectures de cette convention. `dueBefore` décide
 *      qui figure dans les impayés (une requête sur tout l'établissement) ;
 *      `isOverdue` et `dueLabel` disent au parent ce qu'il doit et quand (une
 *      question posée d'un mois). Elles doivent répondre la même chose tous les
 *      jours de l'année — c'est ce que vérifie le balayage plus bas.
 */

/** Un mois d'échéancier : `period` est toujours le 1er, épinglé en UTC. */
const period = (y, m) => new Date(Date.UTC(y, m - 1, 1));
/** Un jour où l'on consulte l'écran, en heure locale comme un vrai navigateur. */
const on = (y, m, d) => new Date(y, m - 1, d, 9, 30);

test('le 1er du mois est le seuil, quelle que soit l’heure ou le jour', () => {
  assert.deepEqual(monthStart(new Date(Date.UTC(2026, 8, 17, 23, 59))), period(2026, 9));
  assert.deepEqual(monthStart(period(2026, 9)), period(2026, 9));
});

test('sans tolérance, un mois est exigible dès son 1er', () => {
  assert.equal(chaseDay(0), 1);
  assert.equal(isOverdue(period(2026, 9), 0, on(2026, 9, 1)), true);
  assert.equal(isOverdue(period(2026, 9), 0, on(2026, 8, 31)), false);
});

test('avec 10 jours de tolérance, la relance part le 11 — pas le 10', () => {
  assert.equal(chaseDay(10), 11);
  assert.equal(isOverdue(period(2026, 9), 10, on(2026, 9, 10)), false);
  assert.equal(isOverdue(period(2026, 9), 10, on(2026, 9, 11)), true);
});

test('la date limite affichée est le dernier jour où le parent est à l’heure', () => {
  // Ce que le parent lit doit être le dernier jour où il ne sera PAS relancé.
  const grace = 10;
  const d = dueDate(period(2026, 9), grace);
  assert.equal(isOverdue(period(2026, 9), grace, new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)), false);
  assert.equal(dueLabel(period(2026, 9), grace), 'au plus tard le 10/09');
});

test('sans tolérance il n’y a pas de date à afficher — le libellé du mois suffit', () => {
  assert.equal(dueDate(period(2026, 9), 0), null);
  assert.equal(dueLabel(period(2026, 9), 0), null);
});

test('une tolérance absente, nulle ou absurde vaut zéro, jamais NaN', () => {
  for (const g of [undefined, null, '', 'abc', -5, NaN]) {
    assert.equal(chaseDay(g), 1, `chaseDay(${String(g)})`);
    assert.equal(dueLabel(period(2026, 9), g), null, `dueLabel(${String(g)})`);
    assert.equal(isOverdue(period(2026, 9), g, on(2026, 9, 1)), true, `isOverdue(${String(g)})`);
  }
});

test('un mois sans période n’est jamais en retard', () => {
  assert.equal(isOverdue(null, 10, on(2026, 9, 30)), false);
  assert.equal(dueLabel(null, 10), null);
});

test('la date affichée est exactement la veille du basculement, mois courts compris', () => {
  // L'invariant qui relie les deux faces : le jour imprimé sur l'échéancier est
  // toléré, le lendemain ne l'est plus. Il tient aussi quand la tolérance
  // dépasse la longueur du mois — 30 jours sur février débordent sur mars, et
  // les deux calculs doivent déborder ENSEMBLE. C'est le cas qui aurait cassé
  // si l'un comptait en jours et l'autre en numéro de jour.
  for (const m of [period(2026, 2), period(2026, 9), period(2027, 1)]) {
    for (const grace of [1, 5, 10, 28, 30, 31]) {
      const d = dueDate(m, grace);
      const at = (offset) =>
        new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, 12);
      const where = `mois ${m.toISOString().slice(0, 7)}, grâce ${grace}`;
      assert.equal(isOverdue(m, grace, at(0)), false, `${where} : le jour affiché doit être toléré`);
      assert.equal(isOverdue(m, grace, at(1)), true, `${where} : le lendemain doit être en retard`);
    }
  }
});

test('la fin d’année civile se franchit sans faux retard', () => {
  assert.equal(isOverdue(period(2027, 1), 5, on(2026, 12, 31)), false);
  assert.equal(isOverdue(period(2027, 1), 5, on(2027, 1, 5)), false);
  assert.equal(isOverdue(period(2027, 1), 5, on(2027, 1, 6)), true);
});

test('l’écran et le service sont d’accord tous les jours d’une année scolaire', () => {
  // LE test qui compte. `dueBefore` est ce que la requête d'impayés applique à
  // tout l'établissement ; `isOverdue` est ce que l'écran répond d'un mois. Les
  // faire diverger d'un seul jour suffirait à ce que la liste et la fiche se
  // contredisent, sans que rien ne le signale.
  const months = Array.from({ length: 10 }, (_, i) =>
    i < 4 ? period(2026, 9 + i) : period(2027, i - 3)
  );

  for (const grace of [0, 1, 5, 10, 15, 30]) {
    const cutoffs = new Map();
    for (let day = new Date(2026, 7, 1); day < new Date(2027, 8, 1); day.setDate(day.getDate() + 1)) {
      const today = new Date(day);
      const cutoff = dueBefore({ asOf: today, graceDays: grace });
      for (const m of months) {
        const bySweep = monthStart(m) <= cutoff; // ce que la liste d'impayés retiendrait
        const byMonth = isOverdue(m, grace, today); // ce que l'écran affiche
        assert.equal(
          byMonth,
          bySweep,
          `grâce ${grace}, le ${today.toDateString()}, mois ${m.toISOString().slice(0, 7)}`
        );
      }
      cutoffs.set(today.toDateString(), cutoff);
    }
    assert.ok(cutoffs.size > 390, 'toute la période a bien été balayée');
  }
});

test('la tolérance retarde le basculement, elle ne l’annule pas', () => {
  // Un mois finit toujours par être en retard : une tolérance qui ferait
  // disparaître une créance serait une remise déguisée.
  for (const grace of [0, 5, 10, 30]) {
    assert.equal(isOverdue(period(2026, 9), grace, on(2026, 11, 1)), true, `grâce ${grace}`);
  }
});

test('une tolérance plus longue ne rend jamais un mois exigible plus tôt', () => {
  // Monotonie : c'est ce qui garantit qu'augmenter la tolérance ne peut que
  // réduire la liste des impayés, jamais l'agrandir.
  const m = period(2026, 9);
  for (const day of [on(2026, 9, 1), on(2026, 9, 11), on(2026, 9, 30), on(2026, 10, 15)]) {
    let previous = true;
    for (const grace of [0, 5, 10, 15, 30, 45]) {
      const late = isOverdue(m, grace, day);
      assert.ok(!(late && !previous), `grâce ${grace} rend le mois échu alors qu'une plus courte ne le faisait pas`);
      previous = late;
    }
  }
});
