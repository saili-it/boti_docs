import test from 'node:test';
import assert from 'node:assert/strict';
import {
  minutes, hhmm, overlaps, durationHours, currentContract,
  requiresAvailability, availabilityOn, canWorkAt, weeklyAvailableHours,
} from '../src/hr/index.js';

/**
 * La règle « qui peut travailler, quand ».
 *
 * Deux choses sont protégées ici plus que les autres : que le refus par DÉFAUT
 * soit du bon côté selon le contrat, et que deux cours consécutifs ne se
 * déclarent pas en conflit. La première est un garde-fou, la seconde rendrait
 * tout emploi du temps impossible à construire.
 */

const LUNDI = 1;

test('une heure murale se lit et se réécrit sans dériver', () => {
  assert.equal(minutes('08:30'), 510);
  assert.equal(minutes('00:00'), 0);
  assert.equal(minutes('23:59'), 1439);
  assert.equal(minutes('8:30'), null, 'sans zéro de tête, on refuse plutôt que deviner');
  assert.equal(minutes('24:00'), null);
  assert.equal(minutes(''), null);
  assert.equal(hhmm(510), '08:30');
  assert.equal(hhmm(minutes('14:05')), '14:05', 'aller-retour sans perte');
});

test('deux cours consécutifs NE se chevauchent PAS', () => {
  // La convention qui rendrait tout emploi du temps impossible si on la ratait.
  assert.equal(overlaps('08:00', '10:00', '10:00', '12:00'), false);
  assert.equal(overlaps('08:00', '10:00', '09:59', '12:00'), true, 'une minute suffit');
  assert.equal(overlaps('08:00', '12:00', '09:00', '10:00'), true, 'englobé');
  assert.equal(overlaps('09:00', '10:00', '08:00', '12:00'), true, 'englobant');
  assert.equal(overlaps('08:00', 'nawak', '09:00', '10:00'), false, 'une heure illisible ne dit pas oui');
});

test('la durée se compte en heures décimales', () => {
  assert.equal(durationHours('08:30', '10:00'), 1.5);
  assert.equal(durationHours('08:00', '08:00'), 0, 'une plage nulle vaut zéro');
  assert.equal(durationHours('10:00', '08:00'), 0, 'une plage inversée aussi, sans exploser');
});

/* -------------------------------------------------------------- contrats -- */

test('le contrat courant se déduit des dates, jamais d’un drapeau', () => {
  const contracts = [
    { id: 'a', kind: 'cdd', startDate: '2024-09-01', endDate: '2025-06-30' },
    { id: 'b', kind: 'vacataire', startDate: '2025-09-01', endDate: '2026-06-30' },
  ];
  assert.equal(currentContract(contracts, new Date('2026-01-15'))?.id, 'b');
  assert.equal(currentContract(contracts, new Date('2024-11-01'))?.id, 'a');
  assert.equal(currentContract(contracts, new Date('2025-07-15')), null, 'entre deux, aucun');
  assert.equal(currentContract(contracts, new Date('2023-01-01')), null, 'avant le premier, aucun');
  assert.equal(currentContract([], new Date()), null);
});

test('un CDI sans date de fin reste courant', () => {
  const c = [{ id: 'x', kind: 'cdi', startDate: '2020-09-01', endDate: null }];
  assert.equal(currentContract(c, new Date('2030-05-05'))?.id, 'x');
});

test('deux contrats éligibles : le plus récemment commencé gagne', () => {
  // Un renouvellement saisi en double, ça arrive. Le résultat ne doit pas
  // dépendre de l'ordre de lecture de la base.
  const c = [
    { id: 'vieux', kind: 'cdd', startDate: '2025-09-01', endDate: '2026-06-30' },
    { id: 'neuf', kind: 'cdi', startDate: '2026-01-01', endDate: null },
  ];
  assert.equal(currentContract(c, new Date('2026-03-01'))?.id, 'neuf');
  assert.equal(currentContract([...c].reverse(), new Date('2026-03-01'))?.id, 'neuf');
});

/* -------------------------------------------------------- disponibilités -- */

