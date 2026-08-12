import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVALUATION_STATE_CODES, refusDeDate, signaux, rangDe, etatApresModification,
} from '../src/evaluation/index.js';

/**
 * Le planning des évaluations.
 *
 * Ce que ces tests protègent : que REFUSER et SIGNALER ne se confondent pas,
 * et que le conflit qu'aucun professeur ne peut voir depuis sa matière — trois
 * épreuves le même mardi — soit bien compté sur la CLASSE.
 */

const CANEVAS = { teachingDays: [1, 2, 3, 4, 5] };
const T1 = { label: 'Trimestre 1', startDate: '2026-09-01', endDate: '2026-12-15' };

// Lundi 5 octobre 2026, et le samedi de la même semaine.
const LUNDI = '2026-10-05';
const MARDI = '2026-10-06';
const SAMEDI = '2026-10-10';

test('REFUSER est réservé à l’impossible : hors période, école fermée', () => {
  assert.deepEqual(refusDeDate(LUNDI, { periode: T1, ...CANEVAS }), [], 'une date normale ne refuse rien');

  const enAvril = refusDeDate('2026-04-14', { periode: T1, ...CANEVAS });
  assert.ok(enAvril.some((r) => r.type === 'hors-periode'));
  // Le message nomme les bornes : « hors période » sans dire lesquelles
  // laisserait chercher dans le paramétrage.
  assert.match(enAvril.find((r) => r.type === 'hors-periode').label, /2026-09-01/);

  const samedi = refusDeDate(SAMEDI, { periode: T1, ...CANEVAS });
  assert.ok(samedi.some((r) => r.type.startsWith('ecole-')));

  assert.deepEqual(refusDeDate('pas-une-date', {}).map((r) => r.type), ['date-invalide']);
  // Sans calendrier, on ne prétend pas savoir si l'école est ouverte.
  assert.deepEqual(refusDeDate(SAMEDI, {}), []);
});

test('TROIS ÉPREUVES LE MÊME MARDI — le conflit qu’aucun professeur ne voit', () => {
  // Chacun pose une épreuve dans SA matière. Aucun ne fait d'erreur, aucun ne
  // peut voir les deux autres, et la classe subit les trois. Le compte porte
  // donc sur la CLASSE, toutes matières confondues.
  const deja = [
    { id: 'a', date: MARDI, state: 'validated', uniteLabel: 'Arabe' },
    { id: 'b', date: MARDI, state: 'proposed', uniteLabel: 'Français' },
  ];
  const s = signaux(
    { id: 'c', date: MARDI },
    { autres: deja, regle: { maxParJour: 1 } }
  );
  const jour = s.find((x) => x.type === 'trop-le-meme-jour');
  assert.ok(jour, 'le dépassement du jour est signalé');
  assert.match(jour.label, /3 évaluations/);
  // Les voisines sont NOMMÉES : « conflit » sans dire avec quoi oblige le
  // valideur à ouvrir le calendrier pour comprendre.
  assert.deepEqual(jour.autres, ['Arabe', 'Français']);
});

test('une évaluation ne se compte JAMAIS elle-même', () => {
  // Sans ce filtre, déplacer une épreuve la mettrait en conflit avec
  // elle-même, et le valideur chercherait longtemps le doublon.
  const elle = { id: 'a', date: MARDI, state: 'validated', uniteLabel: 'Arabe' };
  const s = signaux({ id: 'a', date: MARDI }, { autres: [elle], regle: { maxParJour: 1 } });
  assert.deepEqual(s.filter((x) => x.type.startsWith('trop')), []);
});

test('une REFUSÉE ne pèse sur rien', () => {
  const s = signaux(
    { id: 'n', date: MARDI },
    { autres: [{ id: 'x', date: MARDI, state: 'refused', uniteLabel: 'Arabe' }], regle: { maxParJour: 1 } }
  );
  assert.deepEqual(s, [], 'une épreuve refusée n’aura pas lieu : elle n’occupe pas la journée');
});

test('sans règle déclarée, on ne fabrique pas de seuil — mais on ne se tait pas', () => {
  const s = signaux(
    { id: 'n', date: MARDI },
    { autres: [{ id: 'x', date: MARDI, state: 'validated', uniteLabel: 'Arabe' }] }
  );
  assert.deepEqual(s.map((x) => x.type), ['deja-ce-jour']);
  // Aucune limite inventée : l'école qui n'a rien choisi ne se voit pas imposer
  // un chiffre qu'elle n'a jamais écrit.
  assert.ok(!s.some((x) => x.label.includes('maximum')));
});

