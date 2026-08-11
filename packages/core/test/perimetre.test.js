import test from 'node:test';
import assert from 'node:assert/strict';
import {
  perimetreClasses, autoriseClasse, autoriseSeance, perimetreVide, messagePerimetre,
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
  assert.deepEqual(rentree, {
    toutes: false, classIds: [], employeeId: 'e1', raison: 'aucune-affectation',
  });

  // Un compte sans employé n'est le titulaire de rien.
  const orphelin = perimetreClasses({ employeeId: null, classIdsAffectes: ['c1'] });
  assert.equal(orphelin.toutes, false);
  assert.deepEqual(orphelin.classIds, [], 'les affectations d’un compte non rattaché ne comptent pas');

  // Et l'appel sans aucun argument — celui qu'un refactor maladroit produit —
  // ne donne rien non plus.
  const nu = { toutes: false, classIds: [], employeeId: null, raison: 'compte-sans-employe' };
  assert.deepEqual(perimetreClasses(), nu);
  assert.deepEqual(perimetreClasses({}), nu);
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

test('UNE CLASSE PARTAGÉE N’EST PAS UNE SÉANCE PARTAGÉE', () => {
  // Le mardi, le CE1 a cinq heures d'arabe et une de français. Le professeur
  // de français a bien la classe dans son périmètre — mais l'appel des cinq
  // heures d'arabe ne lui revient pas, et il ne doit surtout pas pouvoir
  // réécrire celui qu'un collègue a saisi.
  const p = perimetreClasses({ employeeId: 'francais', classIdsAffectes: ['ce1'] });
  assert.equal(p.employeeId, 'francais', 'le périmètre sait à QUI il appartient');

  const sienne = { classId: 'ce1', employeeId: 'francais' };
  const duCollegue = { classId: 'ce1', employeeId: 'arabe' };
  assert.equal(autoriseClasse(p, 'ce1'), true, 'la classe, oui');
  assert.equal(autoriseSeance(p, sienne), true);
  assert.equal(autoriseSeance(p, duCollegue), false, 'la séance du collègue, non');

  // Une autre classe reste fermée, quel que soit l'enseignant.
  assert.equal(autoriseSeance(p, { classId: 'cp', employeeId: 'francais' }), false);
});

test('une séance SANS enseignant reste saisissable — c’est celle à rattraper', () => {
  const p = perimetreClasses({ employeeId: 'e1', classIdsAffectes: ['ce1'] });
  assert.equal(autoriseSeance(p, { classId: 'ce1', employeeId: null }), true);
  // Mais pas dans une classe qui n'est pas la sienne.
  assert.equal(autoriseSeance(p, { classId: 'cp', employeeId: null }), false);
});

test('la permission de tout voir passe outre — la vie scolaire saisit pour un absent', () => {
  const p = perimetreClasses({ toutesLesClasses: true, employeeId: null });
  assert.equal(autoriseSeance(p, { classId: 'peu-importe', employeeId: 'quelquun' }), true);
  // Et sans périmètre du tout, rien ne passe.
  assert.equal(autoriseSeance(null, { classId: 'ce1', employeeId: 'e1' }), false);
  assert.equal(autoriseSeance(p, null), false, 'pas de séance, pas d’accès');
});
