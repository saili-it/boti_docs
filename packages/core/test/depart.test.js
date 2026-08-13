import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  refusDeDepart,
  departAutorise,
  derogationEffective,
  resteDu,
  MOTIFS_DE_REFUS,
} from '../src/depart/index.js';

const depart = (over = {}) => ({ decision: 'departed', solde: 0, documentsManquants: [], ...over });

/* ------------------------------------------------------------------ solde -- */

test('un solde à zéro laisse partir', () => {
  assert.equal(refusDeDepart(depart()), null);
  assert.equal(departAutorise(depart()), true);
});

test("un centime d'arrondi ne bloque personne", () => {
  // Les montants traversent des divisions (remise en %, échéancier sur 10 mois).
  // Un résidu de calcul n'est pas une dette, et bloquer là-dessus serait
  // incompréhensible au guichet.
  assert.equal(resteDu(0.0000001), false);
  assert.equal(refusDeDepart(depart({ solde: 0.0000001 })), null);
});

test('un vrai impayé bloque, et dit combien', () => {
  const r = refusDeDepart(depart({ solde: 2400, echeancesDues: 3 }));
  assert.equal(r.motif, MOTIFS_DE_REFUS.IMPAYE);
  assert.equal(r.montant, 2400);
  assert.equal(r.echeancesDues, 3);
  assert.equal(r.derogeable, true);
  assert.match(r.label, /2400\.00 DH/);
});

test('un solde négatif (trop-perçu) laisse partir', () => {
  // L'école doit de l'argent à la famille : ce n'est pas un motif de blocage.
  assert.equal(refusDeDepart(depart({ solde: -300 })), null);
});

/* -------------------------------------------------------------- documents -- */

test('un document de sortie manquant bloque et se nomme', () => {
  const r = refusDeDepart(depart({ documentsManquants: ['Certificat de radiation'] }));
  assert.equal(r.motif, MOTIFS_DE_REFUS.DOCUMENTS);
  assert.match(r.label, /Certificat de radiation/);
  assert.equal(r.derogeable, false);
});

test('AUCUNE dérogation ne lève le verrou des documents', () => {
  // C'est l'asymétrie qui justifie ce module : l'argent est une créance qu'on
  // peut abandonner, un document manquant est un fait administratif.
  const r = refusDeDepart(
    depart({ solde: 2400, documentsManquants: ['Livret scolaire'] }),
    { demandee: true, autorisee: true, motif: 'Dette abandonnée' }
  );
  assert.equal(r.motif, MOTIFS_DE_REFUS.DOCUMENTS);
  assert.equal(r.derogeable, false);
});

test('les documents sont annoncés AVANT l’argent', () => {
  // Sinon on ferait signer une dérogation à quelqu'un qui reste bloqué ensuite.
  const r = refusDeDepart(depart({ solde: 999, documentsManquants: ['Attestation'] }));
  assert.equal(r.motif, MOTIFS_DE_REFUS.DOCUMENTS);
});

/* ------------------------------------------------------------- dérogation -- */

test('la dérogation motivée par un ayant droit laisse partir', () => {
  const r = refusDeDepart(depart({ solde: 2400 }), {
    demandee: true, autorisee: true, motif: 'Créance abandonnée — famille partie à l’étranger',
  });
  assert.equal(r, null);
});

test('sans le droit finance:avoir, la dérogation est refusée', () => {
  const r = refusDeDepart(depart({ solde: 2400 }), {
    demandee: true, autorisee: false, motif: 'Un motif pourtant écrit',
  });
  assert.equal(r.motif, MOTIFS_DE_REFUS.DEROGATION_SANS_DROIT);
  assert.equal(r.derogeable, false);
});

test('le DROIT se vérifie avant le MOTIF', () => {
  // Reprocher un motif manquant à quelqu'un qui n'a pas le droit reviendrait à
  // l'envoyer écrire un texte pour rien.
  const r = refusDeDepart(depart({ solde: 2400 }), { demandee: true, autorisee: false, motif: '' });
  assert.equal(r.motif, MOTIFS_DE_REFUS.DEROGATION_SANS_DROIT);
});

test('un motif vide ou blanc ne vaut pas motif', () => {
  for (const motif of ['', '   ', '\n\t', undefined, null]) {
    const r = refusDeDepart(depart({ solde: 2400 }), { demandee: true, autorisee: true, motif });
    assert.equal(r.motif, MOTIFS_DE_REFUS.DEROGATION_SANS_MOTIF, `motif ${JSON.stringify(motif)}`);
  }
});

/* --------------------------------------------------------------- traçage -- */

test('une dérogation cochée sur un dossier SOLDÉ ne se grave pas', () => {
  // On ne trace pas un abandon de créance qui n'a pas eu lieu : la case a été
  // cochée par erreur, il n'y avait rien à abandonner.
  assert.equal(derogationEffective({ solde: 0 }, { demandee: true }), false);
  assert.equal(derogationEffective({ solde: 2400 }, { demandee: true }), true);
  assert.equal(derogationEffective({ solde: 2400 }, { demandee: false }), false);
});

/* ------------------------------------------------------------- garde-fous -- */

test("une décision qui n'est pas un départ est refusée d'emblée", () => {
  for (const decision of ['pending', 'passed', 'repeat', null]) {
    const r = refusDeDepart(depart({ decision }));
    assert.equal(r.motif, MOTIFS_DE_REFUS.PAS_UN_DEPART, `décision ${decision}`);
  }
});

test('un état vide REFUSE — le défaut ferme', () => {
  // Une absence d'information n'est pas une autorisation. Le même raisonnement
  // que le périmètre des classes : vide = rien, jamais tout.
  assert.notEqual(refusDeDepart(), null);
  assert.notEqual(refusDeDepart({}), null);
});
