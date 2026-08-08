import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toDay, dayKey, isoDay, inHoliday, schoolDayStatus, isSchoolDay,
  schoolDaysBetween, seancesForDay, expectedRollCalls, attendanceRate, summarize,
} from '../src/seances/index.js';

/**
 * Quand l'école a-t-elle lieu.
 *
 * Deux choses à protéger, et elles ne sont pas de même nature :
 *
 *   1. LA CONVENTION — bornes de vacances incluses, ordre des raisons, jour ISO.
 *      Un décalage d'un jour ferme l'école un jour de trop, ou laisse saisir une
 *      absence un dimanche.
 *
 *   2. L'ACCORD entre les deux lectures. `isSchoolDay` répond d'un jour ;
 *      `schoolDaysBetween` énumère une plage. Le service refuse une écriture
 *      avec la première, l'écran grise le calendrier avec la seconde. Elles
 *      doivent dire la même chose tous les jours de l'année — c'est le balayage
 *      plus bas, et c'est le test qui compte.
 */

const d = (s) => toDay(s);
const RANGE = { start: '2026-09-01', end: '2027-06-30' };

const VACANCES = [
  { title: 'Vacances de la Toussaint', kind: 'vacances', startDate: '2026-10-19', endDate: '2026-10-26' },
  { title: "Marche verte", kind: 'ferie', startDate: '2026-11-06', endDate: '2026-11-06' },
  { title: 'Nouvel an', kind: 'ferie', startDate: '2027-01-01', endDate: '2027-01-01' },
];

test('une date-seule est épinglée à minuit UTC, quelle que soit sa forme', () => {
  assert.equal(dayKey('2026-09-12'), '2026-09-12');
  assert.equal(dayKey('2026-09-12T23:59:00.000Z'), '2026-09-12');
  assert.equal(toDay('2026-09-12').toISOString(), '2026-09-12T00:00:00.000Z');
  assert.equal(toDay('pas une date'), null);
});

test('le jour ISO place lundi à 1 et dimanche à 7', () => {
  assert.equal(isoDay('2026-09-07'), 1); // un lundi
  assert.equal(isoDay('2026-09-12'), 6); // un samedi
  assert.equal(isoDay('2026-09-13'), 7); // un dimanche
});

test('les bornes de vacances sont INCLUSES des deux côtés', () => {
  assert.ok(inHoliday('2026-10-19', VACANCES), 'le premier jour est fermé');
  assert.ok(inHoliday('2026-10-26', VACANCES), 'le dernier jour est fermé');
  assert.equal(inHoliday('2026-10-27', VACANCES), null, 'le lendemain est ouvert');
  assert.equal(inHoliday('2026-10-18', VACANCES), null, 'la veille est ouverte');
});

test('un férié d’un seul jour ferme exactement un jour', () => {
  assert.equal(inHoliday('2026-11-06', VACANCES).kind, 'ferie');
  assert.equal(inHoliday('2026-11-05', VACANCES), null);
  assert.equal(inHoliday('2026-11-07', VACANCES), null);
});

test('une fermeture propre à un cycle n’en ferme pas un autre', () => {
  const propre = [{ title: 'Sortie préscolaire', kind: 'fermeture', startDate: '2026-09-15', endDate: '2026-09-15', cycle: 'Préscolaire' }];
  assert.ok(inHoliday('2026-09-15', propre, 'Préscolaire'));
  assert.equal(inHoliday('2026-09-15', propre, 'Primaire'), null);
});

test('le samedi suit la déclaration de l’école, le dimanche est fermé par défaut', () => {
  const avec = { teachingDays: [1, 2, 3, 4, 5, 6], range: RANGE };
  const sans = { teachingDays: [1, 2, 3, 4, 5], range: RANGE };
  assert.equal(isSchoolDay('2026-09-12', avec), true, 'samedi travaillé');
  assert.equal(isSchoolDay('2026-09-12', sans), false, 'samedi non travaillé');
  assert.equal(isSchoolDay('2026-09-13', avec), false, 'dimanche');
});

test('hors de la période d’enseignement, rien n’est ouvert', () => {
  const s = schoolDayStatus('2026-07-15', { range: RANGE });
  assert.equal(s.open, false);
  assert.equal(s.reason, 'hors-annee');
  // C'est le garde-fou « pas d'absence en juillet ».
  assert.equal(isSchoolDay('2026-08-20', { range: RANGE }), false);
});

test('l’ordre des raisons est figé — c’est le libellé que l’écran affiche', () => {
  // Le 1er janvier 2027 tombe un vendredi : férié ET jour travaillé.
  const ferie = schoolDayStatus('2027-01-01', { holidays: VACANCES, range: RANGE });
  assert.equal(ferie.reason, 'ferie');
  assert.equal(ferie.label, 'Nouvel an');

  // Un férié qui tombe un dimanche annonce le FÉRIÉ, plus informatif.
  const dimancheFerie = [{ title: 'Fête du Trône', kind: 'ferie', startDate: '2026-11-08', endDate: '2026-11-08' }];
  const s = schoolDayStatus('2026-11-08', { holidays: dimancheFerie, range: RANGE });
  assert.equal(s.reason, 'ferie');
  assert.equal(s.label, 'Fête du Trône');

  // Hors année l'emporte sur tout le reste.
  const hors = schoolDayStatus('2026-07-04', { holidays: VACANCES, range: RANGE });
  assert.equal(hors.reason, 'hors-annee');
});

