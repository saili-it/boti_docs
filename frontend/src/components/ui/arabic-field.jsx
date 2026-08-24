import { useEffect, useRef, useState } from 'react';
import { Keyboard, Delete, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * Un champ arabe, avec son clavier.
 *
 * ------------------------------------------------------------------------
 * POURQUOI UN CLAVIER À L'ÉCRAN ALORS QUE WINDOWS EN A UN.
 * ------------------------------------------------------------------------
 * Le poste de la scolarité est un clavier AZERTY sans étiquettes arabes. Ajouter
 * la disposition arabe dans Windows la rend disponible, pas utilisable : on tape
 * à l'aveugle. Résultat observé partout où le champ existe déjà — il reste vide,
 * ou reçoit le nom en lettres latines, ce qui est pire qu'un vide puisque rien
 * ne le distingue d'une vraie saisie.
 *
 * Le clavier ci-dessous n'est pas une disposition complète : ce sont les lettres
 * d'un NOM (les 28 de l'alphabet, plus les formes hamzées et la tāʾ marbūṭa qui
 * finissent tant de prénoms). On ne saisit pas de phrase dans ce champ.
 *
 * L'insertion se fait AU CURSEUR, pas en fin de chaîne : on corrige une faute au
 * milieu d'un nom sans avoir à tout retaper.
 */

// Rangées pensées pour l'œil qui cherche une lettre, donc dans l'ordre de
// l'alphabet — et non dans celui d'un clavier arabe physique, que la personne
// qui a besoin de ce panneau ne connaît justement pas.
const RANGEES = [
  ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر'],
  ['ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف'],
  ['ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', 'ة', 'ى'],
  ['آ', 'أ', 'إ', 'ء', 'ؤ', 'ئ', 'ﻻ'],
];

export default function ArabicField({
  value = '',
  onChange,
  placeholder,
  className,
  disabled,
  invalid,
  ...rest
}) {
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const [ouvert, setOuvert] = useState(false);
  // La position du curseur au moment où l'on quitte le champ pour le panneau :
  // cliquer une touche fait perdre le focus, et sans cette mémoire chaque
  // lettre atterrirait en fin de chaîne.
  const caret = useRef(null);

  // Refermer au clic extérieur et à Échap — un panneau qui reste ouvert masque
  // le champ suivant du formulaire.
  useEffect(() => {
    if (!ouvert) return;
    const auClic = (e) => {
      if (panelRef.current?.contains(e.target) || inputRef.current?.contains(e.target)) return;
      setOuvert(false);
    };
    const auClavier = (e) => e.key === 'Escape' && setOuvert(false);
    document.addEventListener('mousedown', auClic);
    document.addEventListener('keydown', auClavier);
    return () => {
      document.removeEventListener('mousedown', auClic);
      document.removeEventListener('keydown', auClavier);
    };
  }, [ouvert]);

  const memoriserCaret = () => {
    const el = inputRef.current;
    if (el) caret.current = { start: el.selectionStart ?? value.length, end: el.selectionEnd ?? value.length };
  };

  /** Remplace la sélection courante (ou insère au curseur) et replace le curseur après. */
  const inserer = (texte) => {
    const el = inputRef.current;
    const { start, end } = caret.current ?? { start: value.length, end: value.length };
    const suivant = value.slice(0, start) + texte + value.slice(end);
    onChange(suivant);
    const pos = start + texte.length;
    caret.current = { start: pos, end: pos };
    // Après le rendu, sinon React réécrit la valeur et le curseur repart au bout.
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };

  /** Effacer : la sélection si elle existe, sinon le caractère avant le curseur. */
  const effacer = () => {
    const el = inputRef.current;
    const { start, end } = caret.current ?? { start: value.length, end: value.length };
    const [from, to] = start === end ? [Math.max(0, start - 1), end] : [start, end];
    if (from === to) return;
    const suivant = value.slice(0, from) + value.slice(to);
    onChange(suivant);
    caret.current = { start: from, end: from };
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(from, from);
    });
  };

  return (
    <div className="relative">
      <Input
        ref={inputRef}
        dir="rtl"
        lang="ar"
        className={cn('h-11 pl-11', invalid && 'border-destructive/60', className)}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onSelect={memoriserCaret}
        onKeyUp={memoriserCaret}
        onClick={memoriserCaret}
        onBlur={memoriserCaret}
        {...rest}
      />

      {/* Le bouton est à GAUCHE : le texte arabe se remplit depuis la droite, et
          un bouton posé de ce côté finirait sous les premières lettres tapées. */}
      {!disabled && (
        <button
          type="button"
          title="Clavier arabe"
          aria-label="Ouvrir le clavier arabe"
          aria-expanded={ouvert}
          onClick={() => { memoriserCaret(); setOuvert((o) => !o); }}
          className={cn(
            'absolute left-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 transition-colors',
            ouvert ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
        >
          <Keyboard className="h-4 w-4" />
        </button>
      )}

      {ouvert && (
        <div
          ref={panelRef}
          className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-2xl border bg-popover p-2.5 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Clavier arabe
            </span>
            <button
              type="button"
              title="Fermer"
              onClick={() => setOuvert(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div dir="rtl" className="space-y-1">
            {RANGEES.map((rangee, i) => (
              <div key={i} className="flex flex-wrap justify-center gap-1">
                {rangee.map((lettre) => (
                  <button
                    key={lettre}
                    type="button"
                    // onMouseDown plutôt que onClick : le clic commence par un
                    // blur du champ, et attendre le relâchement ferait perdre la
                    // position du curseur qu'on vient de mémoriser.
                    onMouseDown={(e) => { e.preventDefault(); inserer(lettre); }}
                    className="h-9 w-9 rounded-lg border border-border/70 bg-card text-base leading-none transition-colors hover:border-primary/40 hover:bg-primary/10 active:scale-95"
                  >
                    {lettre}
                  </button>
                ))}
              </div>
            ))}

            <div className="flex justify-center gap-1 pt-0.5">
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); inserer(' '); }}
                className="h-10 flex-1 rounded-lg border border-border/70 bg-card text-xs font-semibold transition-colors hover:border-primary/40 hover:bg-primary/10"
              >
                Espace
              </button>
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); effacer(); }}
                className="inline-flex h-10 w-16 items-center justify-center rounded-lg border border-border/70 bg-card transition-colors hover:border-destructive/40 hover:bg-destructive/10"
                title="Effacer"
              >
                <Delete className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
