import { useMemo, useRef, useState } from 'react';
import {
  Plus, Tags, ChevronRight, ChevronDown, Pencil, Trash2, Upload, Image as ImageIcon,
  AlertTriangle, CornerDownRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { useAuthedFileUrl } from '@/features/schooling/documents.api';
import {
  rubriquesResource, useRubriquesArbre, useUploadRubriqueIcone,
  EXPENSE_CATEGORIES,
} from './expenses.api';

/**
 * Le paramétrage des rubriques de dépense.
 *
 * TROIS ÉTAGES, et seuls les deux derniers se règlent ici :
 *
 *   la CATÉGORIE     quatre, fixes, non modifiables — Personnel,
 *                    Fonctionnement, Investissement, Divers. C'est l'axe des
 *                    rapports : `Expense.category` alimente le récapitulatif.
 *   le REGROUPEMENT  « Salaires et compensations ». Libre.
 *   la SOUS-RUBRIQUE « avance sur salaire ». Libre, et c'est le dernier
 *                    niveau : le serveur refuse le troisième.
 *
 * Une dépense se saisit sur l'un OU l'autre des deux derniers — un
 * regroupement reste un libellé utilisable, pas seulement un dossier.
 */

const COULEURS = [
  '#7c3aed', '#2563eb', '#0891b2', '#059669', '#65a30d',
  '#ca8a04', '#ea580c', '#dc2626', '#db2777', '#475569',
];

/** La vignette d'une rubrique : son icône, ou sa couleur à défaut. */
function Icone({ rubrique, taille = 36 }) {
  const { data: url } = useAuthedFileUrl(
    `/files/rubrique/${rubrique?.id}/icone`,
    Boolean(rubrique?.id && rubrique?.icon)
  );
  const couleur = rubrique?.color || '#94a3b8';
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl"
      style={{ width: taille, height: taille, backgroundColor: url ? 'transparent' : `${couleur}1a` }}
    >
      {url
        ? <img src={url} alt="" className="h-full w-full object-contain" />
        : <Tags style={{ color: couleur }} className="h-1/2 w-1/2" />}
    </span>
  );
}

