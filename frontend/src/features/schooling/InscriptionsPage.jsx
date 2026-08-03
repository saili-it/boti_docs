import { useState } from 'react';
import { useNavigate } from 'react-router';
import { UserPlus, Link2, ClipboardCheck, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { inscriptionsResource } from '@/lib/resources';
import { copyText } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const STATUS_TABS = [
  { value: 'all', label: 'Tous' },
  { value: 'pending_validation', label: 'En attente' },
  { value: 'validated', label: 'À payer' },
  { value: 'completed', label: 'Complétées' },
  { value: 'rejected', label: 'Rejetées' },
];

const STATUS_LABEL = {
  pending_validation: 'en attente',
  validated: 'à payer',
  completed: 'complétée',
  rejected: 'rejetée',
};
const statusVariant = (s) =>
  s === 'completed' ? 'success' : s === 'validated' ? 'warning' : s === 'rejected' ? 'muted' : 'secondary';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

export default function InscriptionsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const [status, setStatus] = useState('all');

  const { data: inscriptions, isLoading } = inscriptionsResource.useList({
    type: 'new',
    ...(status === 'all' ? {} : { status }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          {!isLoading && (
            <p className="text-sm font-medium text-foreground">
              {inscriptions?.length ?? 0} inscription{(inscriptions?.length ?? 0) > 1 ? 's' : ''}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            Le dossier reste <em>en attente de validation</em>. À la validation, une facture
            est générée ; une fois payée et signée, le reçu est émis et l’élève est créé.
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => navigate('/prospects/new')}>
            <UserPlus className="h-4 w-4" /> Nouveau prospect
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <Button
            key={t.value}
            variant={status === t.value ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatus(t.value)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !inscriptions?.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {status === 'all' ? 'Aucune inscription.' : 'Aucune inscription avec ce statut.'}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidat</TableHead>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Année</TableHead>
                  <TableHead>Test</TableHead>
                  <TableHead>Facture</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {inscriptions.map((ins) => (
                  <TableRow
                    key={ins.id}
                    className="cursor-pointer transition-colors hover:bg-muted/40"
                    onClick={() => navigate(`/inscriptions/${ins.id}`)}
                  >
                    <TableCell className="font-medium">{ins.lastName} {ins.firstName}</TableCell>
                    <TableCell>{ins.level?.labelFr ?? '—'}</TableCell>
                    <TableCell>{ins.academicYear?.label ?? '—'}</TableCell>
                    <TableCell><TestCell inscription={ins} /></TableCell>
                    <TableCell>
                      {ins.facture ? (
                        <span className="text-sm">
                          {money(ins.facture.paidAmount)}/{money(ins.facture.totalAmount)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(ins.status)}>{STATUS_LABEL[ins.status] ?? ins.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      <ChevronRight className="ml-auto h-4 w-4" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Test status for an inscription: copy the public link (pending) or show score. */
function TestCell({ inscription }) {
  const attempt = inscription.testAttempts?.[0];
  if (!attempt) return <span className="text-muted-foreground">—</span>;

  const link = `${window.location.origin}/test/${attempt.token}`;
  const copy = async (e) => {
    e.stopPropagation(); // don't trigger the row's navigate to the fiche
    if (await copyText(link)) return toast.success('Lien du test copié');
    toast.error('Copie automatique impossible — copiez le lien affiché');
    window.prompt('Lien du test (Ctrl+C pour copier) :', link);
  };

  if (attempt.status === 'submitted') {
    const pct = attempt.scorePercent ?? 0;
    const variant = pct >= 50 ? 'success' : 'warning';
    return (
      <Badge variant={variant} title={`${attempt.score}/${attempt.maxScore}`}>
        <ClipboardCheck className="mr-1 h-3 w-3" />
        {attempt.score}/{attempt.maxScore} ({pct}%)
      </Badge>
    );
  }
  return (
    <Button variant="outline" size="sm" onClick={copy} title="Copier le lien du test">
      <Link2 className="mr-1 h-3.5 w-3.5" /> Lien test
    </Button>
  );
}
