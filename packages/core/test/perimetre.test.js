import test from 'node:test';
import assert from 'node:assert/strict';
import {
  perimetreClasses, autoriseClasse, perimetreVide, messagePerimetre,
} from '../src/perimetre/index.js';

/**
 * Le périmètre des classes.
 *
 * Ce que ces tests protègent avant tout : qu'aucune absence de donnée ne se
 * lise jamais comme « tout ». Un périmètre qui échoue ouvert ne se voit pas —
 * il n'y a pas de message d'erreur, pas d'écran vide, rien qu'un enseignant
 * qui consulte les élèves d'une classe qui n'est pas la sienne.
 */

test('LA RÈGLE ÉCHOUE FERMÉ — aucune donnée manquante n’ouvre l’école', () => {
  // Le cas qui compte : les affectations ne sont pas encore saisies. La
  // version naïve — « restreindre s'il en a » — rendrait ici l'école entière.
  const rentree = perimetreClasses({ employeeId: 'e1', classIdsAffectes: [] });
  assert.deepEqual(rentree, { toutes: false, classIds: [], raison: 'aucune-affectation' });

  // Un compte sans employé n'est le titulaire de rien.
  const orphelin = perimetreClasses({ employeeId: null, classIdsAffectes: ['c1'] });
  assert.equal(orphelin.toutes, false);
  assert.deepEqual(orphelin.classIds, [], 'les affectations d’un compte non rattaché ne comptent pas');

  // Et l'appel sans aucun argument — celui qu'un refactor maladroit produit —
  // ne donne rien non plus.
  assert.deepEqual(perimetreClasses(), { toutes: false, classIds: [], raison: 'compte-sans-employe' });
  assert.deepEqual(perimetreClasses({}), { toutes: false, classIds: [], raison: 'compte-sans-employe' });
});

test('la permission ouvre tout, et elle seule', () => {
  const p = perimetreClasses({ toutesLesClasses: true });
  assert.equal(p.toutes, true);
  assert.equal(autoriseClasse(p, 'n’importe-laquelle'), true);
  // Elle l'emporte même sans employé : la vie scolaire n'enseigne pas.
  assert.equal(perimetreClasses({ toutesLesClasses: true, employeeId: null }).toutes, true);
});

test('sans la permission, ses affectations et rien qu’elles', () => {
  const p = perimetreClasses({ employeeId: 'e1', classIdsAffectes: ['cB', 'cA', 'cA'] });
  assert.deepEqual(p.classIds, ['cA', 'cB'], 'dédoublonné et trié — un prof enseigne deux unités à la même classe');
  assert.equal(autoriseClasse(p, 'cA'), true);
  assert.equal(autoriseClasse(p, 'cC'), false, 'la classe du collègue reste fermée');
  assert.equal(autoriseClasse(p, null), false);
  assert.equal(autoriseClasse(null, 'cA'), false, 'pas de périmètre = pas d’accès');
});

test('« aucun résultat » et « aucun droit » ne se disent pas pareil', () => {
  // Les deux affichent une liste vide. Les confondre envoie l'utilisateur
  // chercher une donnée qu'on ne lui montrera jamais.
  const sansEmploye = perimetreClasses({});
  const sansAffectation = perimetreClasses({ employeeId: 'e1' });

  assert.equal(perimetreVide(sansEmploye), true);
  assert.equal(perimetreVide(sansAffectation), true);
  assert.equal(perimetreVide(perimetreClasses({ toutesLesClasses: true })), false);
  assert.equal(perimetreVide(perimetreClasses({ employeeId: 'e1', classIdsAffectes: ['c1'] })), false);

  // Et chacun nomme le geste correctif, qui n'est pas le même.
  assert.match(messagePerimetre(sansEmploye), /Comptes/);
  assert.match(messagePerimetre(sansAffectation), /Affectation/);
  assert.equal(messagePerimetre(perimetreClasses({ toutesLesClasses: true })), '');
});
