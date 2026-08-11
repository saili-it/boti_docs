import { Info } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';

/**
 * « Vous ne voyez que vos classes » — dit une fois, à l'endroit où ça compte.
 *
 * Sans ce bandeau, un enseignant sans affectation voit une liste vide et
 * conclut que l'école n'a pas de classes. Il ne verra jamais de message
 * d'erreur : le filtrage n'est pas une panne, et une liste vide ne se
 * distingue pas d'une école vide.
 *
 * Il ne s'affiche qu'à qui EST restreint — la permission suffit à le savoir,
 * sans aller le demander au serveur.
 */
export default function PerimetreNote({ vide = false, quoi = 'classes' }) {
  const voitTout = useAuthStore((s) => s.can('class:allClasses'));
  if (voitTout) return null;

  return (
    <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        {vide ? (
          <>
            <strong>Aucune classe ne vous est affectée.</strong> Vous ne voyez que les {quoi} des
            classes où vous enseignez — la liste est donc vide, et non l'établissement. Demandez
            votre affectation au responsable pédagogique ; si vous venez d'être recruté, vérifiez
            aussi que votre compte est bien rattaché à votre fiche employé.
          </>
        ) : (
          <>Vous voyez les {quoi} des classes qui vous sont affectées, pas ceux de tout l'établissement.</>
        )}
      </span>
    </div>
  );
}