test('les deux lectures de la règle s’accordent tous les jours de l’année', () => {
  // LE test qui compte. `isSchoolDay` garde l'écriture côté serveur ;
  // `schoolDaysBetween` grise le calendrier côté écran. Les faire diverger d'un
  // seul jour suffirait à ce qu'un professeur voie une date ouverte et se fasse
  // refuser sa saisie, sans que rien ne le signale.
  for (const teachingDays of [[1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6]]) {
    const opts = { teachingDays, holidays: VACANCES, range: RANGE };
    const listed = new Set(
      schoolDaysBetween(RANGE.start, RANGE.end, opts).map((x) => x.toISOString())
    );
    let scanned = 0;
    for (let x = toDay('2026-08-01'); x <= toDay('2027-07-31'); x = new Date(x.getTime() + 86400000)) {
      assert.equal(
        isSchoolDay(x, opts),
        listed.has(x.toISOString()),
        `désaccord le ${dayKey(x)} avec ${teachingDays.length} jours travaillés`
      );
      scanned += 1;
    }
    assert.ok(scanned > 360, 'toute la période a bien été balayée');
  }
});

test('le changement d’heure ne perd ni ne duplique un jour', () => {
  // Le dernier dimanche de mars et celui d'octobre : tout est épinglé en UTC,
  // et ce test est ce qui prouve que ça le reste.
  const opts = { teachingDays: [1, 2, 3, 4, 5, 6], range: RANGE };
  const mars = schoolDaysBetween('2027-03-22', '2027-03-31', opts);
  assert.equal(new Set(mars.map((x) => x.toISOString())).size, mars.length, 'aucun doublon');
  const octobre = schoolDaysBetween('2026-10-01', '2026-10-10', opts);
  assert.equal(octobre.length, 9, '9 jours travaillés du 1er au 10 octobre (un dimanche)');
});

test('une plage inversée ou vide ne rend rien, sans exploser', () => {
  assert.deepEqual(schoolDaysBetween('2026-10-10', '2026-10-01', {}), []);
  assert.deepEqual(schoolDaysBetween(null, '2026-10-01', {}), []);
});

test('les séances d’une journée sont les ordinaux de la grille, dans l’ordre', () => {
  const grid = {
    cycle: 'Primaire',
    teachingDays: [1, 2, 3, 4, 5, 6],
    slots: [
      { order: 2, startTime: '10:00', endTime: '11:00' },
      { order: 1, label: 'Matinée', startTime: '08:30', endTime: '10:00' },
    ],
  };
  const s = seancesForDay('2026-09-14', { grid });
  assert.deepEqual(s.map((x) => x.seance), [1, 2], 'triées par ordinal');
  assert.equal(s[0].label, 'Matinée', 'le libellé donné est gardé');
  assert.equal(s[1].label, 'Séance 2', 'sinon on nomme par son rang');
  assert.deepEqual(seancesForDay('2026-09-14', {}), [], 'sans grille, aucune séance');
});

test('les feuilles attendues croisent classes, jours d’école et séances', () => {
  const grids = [{ cycle: 'Primaire', teachingDays: [1, 2, 3, 4, 5], slots: [{ order: 1 }, { order: 2 }] }];
  const classes = [
    { id: 'c1', cycle: 'Primaire' },
    { id: 'c2', cycle: 'Primaire' },
    // Un cycle sans grille n'attend rien plutôt qu'un rythme inventé.
    { id: 'c3', cycle: 'Collège' },
  ];
  // Du lundi 7 au vendredi 11 septembre 2026 : 5 jours.
  const out = expectedRollCalls('2026-09-07', '2026-09-11', { classes, grids, range: RANGE });
  assert.equal(out.length, 2 * 5 * 2, '2 classes × 5 jours × 2 séances');
  assert.equal(out.filter((x) => x.classId === 'c3').length, 0);
});

test('le taux de présence se calcule, il ne se stocke pas', () => {
  assert.equal(attendanceRate({ expectedCount: 20, absentCount: 3 }), 85);
  assert.equal(attendanceRate({ expectedCount: 0, absentCount: 0 }), 0, 'aucune division par zéro');
  assert.equal(attendanceRate({ expectedCount: 10, absentCount: 99 }), 0, 'jamais négatif');
});

test('justifier une absence la déplace entre deux compteurs sans changer le total', () => {
  const base = [{ date: '2026-09-14', kind: 'absence', justified: false }];
  const avant = summarize(base);
  assert.equal(avant.absences, 1);
  assert.equal(avant.absencesNonJustifiees, 1);
  assert.equal(avant.absencesJustifiees, 0);

  const apres = summarize([{ ...base[0], justified: true }]);
  assert.equal(apres.absences, 1, 'LE TOTAL NE BOUGE PAS');
  assert.equal(apres.absencesNonJustifiees, 0);
  assert.equal(apres.absencesJustifiees, 1);
});

test('un retard se justifie comme une absence, et compte ses minutes', () => {
  const s = summarize([
    { date: '2026-09-14', kind: 'retard', minutes: 10, justified: false },
    { date: '2026-09-15', kind: 'retard', minutes: 25, justified: true },
    { date: '2026-09-16', kind: 'absence', justified: false },
  ]);
  assert.equal(s.retards, 2);
  assert.equal(s.retardsJustifies, 1);
  assert.equal(s.minutesRetard, 35);
  assert.equal(s.absences, 1, 'un retard n’est pas une absence');
});

test('le résumé ne compte que la plage demandée', () => {
  const entries = [
    { date: '2026-09-10', kind: 'absence' },
    { date: '2026-10-10', kind: 'absence' },
  ];
  assert.equal(summarize(entries, { from: '2026-10-01', to: '2026-10-31' }).absences, 1);
  assert.equal(summarize(entries).absences, 2, 'sans plage, tout compte');
});
