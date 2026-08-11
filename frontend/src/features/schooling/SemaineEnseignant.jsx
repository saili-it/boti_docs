import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { creneaux, minutes } from '@boti/core/edt';

/**
 * La semaine d'un enseignant, toutes classes confondues.
 *
 * EN LECTURE SEULE, et c'est un choix. On déplace un cours sur l'emploi du
 * temps d'une CLASSE, où l'on voit ce que le déplacement libère et ce qu'il
 * bouscule ; ici on ne voit qu'un côté du problème, et déplacer à l'aveugle
 * créerait un trou dans la grille d'une classe qu'on ne regarde pas.
 *
 * Elle se déduit des mêmes cours que la grille d'une classe — aucune donnée en
 * double, aucun risque de divergence. Le bloc porte la CLASSE au lieu de
 * l'enseignant : c'est la seule chose qui change de sens quand on retourne le
 * point de vue.
 *
 * Extraite parce que deux écrans l'affichent — la fiche enseignant et l'onglet
 * de la fiche employé. Recopiée, l'une des deux aurait fini par montrer autre
 * chose que l'autre.
 */

const JOURS = [
  { iso: 1, label: 'Lundi', court: 'Lun' },
  { iso: 2, label: 'Mardi', court: 'Mar' },
  { iso: 3, label: 'Mercredi', court: 'Mer' },
  { iso: 4, label: 'Jeudi', court: 'Jeu' },
  { iso: 5, label: 'Vendredi', court: 'Ven' },
  { iso: 6, label: 'Samedi', court: 'Sam' },
  { iso: 7, label: 'Dimanche', court: 'Dim' },
];

/** Le texte lisible sur un fond donné — un rouge sombre veut du blanc. */
const encre = (bg, choisie) => {
  if (choisie) return choisie;
  const h = String(bg ?? '').replace('#', '');
  if (h.length !== 6) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111827' : '#ffffff';
};

export default function SemaineEnseignant({ canevas, cours = [], disponibilites = [], hauteur = '60vh' }) {
  const grille = useMemo(() => (canevas ? creneaux(canevas) : []), [canevas]);
  const jours = JOURS.filter((j) => (canevas?.teachingDays ?? []).includes(j.iso));

  if (!grille.length) return null;

  const debut = grille[0].minutes;
  const pas = (grille[1]?.minutes ?? debut + 30) - debut;
  const etendue = Math.max(1, grille.at(-1).minutes + pas - debut);
  const pct = (m) => ((m - debut) / etendue) * 100;

  return (
    <div className="overflow-x-auto">
      <div
        className="flex min-w-[640px] flex-col"
        style={{ height: `clamp(360px, ${hauteur}, 780px)` }}
      >
        <div
          className="grid shrink-0 border-b bg-muted/40"
          style={{ gridTemplateColumns: `48px repeat(${jours.length}, 1fr)` }}
        >
          <div />
          {jours.map((j) => (
            <div key={j.iso} className="border-l px-2 py-2 text-center text-[13px] font-semibold">
              {j.label}
            </div>
          ))}
        </div>

        <div
          className="grid min-h-0 flex-1 pt-2.5"
          style={{ gridTemplateColumns: `48px repeat(${jours.length}, 1fr)` }}
        >
          <div className="relative">
            {grille.map((cr, i) => (cr.minutes % 60 === 0 ? (
              <div
                key={cr.startTime}
                className={cn(
                  'absolute right-0 w-full pr-2 text-right text-[11px] font-semibold tabular-nums text-muted-foreground',
                  // Le premier ne se centre pas sur sa ligne : sa moitié haute
                  // déborderait dans l'en-tête des jours.
                  i > 0 && '-translate-y-1/2'
                )}
                style={{ top: `${(i / grille.length) * 100}%` }}
              >
                {cr.startTime}
              </div>
            ) : null))}
          </div>

          {jours.map((j, idx) => {
            const duJour = cours.filter((c) => c.weekday === j.iso);
            // Les heures où il s'est déclaré disponible : le contraste entre ce
            // qu'il a accepté de donner et ce qu'on lui a réellement posé est
            // exactement ce qu'on vient lire sur cette vue.
            const dispoJour = disponibilites.filter((d) => Number(d.weekday) === j.iso);

            return (
              <div key={j.iso} className={cn('relative border-l', idx % 2 === 1 && 'bg-muted/15')}>
                {dispoJour.map((d, k) => (
                  <div
                    key={k}
                    className="absolute inset-x-0 bg-emerald-500/[0.06]"
                    style={{
                      top: `${pct(minutes(d.startTime))}%`,
                      height: `${pct(minutes(d.endTime)) - pct(minutes(d.startTime))}%`,
                    }}
                    title={`Disponible ${d.startTime}–${d.endTime}${d.note ? ` · ${d.note}` : ''}`}
                  />
                ))}

                {grille.map((cr, i) => (
                  <div
                    key={cr.startTime}
                    className={cn(
                      'absolute inset-x-0',
                      cr.minutes % 60 === 0
                        ? 'border-b border-border/60'
                        : 'border-b border-dashed border-border/25'
                    )}
                    style={{ top: `${(i / grille.length) * 100}%`, height: `${100 / grille.length}%` }}
                  />
                ))}

                {duJour.map((c) => {
                  const h = pct(minutes(c.endTime)) - pct(minutes(c.startTime));
                  const bg = c.unite?.colorBg || '#64748b';
                  return (
                    <div
                      key={c.id}
                      className="absolute inset-x-1 flex flex-col justify-center overflow-hidden rounded-lg px-2 py-1 text-[11px] leading-snug ring-1 ring-white/25"
                      style={{
                        top: `calc(${pct(minutes(c.startTime))}% + 2px)`,
                        height: `calc(${h}% - 4px)`,
                        background: bg,
                        color: encre(bg, c.unite?.colorText),
                      }}
                      title={`${c.unite?.labelFr} · ${c.class?.displayName} · ${c.startTime}–${c.endTime}${c.room ? ` · ${c.room.name}` : ''}`}
                    >
                      {/* La CLASSE en premier : sur la vue d'un enseignant,
                          c'est ce qui change d'un bloc à l'autre. Son propre
                          nom serait répété trente fois. */}
                      <p className="truncate font-semibold">{c.class?.displayName}</p>
                      {h >= 8 && <p className="truncate opacity-85">{c.unite?.labelFr}</p>}
                      {h >= 13 && (
                        <p className="truncate tabular-nums opacity-70">
                          {c.startTime}–{c.endTime}{c.room ? ` · ${c.room.name}` : ''}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