test('la semaine se compte du LUNDI au dimanche', () => {
  const s = signaux(
    { id: 'n', date: MARDI },
    {
      autres: [
        { id: 'x', date: LUNDI, state: 'validated' },
        { id: 'y', date: '2026-10-08', state: 'proposed' },
      ],
      regle: { maxParSemaine: 2 },
    }
  );
  assert.ok(s.some((x) => x.type === 'trop-la-meme-semaine'));

  // La semaine PRÉCÉDENTE ne compte pas.
  const autre = signaux(
    { id: 'n', date: MARDI },
    { autres: [{ id: 'x', date: '2026-09-29', state: 'validated' }], regle: { maxParSemaine: 1 } }
  );
  assert.deepEqual(autre.filter((x) => x.type === 'trop-la-meme-semaine'), []);
});

test('le quota de la programmation SIGNALE, il ne refuse pas', () => {
  // Le cinquième contrôle quand la programmation en prévoit quatre : un
  // rattrapage est un cas réel, et refuser obligerait à mentir sur la
  // programmation pour poser une date vraie.
  const s = signaux({ id: 'n', date: LUNDI }, { quota: 4, dejaDeCeType: 4 });
  assert.deepEqual(s.map((x) => x.type), ['quota-depasse']);
  assert.match(s[0].label, /5ᵉ.*prévoit 4/);

  // Le quatrième sur quatre passe sans un mot.
  assert.deepEqual(signaux({ id: 'n', date: LUNDI }, { quota: 4, dejaDeCeType: 3 }), []);
  // Sans quota connu, aucun signal inventé.
  assert.deepEqual(signaux({ id: 'n', date: LUNDI }, { dejaDeCeType: 99 }), []);
});

test('le rang se DÉDUIT des dates, il ne se stocke pas', () => {
  // Le stocker obligerait à renuméroter tout le trimestre à chaque date
  // déplacée — et déplacer une date est précisément ce que la validation
  // permet de discuter.
  const lot = [
    { id: 'c', date: '2026-11-10', state: 'validated' },
    { id: 'a', date: '2026-09-15', state: 'validated' },
    { id: 'b', date: '2026-10-05', state: 'proposed' },
  ];
  assert.deepEqual(rangDe(lot, 'a'), { rang: 1, total: 3 });
  assert.deepEqual(rangDe(lot, 'b'), { rang: 2, total: 3 });
  assert.deepEqual(rangDe(lot, 'c'), { rang: 3, total: 3 });
  assert.equal(rangDe(lot, 'inconnu'), null);

  // Déplacer la première après les autres la fait passer 3ᵉ, sans rien écrire.
  const bouge = lot.map((e) => (e.id === 'a' ? { ...e, date: '2026-12-01' } : e));
  assert.deepEqual(rangDe(bouge, 'a'), { rang: 3, total: 3 });
});

test('DÉPLACER UNE ÉVALUATION VALIDÉE LA RENVOIE EN ATTENTE', () => {
  // Ce qui avait été approuvé, c'était une date. La déplacer peut créer
  // ailleurs le conflit que la validation cherche à éviter.
  const validee = { state: 'validated', date: LUNDI };
  assert.equal(etatApresModification(validee, { date: MARDI }), 'proposed');

  // Préciser le sujet ne remet rien en cause : ni le jour, ni la charge.
  assert.equal(etatApresModification(validee, { title: 'Chapitres 1 à 3' }), 'validated');
  assert.equal(etatApresModification(validee, { date: LUNDI }), 'validated', 'même date = rien ne bouge');

  // Une proposée reste proposée ; une refusée ne se rouvre pas toute seule.
  assert.equal(etatApresModification({ state: 'proposed', date: LUNDI }, { date: MARDI }), 'proposed');
  assert.equal(etatApresModification({ state: 'refused', date: LUNDI }, { date: MARDI }), 'refused');
});

test('le vocabulaire des états est fermé', () => {
  assert.deepEqual([...EVALUATION_STATE_CODES], ['proposed', 'validated', 'refused']);
});
