import { useEffect, useState } from 'react';
import { CalendarClock, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { useRecouvrementSettings, useUpdateRecouvrementSettings } from './finance.api';

/** Le jour du mois où une échéance non réglée bascule en impayé. */
const chaseDay = (grace) => Number(grace || 0) + 1;

/**
 * La tolérance de paiement de l'établissement.
 *
 * Une échéance ne porte pas de date d'exigibilité : elle porte `period`, le 1er
 * du mois qu'elle couvre. Ce réglage est ce qui transforme « septembre 2026 »
 * en une date que le parent peut lire et que le recouvrement peut appliquer.
 *
 * Il vit ici plutôt que dans un menu déroulant de l'écran de recouvrement :
 * c'était un filtre re-choisi à chaque consultation, remis à zéro au
 * rechargement, donc deux clercs voyaient deux listes d'impayés différentes le
 * même jour et aucun rapport n'était reproductible.
 */
export default function RecouvrementSettingsTab() {
  const canWrite = useAuthStore((s) => s.can('finance:write'));
  const { data, isLoading } = useRecouvrementSettings();
  const save = useUpdateRecouvrementSettings();
  const [grace, setGrace] = useState('');

  // Le champ suit la valeur enregistrée tant que personne n'y a touché.
  useEffect(() => {
    if (data) setGrace(String(data.paymentGraceDays ?? 0));
  }, [data]);

  const value = Number(grace || 0);
  const valid = Number.isInteger(value) && value >= 0 && value <= 60;
  const dirty = data && value !== (data.paymentGraceDays ?? 0);

  const submit = () =>
    save.mutate(
      { paymentGraceDays: value },
      {
        onSuccess: () => toast.success('Tolérance enregistrée'),
        onError: (e) => toast.error(e.message || "Échec de l'enregistrement"),
      }
    );

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Politique de relance</h2>
        <p className="text-sm text-muted-foreground">
          À partir de quand un mois non réglé compte comme impayé.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Tolérance après le 1er du mois</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  max={60}
                  className="w-24"
                  value={grace}
                  disabled={!canWrite}
                  onChange={(e) => setGrace(e.target.value)}
                />
                <span className="text-sm text-muted-foreground">jours</span>
              </div>
            </div>
            {canWrite && (
              <Button onClick={submit} disabled={!valid || !dirty || save.isPending}>
                <Save className="h-4 w-4" />
                {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
            )}
          </div>

          {!valid && (
            <p className="text-xs text-destructive">
              Entre 0 et 60 jours. Au-delà, ce n'est plus une tolérance mais une échéance décalée
              d'un mois — il faudrait alors le dire ainsi dans la grille.
            </p>
          )}

          {/* Ce que le réglage produit, en toutes lettres : le nombre seul se lit
              de deux façons opposées (« payable le 10 » ou « relancé le 10 »). */}
          <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/25 p-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CalendarClock className="h-4 w-4" />
            </span>
            <div className="text-sm">
              {value > 0 ? (
                <>
                  <p>
                    Le mois de septembre est <strong>à régler au plus tard le {value} septembre</strong>.
                  </p>
                  <p className="text-muted-foreground">
                    Il apparaît dans les impayés à partir du {chaseDay(value)}.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Le mois de septembre est <strong>exigible dès le 1er septembre</strong>.
                  </p>
                  <p className="text-muted-foreground">
                    Il apparaît dans les impayés le jour même.
                  </p>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Ce réglage décide de trois choses : qui figure dans « À relancer », la date limite affichée
        sur l'échéancier de chaque élève, et le montant « reste à recouvrer » des rapports. Il ne
        change aucun montant — seulement le moment où une somme due devient une somme en retard.
      </p>
    </div>
  );
}
