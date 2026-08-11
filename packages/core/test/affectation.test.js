import test from 'node:test';
import assert from 'node:assert/strict';
import {
  declareMatiere, horsSpecialite, proposables, nbMasques,
} from '../src/affectation/index.js';

/**
 * « Pour les mathématiques, ne proposer que les professeurs de mathématiques. »
 *
 * Ce que ces tests protègent, au-delà du filtre lui-même : les trois cas où
 * « que » ne veut PAS dire « seulement ceux-là ». Chacun a une raison, et
 * chacun casserait quelque chose de visible s'il disparaissait.
 */

const ARABE = { id: 'u-arabe', labelFr: 'Arabe' };
const MATHS = { id: 'u-maths', labelFr: 'Mathématiques' };
const SPORT = { id: 'u-sport', labelFr: 'Éducation physique' };

const fahine = { id: 'e1', lastName: 'FAHINE', unites: [ARABE, MATHS] };
const bennani = { id: 'e2', lastName: 'BENNANI', unites: [SPORT] };
const nouveau = { id: 'e3', lastName: 'NOUVEAU', unites: [] };
const equipe = [fahine, bennani, nouveau];

test('un professeur qui déclare la matière est proposé', () => {
  assert.equal(declareMatiere(fahine, ARABE.id), true);
  assert.equal(declareMatiere(fahine, MATHS.id), true);
  assert.equal(declareMatiere(bennani, ARABE.id), false);
});

test('une fiche VIDE veut dire « on ne sait pas », pas « aucune »', () => {
  // La distinction qui compte : ne rien savoir des matières de quelqu'un ne
  // doit pas le rendre inaffectable — une école remplit ses classes avant ses
  // fiches. C'est l'inverse du refus par défaut des disponibilités, et c'est
  // voulu.
  assert.equal(declareMatiere(nouveau, ARABE.id), true, 'proposé pour l’arabe');
  assert.equal(declareMatiere(nouveau, SPORT.id), true, 'et pour le sport');
  assert.equal(declareMatiere({ id: 'x' }, ARABE.id), true, 'sans champ du tout non plus');
  assert.equal(horsSpecialite(nouveau, ARABE.id), false, 'on ne sait pas qu’il fait autre chose');
});

test('on ne masque que ceux dont on SAIT qu’ils enseignent autre chose', () => {
  assert.equal(horsSpecialite(bennani, ARABE.id), true);
  assert.equal(horsSpecialite(fahine, SPORT.id), true);
  assert.equal(horsSpecialite(fahine, ARABE.id), false);
});

test('la liste ne propose que la spécialité, plus les fiches vides', () => {
  const arabe = proposables(equipe, ARABE.id);
  assert.deepEqual(arabe.map((c) => c.lastName), ['FAHINE', 'NOUVEAU']);
  assert.equal(nbMasques(equipe, ARABE.id), 1, 'BENNANI est masqué');

  const sport = proposables(equipe, SPORT.id);
  assert.deepEqual(sport.map((c) => c.lastName), ['BENNANI', 'NOUVEAU']);
});

test('LE PROFESSEUR DÉJÀ AFFECTÉ RESTE VISIBLE, même hors spécialité', () => {
  // L'assertion la plus importante du fichier. Sans cette règle, une
  // affectation existante s'afficherait vide dans la liste déroulante, et le
  // premier enregistrement l'effacerait sans que personne l'ait demandé.
  const liste = proposables(equipe, ARABE.id, { dejaAffecte: bennani.id });
  assert.deepEqual(liste.map((c) => c.lastName), ['FAHINE', 'BENNANI', 'NOUVEAU']);
  assert.equal(nbMasques(equipe, ARABE.id, { dejaAffecte: bennani.id }), 0);
});

test('« tous les professeurs » lève le filtre', () => {
  // Une école manque de monde et confie régulièrement une unité à quelqu'un
  // dont ce n'est pas le métier. Le filtre est un défaut, pas un verrou.
  const liste = proposables(equipe, ARABE.id, { tous: true });
  assert.equal(liste.length, 3);
  assert.equal(nbMasques(equipe, ARABE.id, { tous: true }), 0);
});

test('la liste rendue est une COPIE, jamais le tableau d’origine', () => {
  // Rendre le tableau reçu laisserait un appelant le trier en place et
  // réordonner la liste de tout le monde.
  const liste = proposables(equipe, ARABE.id, { tous: true });
  liste.reverse();
  assert.equal(equipe[0].lastName, 'FAHINE', 'l’ordre d’origine tient');
});

test('aucun candidat, ou une unité inconnue, ne fait pas exploser', () => {
  assert.deepEqual(proposables([], ARABE.id), []);
  assert.deepEqual(proposables(null, ARABE.id), []);
  assert.equal(nbMasques(null, ARABE.id), 0);
  // Une unité que personne ne déclare : seules les fiches vides subsistent.
  assert.deepEqual(
    proposables(equipe, 'u-inconnue').map((c) => c.lastName),
    ['NOUVEAU']
  );
});