export default function ExpenseRubriquesTab() {
  const canWrite = useAuthStore((s) => s.can('finance:write'));
  const { data: arbre, isLoading } = useRubriquesArbre();
  const creer = rubriquesResource.useCreate();
  const modifier = rubriquesResource.useUpdate();
  const supprimer = rubriquesResource.useRemove();
  const uploadIcone = useUploadRubriqueIcone();

  const [ouverts, setOuverts] = useState({});
  const [edite, setEdite] = useState(null);   // { rubrique } | { category, parentId }
  const [aSupprimer, setASupprimer] = useState(null);

  const parCategorie = useMemo(() => {
    const m = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.code, []]));
    for (const r of arbre ?? []) (m[r.category] ??= []).push(r);
    return m;
  }, [arbre]);

  const total = (arbre ?? []).reduce((n, r) => n + 1 + (r.enfants?.length ?? 0), 0);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted/60" />)}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <strong className="tabular-nums text-foreground">{total}</strong> rubrique{total > 1 ? 's' : ''} sous
          les quatre catégories de dépense. Une rubrique peut en regrouper d’autres — deux niveaux au plus.
        </p>
        {canWrite && (
          <Button onClick={() => setEdite({ category: 'PERSONNEL', parentId: null })}>
            <Plus className="h-4 w-4" /> Nouvelle rubrique
          </Button>
        )}
      </div>

      {EXPENSE_CATEGORIES.map((cat) => {
        const racines = parCategorie[cat.code] ?? [];
        return (
          <Card key={cat.code} className="overflow-hidden rounded-2xl border shadow-sm">
            <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2.5">
              <span className="text-sm font-bold uppercase tracking-wide">{cat.label}</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {racines.reduce((n, r) => n + 1 + (r.enfants?.length ?? 0), 0)} rubrique(s)
              </span>
            </div>
            <CardContent className="p-0">
              {!racines.length ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                  Aucune rubrique sous « {cat.label} ». Les dépenses de cette catégorie se saisiront
                  sans libellé tant qu’il n’y en a pas.
                </p>
              ) : racines.map((r) => {
                const enfants = r.enfants ?? [];
                const ouvert = ouverts[r.id] ?? true;
                return (
                  <div key={r.id} className="border-b last:border-0">
                    <Ligne
                      rubrique={r}
                      canWrite={canWrite}
                      chevron={enfants.length ? (ouvert ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />) : null}
                      onChevron={() => setOuverts((o) => ({ ...o, [r.id]: !ouvert }))}
                      compteEnfants={enfants.length}
                      onAjouterEnfant={() => setEdite({ category: r.category, parentId: r.id })}
                      onEditer={() => setEdite({ rubrique: r })}
                      onSupprimer={() => setASupprimer(r)}
                    />
                    {ouvert && enfants.map((e) => (
                      <Ligne
                        key={e.id}
                        rubrique={e}
                        canWrite={canWrite}
                        enfant
                        onEditer={() => setEdite({ rubrique: e })}
                        onSupprimer={() => setASupprimer(e)}
                      />
                    ))}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        );
      })}

      {edite && (
        <DialogueRubrique
          etat={edite}
          onClose={() => setEdite(null)}
          racines={arbre ?? []}
          enregistrer={async (valeurs, fichier) => {
            const existe = edite.rubrique?.id;
            const res = existe
              ? await modifier.mutateAsync({ id: existe, ...valeurs })
              : await creer.mutateAsync(valeurs);
            const id = existe ?? res?.id ?? res?.rubrique?.id;
            if (fichier && id) await uploadIcone.mutateAsync({ id, file: fichier });
            toast.success(existe ? 'Rubrique modifiée' : 'Rubrique enregistrée');
            setEdite(null);
          }}
        />
      )}

      {aSupprimer && (
        <Dialog open onClose={() => setASupprimer(null)} className="max-w-md">
          <DialogHeader
            title={`Supprimer « ${aSupprimer.name} » ?`}
            description={
              aSupprimer.enfants?.length
                ? `Ses ${aSupprimer.enfants.length} sous-rubriques ne seront PAS supprimées : elles remonteront à la racine de la catégorie.`
                : 'Les dépenses déjà enregistrées gardent leur libellé — il est recopié sur chacune au moment de la saisie.'
            }
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setASupprimer(null)}>Annuler</Button>
            <Button
              variant="destructive"
              disabled={supprimer.isPending}
              onClick={() => supprimer.mutate(aSupprimer.id, {
                onSuccess: () => { toast.success('Rubrique supprimée'); setASupprimer(null); },
                onError: (e) => toast.error(e.message || 'Échec'),
              })}
            >
              <Trash2 className="h-4 w-4" /> Supprimer
            </Button>
          </DialogFooter>
        </Dialog>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ ligne -- */

function Ligne({
  rubrique, canWrite, enfant, chevron, onChevron, compteEnfants,
  onAjouterEnfant, onEditer, onSupprimer,
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 px-4 py-2.5 transition hover:bg-muted/40',
        enfant && 'bg-muted/20 pl-12'
      )}
    >
      {chevron ? (
        <button type="button" onClick={onChevron} className="text-muted-foreground hover:text-foreground">
          {chevron}
        </button>
      ) : enfant ? (
        <CornerDownRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      ) : (
        <span className="w-4" />
      )}

      <Icone rubrique={rubrique} taille={enfant ? 28 : 36} />

      <span className="min-w-0 flex-1">
        <span className={cn('block truncate', enfant ? 'text-sm' : 'font-semibold')}>
          {rubrique.name}
        </span>
        {!enfant && compteEnfants > 0 && (
          <span className="text-[11px] text-muted-foreground">
            {compteEnfants} sous-rubrique{compteEnfants > 1 ? 's' : ''}
          </span>
        )}
      </span>

      {/* Inactive : APLAT PLEIN, pas une teinte. Une rubrique désactivée
          disparaît des sélecteurs de saisie — c'est un fait, pas une nuance. */}
      {rubrique.isActive === false && (
        <span className="rounded-full bg-slate-500 px-2 py-0.5 text-[11px] font-bold text-white">
          inactive
        </span>
      )}

      {canWrite && (
        <span className="flex shrink-0 items-center gap-1">
          {!enfant && (
            <Button variant="ghost" size="icon" title="Ajouter une sous-rubrique" onClick={onAjouterEnfant}>
              <Plus className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" title="Modifier" onClick={onEditer}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" title="Supprimer" onClick={onSupprimer}>
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </span>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- dialogue -- */

function DialogueRubrique({ etat, racines, onClose, enregistrer }) {
  const r = etat.rubrique;
  const [name, setName] = useState(r?.name ?? '');
  const [category, setCategory] = useState(r?.category ?? etat.category ?? 'PERSONNEL');
  const [color, setColor] = useState(r?.color ?? COULEURS[0]);
  const [parentId, setParentId] = useState(r?.parentId ?? etat.parentId ?? '');
  const [isActive, setIsActive] = useState(r?.isActive !== false);
  const [fichier, setFichier] = useState(null);
  const [apercu, setApercu] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const inputRef = useRef(null);

  // Les regroupements possibles : ceux de la MÊME catégorie, jamais soi-même,
  // et jamais une rubrique qui a déjà des enfants — le serveur refuserait, et
  // proposer un choix qui sera refusé est pire que ne pas le proposer.
  const parents = racines.filter(
    (x) => x.category === category && x.id !== r?.id && !x.parentId
  );
  const aDesEnfants = (r?.enfants?.length ?? 0) > 0;

  const choisirFichier = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast.error('Le fichier doit être une image'); return; }
    if (f.size > 2 * 1024 * 1024) { toast.error('Icône trop lourde — 2 Mo au maximum'); return; }
    setFichier(f);
    setApercu(URL.createObjectURL(f));
  };

  const valide = name.trim().length >= 1;

  const soumettre = async () => {
    setEnvoi(true);
    try {
      await enregistrer(
        {
          name: name.trim(),
          category,
          color: color || null,
          parentId: parentId || null,
          isActive,
        },
        fichier
      );
    } catch (e) {
      toast.error(e.message || 'Échec de l’enregistrement');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title={r ? 'Modifier la rubrique' : 'Nouvelle rubrique'}
        description="Le titre s’affiche à la saisie d’une dépense. La couleur et l’icône servent à la reconnaître dans une longue liste."
      />

      <div className="space-y-4">
        <div className="space-y-1">
          <Label>Titre *</Label>
          <Input
            className="h-11"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Salaires et compensations, Loyer, Électricité…"
            autoFocus
          />
        </div>

        <div className="space-y-1">
          <Label>Catégorie de dépense *</Label>
          <Select className="h-11" value={category} onChange={(e) => { setCategory(e.target.value); setParentId(''); }}>
            {EXPENSE_CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
          </Select>
          <p className="text-[11px] text-muted-foreground">
            Les quatre catégories sont fixes : ce sont elles qui totalisent les rapports.
          </p>
        </div>

        <div className="space-y-1">
          <Label>Rangée sous</Label>
          <Select
            className="h-11"
            value={parentId}
            disabled={aDesEnfants}
            onChange={(e) => setParentId(e.target.value)}
          >
            <option value="">— Aucune : c’est un regroupement —</option>
            {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <p className="text-[11px] text-muted-foreground">
            {aDesEnfants
              ? 'Cette rubrique contient déjà des sous-rubriques : elle ne peut pas être rangée sous une autre.'
              : 'Deux niveaux au plus — une sous-rubrique n’en contient pas.'}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label>Couleur</Label>
          <div className="flex flex-wrap items-center gap-1.5">
            {COULEURS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn(
                  'h-8 w-8 rounded-lg border-2 transition',
                  color === c ? 'border-foreground scale-110' : 'border-transparent'
                )}
                style={{ backgroundColor: c }}
                title={c}
              />
            ))}
            <input
              type="color"
              value={color || '#7c3aed'}
              onChange={(e) => setColor(e.target.value)}
              className="h-8 w-10 cursor-pointer rounded-lg border bg-transparent"
              title="Une autre couleur"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Icône</Label>
          <div className="flex items-center gap-3">
            <span
              className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed"
              style={{ backgroundColor: `${color}12` }}
            >
              {apercu
                ? <img src={apercu} alt="" className="h-full w-full object-contain" />
                : r?.icon
                  ? <Icone rubrique={r} taille={56} />
                  : <ImageIcon className="h-6 w-6 text-muted-foreground" />}
            </span>
            <span className="min-w-0 flex-1">
              <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={choisirFichier} />
              <Button variant="outline" className="h-11" onClick={() => inputRef.current?.click()}>
                <Upload className="h-4 w-4" /> {r?.icon || apercu ? 'Remplacer' : 'Choisir une image'}
              </Button>
              <p className="mt-1 text-[11px] text-muted-foreground">
                PNG ou SVG, 2 Mo au plus. Sans icône, la couleur suffit à distinguer la rubrique.
              </p>
            </span>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          <span className="text-sm">
            <strong>Active</strong>{' '}
            <span className="text-muted-foreground">
              — une rubrique inactive n’apparaît plus à la saisie d’une dépense, mais les dépenses
              déjà enregistrées gardent leur libellé.
            </span>
          </span>
        </label>

        {!valide && (
          <p className="flex items-center gap-1.5 text-xs text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" /> Le titre est obligatoire.
          </p>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Annuler</Button>
        <Button disabled={!valide || envoi} onClick={soumettre}>
          {envoi ? 'Enregistrement…' : 'Enregistrer la rubrique'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
