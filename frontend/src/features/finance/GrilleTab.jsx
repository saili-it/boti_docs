import { useEffect, useMemo, useState } from 'react';
import { Save, GraduationCap, Wallet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import { useTuition, useSaveTuition } from './finance.api';

/** Tab 2 — Grille tarifaire = frais mensuel d'étude (scolarité) par niveau. */
export default function GrilleTab() {
  const canWrite = useAuthStore((s) => s.can('finance:write'));
  const { data: rows, isLoading } = useTuition();
  const save = useSaveTuition();

  const [draft, setDraft] = useState({});
  const [savingId, setSavingId] = useState(null);
  useEffect(() => {
    if (!rows) return;
    setDraft(Object.fromEntries(rows.map((r) => [r.levelId, r.monthlyTuition])));
  }, [rows]);

  const total = useMemo(
    () => Object.values(draft).reduce((s, v) => s + (Number(v) || 0), 0),
    [draft]
  );

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  const saveRow = (levelId) => {
    setSavingId(levelId);
    save.mutate(
      { levelId, monthlyTuition: Number(draft[levelId]) || 0 },
      {
        onSuccess: () => toast.success('Frais mensuel enregistré'),
        onError: (e) => toast.error(e.message || 'Échec'),
        onSettled: () => setSavingId(null),
      }
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Grille tarifaire</h2>
        <p className="text-sm text-muted-foreground">
          Le frais mensuel d'étude (scolarité) pour chaque niveau. Les autres prestations
          (transport, fournitures, inscription…) se gèrent dans l'onglet « Services ».
        </p>
      </div>

      {!rows?.length ? (
        <Card>
          <CardContent className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <GraduationCap className="h-4 w-4" />
            Aucun niveau. Créez des niveaux dans « Niveaux » d'abord.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2.5 text-left">Niveau</th>
                  <th className="px-4 py-2.5 text-left">Cycle</th>
                  <th className="px-4 py-2.5 text-left">Frais mensuel (DH)</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.levelId} className="border-b last:border-0 hover:bg-muted/20">
                    <td className="px-4 py-2.5 font-medium">{r.labelFr}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant="muted">{r.cycle}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1">
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                        <Input
                          type="number"
                          min={0}
                          className="h-9 w-32"
                          value={draft[r.levelId] ?? 0}
                          disabled={!canWrite}
                          onChange={(e) => setDraft((d) => ({ ...d, [r.levelId]: e.target.value }))}
                        />
                        <span className="text-xs text-muted-foreground">DH / mois</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {canWrite && (
                        <Button
                          size="icon"
                          variant="outline"
                          title="Enregistrer"
                          disabled={save.isPending && savingId === r.levelId}
                          onClick={() => saveRow(r.levelId)}
                        >
                          <Save className="h-4 w-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