test('seul le vacataire exige des disponibilités saisies', () => {
  assert.equal(requiresAvailability({ kind: 'vacataire' }), true);
  assert.equal(requiresAvailability({ kind: 'cdi' }), false);
  assert.equal(requiresAvailability({ kind: 'cdd' }), false);
  assert.equal(requiresAvailability(null), false, 'sans contrat, on n’invente pas une contrainte');
});

test('LE DÉFAUT VIDE SE LIT DANS LES DEUX SENS, SELON LE CONTRAT', () => {
  // C'est l'assertion la plus importante du fichier. Un vacataire sans
  // disponibilités saisies ne veut pas dire « libre » mais « on ne sait pas
  // encore » — et un garde-fou qui échoue OUVERT n'est pas un garde-fou.
  const permanent = canWorkAt({ contract: { kind: 'cdi' }, availability: [] }, LUNDI, '08:00', '10:00');
  assert.equal(permanent.ok, true, 'un permanent est là par défaut');

  const vacataire = canWorkAt({ contract: { kind: 'vacataire' }, availability: [] }, LUNDI, '08:00', '10:00');
  assert.equal(vacataire.ok, false, 'un vacataire est refusé par défaut');
  assert.equal(vacataire.reason, 'non-saisies');
  assert.equal(vacataire.label, 'Disponibilités non saisies', 'et le motif est affichable tel quel');
});

test('des plages déclarées deviennent les SEULS moments utilisables', () => {
  const dispo = {
    contract: { kind: 'cdi' }, // même un permanent : déclarer, c'est restreindre
    availability: [
      { weekday: 1, startTime: '08:00', endTime: '12:00' },
      { weekday: 3, startTime: '14:00', endTime: '17:00' },
    ],
  };
  assert.equal(canWorkAt(dispo, 1, '08:00', '10:00').ok, true, 'dans la plage');
  assert.equal(canWorkAt(dispo, 1, '08:00', '12:00').ok, true, 'exactement la plage');

  const debord = canWorkAt(dispo, 1, '11:00', '13:00');
  assert.equal(debord.ok, false, 'un cours à cheval est refusé ENTIÈREMENT');
  assert.equal(debord.reason, 'hors-plage');

  const mardi = canWorkAt(dispo, 2, '08:00', '10:00');
  assert.equal(mardi.ok, false, 'un jour non déclaré est fermé');
  assert.equal(mardi.reason, 'jour-non-declare');
});

test('une plage demandée doit tenir dans UNE seule plage déclarée', () => {
  // Deux plages qui se touchent ne se recollent pas : entre les deux il y a une
  // pause, et un cours posé à cheval dessus se tiendrait pendant la pause.
  const dispo = {
    contract: { kind: 'vacataire' },
    availability: [
      { weekday: 1, startTime: '08:00', endTime: '10:00' },
      { weekday: 1, startTime: '10:15', endTime: '12:00' },
    ],
  };
  assert.equal(canWorkAt(dispo, 1, '08:00', '10:00').ok, true);
  assert.equal(canWorkAt(dispo, 1, '10:15', '12:00').ok, true);
  assert.equal(canWorkAt(dispo, 1, '09:00', '11:00').ok, false, 'à cheval sur la pause');
});

test('une plage invalide est refusée avant tout le reste', () => {
  const r = canWorkAt({ contract: { kind: 'cdi' } }, 1, '10:00', '08:00');
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'plage-invalide');
});

test('les plages d’un jour sortent triées, quel que soit l’ordre saisi', () => {
  const rows = [
    { weekday: 1, startTime: '14:00', endTime: '16:00' },
    { weekday: 2, startTime: '08:00', endTime: '10:00' },
    { weekday: 1, startTime: '08:00', endTime: '12:00' },
  ];
  const lundi = availabilityOn(rows, 1);
  assert.deepEqual(lundi.map((r) => r.startTime), ['08:00', '14:00']);
  assert.equal(availabilityOn(rows, 7).length, 0);
  assert.equal(availabilityOn(null, 1).length, 0);
});

test('le volume déclaré se somme sur la semaine', () => {
  const rows = [
    { weekday: 1, startTime: '08:00', endTime: '12:00' },
    { weekday: 3, startTime: '14:00', endTime: '16:30' },
  ];
  assert.equal(weeklyAvailableHours(rows), 6.5);
  assert.equal(weeklyAvailableHours([]), 0);
});
