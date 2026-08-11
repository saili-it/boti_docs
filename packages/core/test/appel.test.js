import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABSENCE_CODES, coursDuJour, coursTombeCeJour, refusDeFeuille,
  feuillesAttendues, feuillesManquantes, cleFeuille, etatFeuille, quiDoitLAppel,
} from '../src/appel/index.js';
import { summarize } from '../src/seances/index.js';

/**
 * L'appel par séance.
 *
 * Ce que ces tests protègent : que la feuille reste attachée au COURS et au
 * JOUR, et que « ce qui manque » se calcule au lieu de s'inventer. Une feuille
 * rattachée au mauvais jour s'enregistrerait sans broncher — c'est l'erreur
 * qu'on ne verrait jamais avant le conseil de classe.
 */

// Lundi 7 septembre 2026 ; le canevas ouvre du lundi au vendredi.
const LUNDI = '2026-09-07';
const MARDI = '2026-09-08';
const SAMEDI = '2026-09-12';
const CANEVAS = { teachingDays: [1, 2, 3, 4, 5] };

const COURS = [
  { id: 'c1', weekday: 1, startTime: '10:00', endTime: '11:00', classId: 'A', employeeId: 'e1' },
  { id: 'c2', weekday: 1, startTime: '08:00', endTime: '09:00', classId: 'A', employeeId: 'e1' },
  { id: 'c3', weekday: 2, startTime: '08:00', endTime: '09:00', classId: 'A', employeeId: 'e2' },
  { id: 'c4', weekday: 1, startTime: '14:00', endTime: '15:00', classId: 'B', employeeId: null },
];

test('les séances d’un jour viennent du JOUR DE SEMAINE, dans l’ordre horaire', () => {
  // L'emploi du temps est une semaine TYPE, pas un calendrier.
  assert.deepEqual(coursDuJour(COURS, LUNDI).map((c) => c.id), ['c2', 'c1', 'c4']);
  assert.deepEqual(coursDuJour(COURS, MARDI).map((c) => c.id), ['c3']);
  assert.deepEqual(coursDuJour(COURS, SAMEDI), []);
});

test('UNE FEUILLE DU MARDI NE SE RATTACHE PAS À UN COURS DU LUNDI', () => {
  // Sans ce garde-fou la feuille s'enregistrerait sans rien dire, et les
  // absences atterriraient le mauvais jour — invisiblement, jusqu'au bulletin.
  const cours = COURS[0]; // lundi
  assert.equal(coursTombeCeJour(cours, LUNDI), true);
  assert.equal(coursTombeCeJour(cours, MARDI), false);

  const refus = refusDeFeuille(cours, MARDI, CANEVAS);
  assert.ok(refus.some((r) => r.type === 'mauvais-jour'));
  assert.deepEqual(refusDeFeuille(cours, LUNDI, CANEVAS), [], 'le bon jour ne refuse rien');
});

test('l’école fermée refuse aussi, et le dit', () => {
  const cours = { id: 'x', weekday: 6, startTime: '08:00', endTime: '09:00' };
  const r = refusDeFeuille(cours, SAMEDI, CANEVAS);
  // Le samedi tombe bien sur le jour du cours ; c'est le CANEVAS qui refuse.
  assert.ok(!r.some((x) => x.type === 'mauvais-jour'));
  assert.ok(r.some((x) => x.type.startsWith('ecole-')));
  assert.ok(r.every((x) => typeof x.label === 'string' && x.label.length > 3));

  // Sans canevas, on ne prétend pas savoir si l'école est ouverte.
  assert.deepEqual(refusDeFeuille(cours, SAMEDI, {}), []);
});

test('les raisons se NOMMENT, et une date illisible s’arrête là', () => {
  const r = refusDeFeuille(COURS[0], 'pas-une-date', CANEVAS);
  assert.deepEqual(r.map((x) => x.type), ['date-invalide']);
  assert.deepEqual(refusDeFeuille(null, LUNDI, CANEVAS).map((x) => x.type), ['cours-inconnu']);
});

test('« ce qui manque » se CALCULE : jours d’école × séances du jour', () => {
  // Du lundi au mardi : 3 séances le lundi, 1 le mardi.
  const attendues = feuillesAttendues(LUNDI, MARDI, { cours: COURS, ...CANEVAS });
  assert.equal(attendues.length, 4);
  assert.equal(attendues.filter((f) => f.faite).length, 0);

  // Une feuille faite disparaît des manques, et d'elle seule.
  const faite = cleFeuille('c2', LUNDI);
  const manquantes = feuillesManquantes(LUNDI, MARDI, {
    cours: COURS, faites: [faite], ...CANEVAS,
  });
  assert.equal(manquantes.length, 3);
  assert.ok(!manquantes.some((f) => f.cle === faite));

  // Le week-end n'attend aucune feuille.
  assert.equal(feuillesAttendues(SAMEDI, SAMEDI, { cours: COURS, ...CANEVAS }).length, 0);
});

test('une séance SANS enseignant reste due, et ne disparaît pas', () => {
  // « On ne sait pas de qui l'attendre » n'est pas « personne ne la doit ».
  // La faire disparaître du tableau des oublis la rendrait invisible pour
  // toujours — c'est justement celle qu'il faut corriger.
  const sansProf = COURS.find((c) => c.id === 'c4');
  assert.equal(quiDoitLAppel(sansProf), null);
  assert.equal(quiDoitLAppel(COURS[0]), 'e1');

  const attendues = feuillesAttendues(LUNDI, LUNDI, { cours: COURS, ...CANEVAS });
  assert.ok(attendues.some((f) => f.coursId === 'c4' && f.employeeId === null));
});

test('LES PRÉSENTS SE DÉDUISENT — on n’écrit que l’exception', () => {
  // Une feuille sans ligne est une feuille où tout le monde était là. Le piège
  // inverse : zéro ligne pourrait aussi dire « appel non fait », et seule
  // l'existence de la feuille les sépare.
  const vide = etatFeuille({ expectedCount: 22, entries: [] });
  assert.equal(vide.presents, 22);
  assert.equal(vide.signales, 0);

  const e = etatFeuille({
    expectedCount: 22,
    entries: [
      { kind: 'absent', justified: false },
      { kind: 'absent', justified: true },
      { kind: 'retard', justified: false, minutes: 10 },
    ],
  });
  assert.equal(e.absents, 2);
  assert.equal(e.retards, 1);
  assert.equal(e.presents, 20, 'un retard n’est pas une absence : il était là');
  assert.equal(e.nonJustifiees, 2);
});

test('justifier DÉPLACE, ça ne retire pas — l’accord avec summarize', () => {
  // Les deux modules comptent les mêmes lignes ; s'ils divergeaient, le total
  // du bulletin ne serait pas celui de l'écran.
  const lignes = [{ date: '2026-09-07', kind: 'absent', justified: false }];
  const avant = summarize(lignes);
  assert.equal(avant.absences, 1);
  assert.equal(avant.absencesNonJustifiees, 1);

  const apres = summarize([{ ...lignes[0], justified: true }]);
  assert.equal(apres.absences, 1, 'le total ne bouge pas');
  assert.equal(apres.absencesJustifiees, 1);
  assert.equal(apres.absencesNonJustifiees, 0);
});

test('le vocabulaire est fermé, et « justifié » n’en fait pas partie', () => {
  assert.deepEqual([...ABSENCE_CODES], ['absent', 'retard']);
  assert.ok(!ABSENCE_CODES.includes('justifie'), 'justifié est un ÉTAT, pas un genre');
});
