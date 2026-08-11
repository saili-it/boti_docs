import test from 'node:test';
import assert from 'node:assert/strict';
import {
  minutes, hhmm, chevauche, creneaux, hauteur, conflits, peutPoser, resteAPoser,
} from '../src/edt/index.js';

/**
 * Le moteur de conflits de l'emploi du temps.
 *
 * Ce qu'il protège plus que le reste : que deux cours CONSÉCUTIFS ne soient pas
 * déclarés en conflit — la convention inverse rendrait toute grille impossible
 * à remplir — et que « ne pas savoir » ne soit jamais traité comme « non ».
 */

const LUNDI = 1;
const CANEVAS = { teachingDays: [1, 2, 3, 4, 5], dayStartTime: '08:00', dayEndTime: '18:00', slotMinutes: 30 };

const cours = (o) => ({ id: 'c0', classId: 'cl1', weekday: LUNDI, ...o });

test('deux cours CONSÉCUTIFS ne se chevauchent pas', () => {
  // La convention qui rendrait toute grille impossible à remplir si on la
  // ratait : 8h–9h puis 9h–10h est le cas le plus banal d'une journée.
  assert.equal(
    chevauche(cours({ startTime: '08:00', endTime: '09:00' }), cours({ id: 'x', startTime: '09:00', endTime: '10:00' })),
    false
  );
  assert.equal(
    chevauche(cours({ startTime: '08:00', endTime: '09:00' }), cours({ id: 'x', startTime: '08:59', endTime: '10:00' })),
    true,
    'une minute suffit'
  );
  assert.equal(
    chevauche(cours({ startTime: '08:00', endTime: '09:00' }), cours({ id: 'x', weekday: 2, startTime: '08:00', endTime: '09:00' })),
    false,
    'un autre jour ne chevauche rien'
  );
});

test('la grille se découpe au pas déclaré, sans déborder', () => {
  const g = creneaux({ dayStartTime: '08:00', dayEndTime: '10:00', slotMinutes: 30 });
  assert.deepEqual(g.map((c) => c.startTime), ['08:00', '08:30', '09:00', '09:30']);
  assert.equal(g.at(-1).endTime, '10:00', 'le dernier créneau finit pile à la fermeture');
  assert.deepEqual(creneaux({ dayStartTime: '10:00', dayEndTime: '08:00' }), [], 'plage inversée');
});

test('un cours occupe autant de cases que sa durée', () => {
  assert.equal(hauteur({ startTime: '08:00', endTime: '09:00' }, 30), 2);
  assert.equal(hauteur({ startTime: '08:00', endTime: '09:30' }, 30), 3);
  assert.equal(hauteur({ startTime: '08:00', endTime: '08:00' }, 30), 0, 'durée nulle');
});

test('un horaire impossible est refusé avant tout le reste', () => {
  const r = conflits(cours({ startTime: '10:00', endTime: '08:00' }), { canevas: CANEVAS });
  assert.deepEqual(r.map((x) => x.type), ['plage-invalide']);
});

test('hors du canevas : jour fermé, ou hors de la journée', () => {
  const samedi = conflits(cours({ weekday: 6, startTime: '08:00', endTime: '09:00' }), { canevas: CANEVAS });
  assert.ok(samedi.some((x) => x.type === 'jour-ferme'));

  const tard = conflits(cours({ startTime: '18:00', endTime: '19:00' }), { canevas: CANEVAS });
  assert.ok(tard.some((x) => x.type === 'hors-journee'));

  const bon = conflits(cours({ startTime: '08:00', endTime: '09:00' }), { canevas: CANEVAS });
  assert.deepEqual(bon, [], 'dans le canevas, rien à signaler');
});

