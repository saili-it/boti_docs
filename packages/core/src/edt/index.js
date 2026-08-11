/**
 * Poser un cours : où il tient, et ce qui l'en empêche.
 *
 * Ce module est PUR — il n'importe rien — parce que les deux côtés posent la
 * même question. L'écran doit griser une case AVANT qu'on y dépose un bloc, le
 * serveur doit répondre APRÈS. Écrite deux fois, la règle divergerait, et c'est
 * l'écran qui laisserait passer ce que le serveur refuse.
 *
 * Il s'importe côté navigateur par le sous-chemin `@boti/core/edt` : l'entrée
 * `.` de @boti/core embarque Prisma. Même montage que `@boti/core/seances`,
 * `@boti/core/hr` et `@boti/core/affectation`.
 *
 * LES HEURES SONT DES ÉTIQUETTES MURALES, « HH:MM ». Un emploi du temps est une
 * SEMAINE TYPE : le lundi de 8 h à 9 h n'a pas de date, et lui en donner une
 * aurait produit une ligne par occurrence, à regénérer à chaque vacance
 * déplacée.
 */

/** « 08:30 » → 510. Le seul format accepté ; tout le reste rend null. */
export function minutes(hhmm) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(hhmm ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** 510 → « 08:30 ». */
export function hhmm(mins) {
  const n = Number(mins);
  if (!Number.isFinite(n) || n < 0) return null;
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

/**
 * Deux cours se chevauchent-ils ?
 *
 * BORNES OUVERTES À LA FIN : un cours de 8 h à 9 h et un autre de 9 h à 10 h ne
 * se chevauchent PAS. La convention inverse interdirait deux cours consécutifs,
 * ce que fait toute école du monde, et rendrait la grille impossible à remplir.
 */
export function chevauche(a, b) {
  if (!a || !b || Number(a.weekday) !== Number(b.weekday)) return false;
  const a1 = minutes(a.startTime); const a2 = minutes(a.endTime);
  const b1 = minutes(b.startTime); const b2 = minutes(b.endTime);
  if (a1 == null || a2 == null || b1 == null || b2 == null) return false;
  return a1 < b2 && b1 < a2;
}

/** Les créneaux de la grille, du début à la fin de journée. */
export function creneaux({ dayStartTime = '08:00', dayEndTime = '18:00', slotMinutes = 30 } = {}) {
  const debut = minutes(dayStartTime);
  const fin = minutes(dayEndTime);
  const pas = Number(slotMinutes) || 30;
  if (debut == null || fin == null || fin <= debut || pas <= 0) return [];

  const out = [];
  for (let m = debut; m + pas <= fin; m += pas) {
    out.push({ startTime: hhmm(m), endTime: hhmm(m + pas), minutes: m });
  }
  return out;
}

/** Combien de cases de la grille un cours occupe — pour le dessiner. */
export function hauteur(cours, slotMinutes = 30) {
  const a = minutes(cours?.startTime); const b = minutes(cours?.endTime);
  const pas = Number(slotMinutes) || 30;
  if (a == null || b == null || b <= a) return 0;
  return Math.max(1, Math.round((b - a) / pas));
}

/**
 * Tout ce qui empêche de poser ce cours ici.
 *
 * Une LISTE et non un booléen : « ça ne va pas » n'aide personne à 17 h un
 * vendredi de septembre. Chaque conflit se nomme, et l'écran l'affiche tel
 * quel.
 *
 * SIGNALÉS, PAS INTERDITS. Une école pose sa grille en plusieurs passes et vit
 * une heure avec deux cours superposés en attendant de trancher ; bloquer
 * l'enregistrement l'obligerait à tout tenir en tête. Seule l'incohérence
 * matérielle — une fin avant le début — est refusée.
 *
 * L'ordre des motifs est figé, du plus grave au plus discutable : la classe
 * dédoublée est une faute, le dépassement d'heures une alerte.
 */
export function conflits(cours, {
  autres = [],
  canevas = null,
  disponibilites = null,
  disponibilitesRequises = false,
  maxHeuresJour = null,
} = {}) {
  const out = [];
  const debut = minutes(cours?.startTime);
  const fin = minutes(cours?.endTime);

  if (debut == null || fin == null || fin <= debut) {
    return [{ type: 'plage-invalide', label: 'Horaire invalide' }];
  }

  // Hors du canevas : la case n'existe pas sur la grille de l'école.
  if (canevas) {
    const ouverture = minutes(canevas.dayStartTime ?? '08:00');
    const fermeture = minutes(canevas.dayEndTime ?? '18:00');
    const jours = canevas.teachingDays?.length ? canevas.teachingDays : [1, 2, 3, 4, 5, 6];
    if (!jours.includes(Number(cours.weekday))) {
      out.push({ type: 'jour-ferme', label: "L'école ne travaille pas ce jour-là" });
    }
    if (debut < ouverture || fin > fermeture) {
      out.push({
        type: 'hors-journee',
        label: `Hors de la journée d'école (${canevas.dayStartTime ?? '08:00'}–${canevas.dayEndTime ?? '18:00'})`,
      });
    }
  }

  const memeJour = autres.filter((a) => a && a.id !== cours.id && chevauche(cours, a));

  for (const a of memeJour) {
    if (a.classId && a.classId === cours.classId) {
      out.push({
        type: 'classe-occupee',
        label: `La classe a déjà ${a.unite?.labelFr ?? 'un cours'} à cette heure`,
        cours: a,
      });
    }
    if (cours.employeeId && a.employeeId === cours.employeeId) {
      out.push({
        type: 'professeur-occupe',
        label: `L'enseignant est déjà en cours avec ${a.class?.displayName ?? 'une autre classe'}`,
        cours: a,
      });
    }
    if (cours.roomId && a.roomId === cours.roomId) {
      out.push({
        type: 'salle-occupee',
        label: `La salle est prise par ${a.class?.displayName ?? 'une autre classe'}`,
        cours: a,
      });
    }
  }

  // Les disponibilités déclarées de l'enseignant.
  //
  // UNE LISTE VIDE SE LIT DANS LES DEUX SENS, selon le contrat, et c'est tout
  // l'intérêt de `disponibilitesRequises`. Un permanent est là toute la
  // semaine : ne rien avoir déclaré n'empêche rien. UN VACATAIRE ENSEIGNE
  // AILLEURS — aucun vacataire n'est disponible à plein temps — donc vide veut
  // dire « on ne sait pas encore », pas « libre ». Le poser quelque part
  // reviendrait à inventer sa disponibilité.
  //
  // C'est la même règle que `canWorkAt` dans `@boti/core/hr`, qui la tenait
  // déjà côté RH pendant que ce moteur-ci laissait tout passer.
  if (cours.employeeId && Array.isArray(disponibilites)) {
    if (!disponibilites.length) {
      if (disponibilitesRequises) {
        out.push({
          type: 'disponibilites-non-saisies',
          label: "Vacataire : ses disponibilités ne sont pas saisies",
        });
      }
    } else {
      const duJour = disponibilites.filter((d) => Number(d.weekday) === Number(cours.weekday));
      const couvert = duJour.some(
        (d) => minutes(d.startTime) <= debut && minutes(d.endTime) >= fin
      );
      if (!couvert) {
        out.push({
          type: 'hors-disponibilite',
          label: duJour.length
            ? "Hors des heures où l'enseignant est disponible"
            : "L'enseignant n'est pas disponible ce jour-là",
        });
      }
    }
  }

  // Le plafond journalier du contrat — un vacataire qui enseigne ailleurs le
  // matin ne tient pas six heures d'affilée.
  if (cours.employeeId && maxHeuresJour != null) {
    const minutesDuJour = autres
      .filter((a) => a.id !== cours.id
        && a.employeeId === cours.employeeId
        && Number(a.weekday) === Number(cours.weekday))
      .reduce((s, a) => s + Math.max(0, (minutes(a.endTime) ?? 0) - (minutes(a.startTime) ?? 0)), 0);
    const total = minutesDuJour + (fin - debut);
    if (total > maxHeuresJour * 60) {
      out.push({
        type: 'plafond-journalier',
        label: `Dépasse le maximum de ${maxHeuresJour} h par jour de son contrat`,
      });
    }
  }

  return out;
}

/** Raccourci quand seule la réponse compte. */
export function peutPoser(cours, options) {
  return conflits(cours, options).length === 0;
}

/**
 * Ce qu'il reste à poser pour une classe, unité par unité.
 *
 * C'est la question qu'on pose devant une grille à moitié remplie, et à
 * laquelle une grille seule ne répond pas : elle montre ce qui EST posé, jamais
 * ce qui manque. La maquette dit ce qui est dû ; la différence est la liste de
 * travail.
 *
 * En MINUTES, comme les séances de la maquette : un bloc à poser doit être
 * exact, et 1 h 20 vaut 80 minutes là où 1,3333 heure n'existe pas.
 */
export function resteAPoser(maquette, cours) {
  const poseesParUnite = new Map();
  for (const c of cours ?? []) {
    const d = (minutes(c.endTime) ?? 0) - (minutes(c.startTime) ?? 0);
    if (d > 0) poseesParUnite.set(c.uniteId, (poseesParUnite.get(c.uniteId) ?? 0) + d);
  }

  return (maquette ?? []).map((m) => {
    const dues = Math.round((Number(m.heures) || 0) * 60);
    const posees = poseesParUnite.get(m.uniteId) ?? 0;
    return {
      uniteId: m.uniteId,
      unite: m.unite ?? null,
      minutesDues: dues,
      minutesPosees: posees,
      // Positif = il reste à poser ; négatif = on en a mis trop.
      minutesRestantes: dues - posees,
      // Les durées de séance que la maquette prévoit : ce sont les blocs qu'on
      // fait glisser, et non des heures à découper à la volée.
      seances: (m.seances ?? []).map((s) => s.minutes),
    };
  });
}
