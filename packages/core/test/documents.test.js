import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONDITIONS,
  contexteDuDossier,
  conditionRemplie,
  pieceExigee,
  piecesExigees,
} from '../src/documents/index.js';

const acteDeNaissance = { id: 'a', name: 'Acte de naissance', required: true, requiredIf: null };
const radiation = {
  id: 'r',
  name: 'Certificat de radiation',
  required: true,
  requiredIf: CONDITIONS.PREVIOUS_SCHOOL,
};
const photo = { id: 'p', name: 'Photo', required: false, requiredIf: null };

/* ------------------------------------------------------- la provenance --- */

test('la provenance vient du dossier', () => {
  const c = contexteDuDossier({ previousSchool: 'Al Massira' });
  assert.equal(c.vientDUnAutreEtablissement, true);
});

test('à défaut, elle vient de la fiche élève — corrigée après l’admission', () => {
  const c = contexteDuDossier({ previousSchool: null, student: { previousSchool: 'Al Massira' } });
  assert.equal(c.vientDUnAutreEtablissement, true);
});

test('le dossier prime sur la fiche', () => {
  const c = contexteDuDossier({ previousSchool: 'Al Massira', student: { previousSchool: '' } });
  assert.equal(c.vientDUnAutreEtablissement, true);
});

test('un dossier sans provenance n’en a pas', () => {
  assert.equal(contexteDuDossier({}).vientDUnAutreEtablissement, false);
  assert.equal(contexteDuDossier({ previousSchool: null }).vientDUnAutreEtablissement, false);
});

// Un espace tapé par inadvertance déclencherait une exigence que personne ne
// saurait expliquer — et qu'on ne verrait pas à l'écran, le champ paraissant vide.
test('un champ rempli d’espaces ne vaut pas provenance', () => {
  assert.equal(contexteDuDossier({ previousSchool: '   ' }).vientDUnAutreEtablissement, false);
});

/* --------------------------------------------------------- la condition --- */

test('sans condition, la pièce est réclamée à tous', () => {
  assert.equal(conditionRemplie(null, {}), true);
  assert.equal(pieceExigee(acteDeNaissance, contexteDuDossier({})), true);
});

test('le certificat de radiation n’est réclamé qu’à celui qui vient d’ailleurs', () => {
  assert.equal(pieceExigee(radiation, contexteDuDossier({ previousSchool: 'Al Massira' })), true);
  assert.equal(pieceExigee(radiation, contexteDuDossier({})), false);
});

// C'est TOUT le propos : un enfant qui entre en petite section ne peut pas
// fournir un certificat de radiation, et un dossier éternellement incomplet
// apprend à l'équipe à ignorer le compteur.
test('l’enfant qui entre en petite section n’a rien à radier', () => {
  const exigees = piecesExigees([acteDeNaissance, radiation, photo], contexteDuDossier({}));
  assert.deepEqual(exigees.map((t) => t.name), ['Acte de naissance']);
});

test('celui qui vient d’ailleurs doit les deux', () => {
  const exigees = piecesExigees(
    [acteDeNaissance, radiation, photo],
    contexteDuDossier({ previousSchool: 'Al Massira' })
  );
  assert.deepEqual(exigees.map((t) => t.name), ['Acte de naissance', 'Certificat de radiation']);
});

/* ------------------------------------------------------- les garde-fous --- */

// La condition RÉTRÉCIT une obligation, elle ne l'invente pas. Sans cette
// asymétrie, `requiredIf` deviendrait une seconde façon de rendre obligatoire et
// l'écran de paramétrage aurait deux commandes qui se contredisent.
test('une pièce facultative le reste, même assortie d’une condition', () => {
  const facultativeConditionnelle = { required: false, requiredIf: CONDITIONS.PREVIOUS_SCHOOL };
  assert.equal(
    pieceExigee(facultativeConditionnelle, contexteDuDossier({ previousSchool: 'Al Massira' })),
    false
  );
});

// Mieux vaut réclamer une pièce à tort — visible, corrigeable — que relâcher une
// exigence en silence : personne ne remarque une exigence qui disparaît.
test('une condition inconnue ne désarme pas l’exigence', () => {
  const venuDuFutur = { required: true, requiredIf: 'fratrie_deja_inscrite' };
  assert.equal(pieceExigee(venuDuFutur, contexteDuDossier({})), true);
});

test('un type absent n’est jamais exigé', () => {
  assert.equal(pieceExigee(undefined, {}), false);
  assert.equal(pieceExigee(null, {}), false);
});