test('les trois occupations : la classe, l’enseignant, la salle', () => {
  const existant = {
    id: 'c1', classId: 'cl1', employeeId: 'e1', roomId: 'r1',
    weekday: LUNDI, startTime: '08:00', endTime: '09:00',
    unite: { labelFr: 'Arabe' }, class: { displayName: 'CP RED' },
  };

  const memeClasse = conflits(
    cours({ id: 'n', classId: 'cl1', startTime: '08:30', endTime: '09:30' }),
    { autres: [existant], canevas: CANEVAS }
  );
  assert.ok(memeClasse.some((x) => x.type === 'classe-occupee'));

  const memeProf = conflits(
    cours({ id: 'n', classId: 'cl2', employeeId: 'e1', startTime: '08:30', endTime: '09:30' }),
    { autres: [existant], canevas: CANEVAS }
  );
  assert.ok(memeProf.some((x) => x.type === 'professeur-occupe'));

  const memeSalle = conflits(
    cours({ id: 'n', classId: 'cl2', roomId: 'r1', startTime: '08:30', endTime: '09:30' }),
    { autres: [existant], canevas: CANEVAS }
  );
  assert.ok(memeSalle.some((x) => x.type === 'salle-occupee'));

  // Le cours qu'on DÉPLACE ne se signale pas lui-même comme conflit.
  const soiMeme = conflits(
    { ...existant, startTime: '08:30', endTime: '09:30' },
    { autres: [existant], canevas: CANEVAS }
  );
  assert.deepEqual(soiMeme, []);
});

test('les conflits se NOMMENT, ils ne se résument pas à un booléen', () => {
  // « Ça ne va pas » n'aide personne à 17 h un vendredi de septembre.
  const existant = {
    id: 'c1', classId: 'cl1', employeeId: 'e1', roomId: 'r1',
    weekday: LUNDI, startTime: '08:00', endTime: '09:00',
    unite: { labelFr: 'Arabe' }, class: { displayName: 'CP RED' },
  };
  const r = conflits(
    cours({ id: 'n', classId: 'cl1', employeeId: 'e1', roomId: 'r1', startTime: '08:30', endTime: '09:30' }),
    { autres: [existant], canevas: CANEVAS }
  );
  assert.equal(r.length, 3, 'les trois occupations, séparément');
  assert.ok(r.every((x) => typeof x.label === 'string' && x.label.length > 5));
});

test('NE PAS SAVOIR n’est pas un conflit — pour un PERMANENT', () => {
  const c = cours({ employeeId: 'e1', startTime: '08:00', endTime: '09:00' });
  // Aucune disponibilité connue : un permanent est là toute la semaine.
  assert.deepEqual(conflits(c, { canevas: CANEVAS, disponibilites: null }), []);
  assert.deepEqual(conflits(c, { canevas: CANEVAS, disponibilites: [] }), []);
  // Aucun plafond connu non plus.
  assert.deepEqual(conflits(c, { canevas: CANEVAS, maxHeuresJour: null }), []);
});

test('AUCUN VACATAIRE N’EST DISPONIBLE À PLEIN TEMPS', () => {
  // L'assertion qui compte : un vacataire enseigne ailleurs, donc une liste
  // vide veut dire « on ne sait pas encore », pas « libre ». Le poser quelque
  // part reviendrait à inventer sa disponibilité.
  const c = cours({ employeeId: 'e1', startTime: '08:00', endTime: '09:00' });
  const r = conflits(c, { canevas: CANEVAS, disponibilites: [], disponibilitesRequises: true });
  assert.deepEqual(r.map((x) => x.type), ['disponibilites-non-saisies']);

  // Une fois déclarées, la règle redevient celle de tout le monde.
  const dispo = [{ weekday: LUNDI, startTime: '08:00', endTime: '12:00' }];
  assert.deepEqual(
    conflits(c, { canevas: CANEVAS, disponibilites: dispo, disponibilitesRequises: true }),
    []
  );
  const dehors = conflits(
    cours({ employeeId: 'e1', startTime: '14:00', endTime: '15:00' }),
    { canevas: CANEVAS, disponibilites: dispo, disponibilitesRequises: true }
  );
  assert.deepEqual(dehors.map((x) => x.type), ['hors-disponibilite']);

  // Et sans enseignant, la question ne se pose pas.
  assert.deepEqual(
    conflits(cours({ startTime: '08:00', endTime: '09:00' }), {
      canevas: CANEVAS, disponibilites: [], disponibilitesRequises: true,
    }),
    []
  );
});

