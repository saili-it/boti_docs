import { Plus, Save, FileSpreadsheet } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Les pièces partagées par les écrans du référentiel — Unités et Matières.
 *
 * Elles vivaient dans une page à onglets ; les deux écrans étant désormais
 * séparés, les recopier aurait donné deux interrupteurs qui finissent par ne
 * plus avoir la même couleur.
 */

/** L'interrupteur vert de l'écran de référence. */
export function Toggle({ checked, onChange, disabled, title }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!checked}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
        checked ? 'bg-emerald-400' : 'bg-gray-300',
        disabled && 'cursor-not-allowed opacity-60'
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[1.4rem]' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

/** Le bouton d'enregistrement d'une ligne — rond, sombre, une disquette. */
export function SaveButton({ disabled, onClick }) {
  return (
    <button
      type="button"
      title="Enregistrer"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f1b3d] text-white transition-opacity',
        disabled ? 'cursor-not-allowed opacity-30' : 'hover:opacity-90'
      )}
    >
      <Save className="h-4 w-4" />
    </button>
  );
}

/**
 * L'en-tête : le titre, l'avertissement Massar, et les deux boutons.
 *
 * L'avertissement est en ROUGE et permanent tant qu'il reste des titres Massar
 * à renseigner. C'est le choix de la plateforme de référence, et il est bon :
 * cette colonne bloquera l'export des notes en fin de trimestre, et on préfère
 * le dire des mois à l'avance plutôt que le jour où l'export échoue.
 */
export function GestionHeader({ title, missing, total, what, onAdd, onExport, canWrite, addLabel }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {missing > 0 && (
          <p className="mt-1 text-sm text-red-600">
            {missing} {what}{missing > 1 ? 's' : ''} active{missing > 1 ? 's' : ''} sans la colonne
            Massar. Cette information est nécessaire pour l'export des notes.
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {canWrite && (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0f1b3d] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> {addLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onExport}
          disabled={!total}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted/60 disabled:opacity-50"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel
        </button>
      </div>
    </div>
  );
}

/** Les colonnes sont séparées par un filet, comme sur les captures. */
export const COL = 'border-l border-border/60 first:border-l-0';
export const HEAD = cn(COL, 'text-center font-semibold text-foreground');
