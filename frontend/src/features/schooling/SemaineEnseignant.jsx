import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  CalendarRange, Clock, DoorOpen, StickyNote, Users, CheckCircle2, AlertTriangle, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { creneaux, minutes, conflits } from '@boti/core/edt';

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
 *
 * Un bloc S'OUVRE : celui d'une séance courte ne tient que la classe, et le
 * reste — salle, note, durée — n'a nulle part où s'écrire. La fiche est en
 * CONSULTATION et renvoie vers l'emploi du temps de la classe pour modifier,
 * parce que c'est là qu'on voit ce qu'un déplacement bouscule.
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

const hm = (m) => (m % 60
  ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`
  : `${m / 60} h`);

/** Le texte lisible sur un fond donné — un rouge sombre veut du blanc. */
const encre = (bg, choisie) => {
  if (choisie) return choisie;
  const h = String(bg ?? '').replace('#', '');
  if (h.length !== 6) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111827' : '#ffffff';
};

export default function SemaineEnseignant({
  canevas, cours = [], disponibilites = [], hauteur = '60vh',
  disponibilitesRequises = false,
}) {
  const navigate = useNavigate();
  const [ouvert, setOuvert] = useState(null);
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
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setOuvert(c)}
                      className="absolute inset-x-1 flex flex-col justify-center overflow-hidden rounded-lg px-2 py-1 text-left text-[11px] leading-snug ring-1 ring-white/25 transition hover:ring-2 hover:ring-white/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
                      style={{
                        top: `calc(${pct(minutes(c.startTime))}% + 2px)`,
                        height: `calc(${h}% - 4px)`,
                        background: bg,
                        color: encre(bg, c.unite?.colorText),
                      }}
                      title="Ouvrir la séance"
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
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {ouvert && (
        <FicheSeance
          cours={ouvert}
          disponibilites={disponibilites}
          disponibilitesRequises={disponibilitesRequises}
          canevas={canevas}
          onClose={() => setOuvert(null)}
          onOuvrirClasse={() => navigate(`/emploi-du-temps?classId=${ouvert.classId}`)}
        />
      )}
    </div>
  );
}

/**
 * La séance, en CONSULTATION.
 *
 * Elle ne se modifie pas ici : le bouton mène à l'emploi du temps de la classe,
 * où l'on voit ce qu'un déplacement libère et ce qu'il bouscule.
 *
 * CE QU'ELLE APPORTE de plus que le bloc : la vérification que le cours tombe
 * dans les heures déclarées. Les disponibilités se saisissent APRÈS que les
 * cours sont posés aussi souvent qu'avant ; rétrécir une semaine laisse alors
 * des cours dehors, et rien ne le signalait — le conflit n'était calculé qu'au
 * moment de POSER. Il l'est ici avec la MÊME fonction.
 */
function FicheSeance({
  cours, disponibilites, disponibilitesRequises, canevas, onClose, onOuvrirClasse,
}) {
  const duree = minutes(cours.endTime) - minutes(cours.startTime);
  const jour = JOURS.find((j) => j.iso === cours.weekday);
  const couleur = cours.unite?.colorBg || '#64748b';

  // Seules les disponibilités sont regardées ici. Les occupations de classe et
  // de salle appartiennent à la grille d'où vient le cours ; cette vue n'en
  // montre qu'une partie, et signaler « salle libre » sur une vue qui ignore
  // les autres classes serait mentir par omission.
  const dehors = conflits(cours, { canevas, disponibilites, disponibilitesRequises })
    .filter((c) => c.type === 'hors-disponibilite' || c.type === 'disponibilites-non-saisies');

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <div className="mb-4 flex items-start gap-3">
        <span className="mt-0.5 h-10 w-1.5 shrink-0 rounded-full" style={{ background: couleur }} />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold tracking-tight">
            {cours.unite?.labelFr ?? 'Séance'}
          </h2>
          <p className="text-sm text-muted-foreground">
            {jour?.label} · {cours.startTime}–{cours.endTime} · {hm(duree)}
          </p>
        </div>
      </div>

      {!!dehors.length && (
        <div className="mb-4 space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <span className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5" /> Hors des heures déclarées
          </span>
          {dehors.map((c, i) => <p key={i}>{c.label}</p>)}
          <p className="opacity-80">
            Ce cours a probablement été posé avant que sa semaine ne soit restreinte.
          </p>
        </div>
      )}

      <div className="space-y-2.5 text-sm">
        <Ligne icone={Users} titre="Classe">{cours.class?.displayName ?? '—'}</Ligne>
        <Ligne icone={Clock} titre="Horaire">
          {cours.startTime} → {cours.endTime} ({hm(duree)})
        </Ligne>
        <Ligne icone={DoorOpen} titre="Salle">
          {cours.room?.name ?? <span className="text-muted-foreground">Aucune salle</span>}
        </Ligne>
        {cours.note && <Ligne icone={StickyNote} titre="Note">{cours.note}</Ligne>}
        {!dehors.length && !!(disponibilites ?? []).length && (
          <p className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            Dans ses heures déclarées disponibles.
          </p>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          <X className="h-4 w-4" /> Fermer
        </Button>
        <Button onClick={onOuvrirClasse}>
          <CalendarRange className="h-4 w-4" /> Emploi du temps de {cours.class?.displayName}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function Ligne({ icone: Icone, titre, children }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icone className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {titre}
        </p>
        <p className="truncate">{children}</p>
      </div>
    </div>
  );
}