test('les disponibilités déclarées deviennent les seules heures utilisables', () => {
  const dispo = [{ weekday: LUNDI, startTime: '08:00', endTime: '12:00' }];
  assert.equal(peutPoser(
    cours({ employeeId: 'e1', startTime: '08:00', endTime: '10:00' }),
    { canevas: CANEVAS, disponibilites: dispo }
  ), true);

  const debord = conflits(
    cours({ employeeId: 'e1', startTime: '11:00', endTime: '13:00' }),
    { canevas: CANEVAS, disponibilites: dispo }
  );
  assert.ok(debord.some((x) => x.type === 'hors-disponibilite'));

  const autreJour = conflits(
    cours({ employeeId: 'e1', weekday: 2, startTime: '08:00', endTime: '09:00' }),
    { canevas: CANEVAS, disponibilites: dispo }
  );
  assert.ok(autreJour.some((x) => x.type === 'hors-disponibilite'));
});

test('le plafond journalier compte les cours DÉJÀ posés ce jour-là', () => {
  const deja = [
    { id: 'a', classId: 'cl1', employeeId: 'e1', weekday: LUNDI, startTime: '08:00', endTime: '10:00' },
    { id: 'b', classId: 'cl2', employeeId: 'e1', weekday: LUNDI, startTime: '10:00', endTime: '12:00' },
  ];
  // 4 h déjà posées ; une cinquième heure dépasse un plafond de 4.
  const r = conflits(
    cours({ id: 'n', classId: 'cl3', employeeId: 'e1', startTime: '14:00', endTime: '15:00' }),
    { autres: deja, canevas: CANEVAS, maxHeuresJour: 4 }
  );
  assert.ok(r.some((x) => x.type === 'plafond-journalier'));

  // Un autre JOUR ne compte pas.
  const mardi = conflits(
    cours({ id: 'n', classId: 'cl3', employeeId: 'e1', weekday: 2, startTime: '14:00', endTime: '15:00' }),
    { autres: deja, canevas: CANEVAS, maxHeuresJour: 4 }
  );
  assert.deepEqual(mardi, []);
});

test('« ce qu’il reste à poser » se déduit de la maquette, jamais de la grille', () => {
  // Une grille montre ce qui EST posé ; elle ne dit jamais ce qui MANQUE.
  const maquette = [
    { uniteId: 'u-arabe', heures: 8, seances: [{ minutes: 60 }, { minutes: 60 }] },
    { uniteId: 'u-sport', heures: 2, seances: [{ minutes: 120 }] },
  ];
  const poses = [
    { uniteId: 'u-arabe', startTime: '08:00', endTime: '09:00' },
    { uniteId: 'u-arabe', startTime: '09:00', endTime: '10:00' },
  ];
  const reste = resteAPoser(maquette, poses);

  const arabe = reste.find((r) => r.uniteId === 'u-arabe');
  assert.equal(arabe.minutesDues, 480);
  assert.equal(arabe.minutesPosees, 120);
  assert.equal(arabe.minutesRestantes, 360, 'il reste 6 h');
  assert.deepEqual(arabe.seances, [60, 60], 'les blocs que la maquette prévoit');

  const sport = reste.find((r) => r.uniteId === 'u-sport');
  assert.equal(sport.minutesPosees, 0);
  assert.equal(sport.minutesRestantes, 120);
});

test('poser trop rend un reste NÉGATIF, il ne se rabote pas à zéro', () => {
  // Écrêter à zéro cacherait l'erreur : une heure de trop est aussi anormale
  // qu'une heure qui manque, et l'écran doit pouvoir la montrer.
  const reste = resteAPoser(
    [{ uniteId: 'u', heures: 1, seances: [] }],
    [{ uniteId: 'u', startTime: '08:00', endTime: '10:00' }]
  );
  assert.equal(reste[0].minutesRestantes, -60);
});

test('les heures murales se lisent et se réécrivent sans dériver', () => {
  assert.equal(minutes('08:30'), 510);
  assert.equal(minutes('8:30'), null, 'sans zéro de tête, on refuse plutôt que deviner');
  assert.equal(hhmm(minutes('14:05')), '14:05');
});
