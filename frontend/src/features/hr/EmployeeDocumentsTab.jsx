import { useRef, useState } from 'react';
import {
  Paperclip, Upload, Trash2, FileText, Image as ImageIcon, Download, Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import {
  useEmployeeDocuments, useUploadEmployeeDocument, useDeleteEmployeeDocument,
} from './employee-documents.api';

/**
 * Les pièces du dossier : CV, CIN, diplôme, contrat signé, casier judiciaire…
 *
 * DÉPÔT LIBRE — on nomme la pièce au moment de la déposer, aucune liste n'est
 * déclarée à l'avance. Cet écran ne peut donc PAS dire qu'un dossier est
 * incomplet : personne n'a dit de quoi il devait être fait. C'est le choix de
 * l'école, et l'état vide le rappelle plutôt que de laisser croire à un oubli.
 */

const LIBELLES_COURANTS = ['CV', 'CIN', 'Diplôme', 'Contrat signé', 'Casier judiciaire', 'RIB'];

const poids = (o) => {
  if (!o) return '';
  if (o < 1024) return `${o} o`;
  if (o < 1024 * 1024) return `${Math.round(o / 1024)} Ko`;
  return `${(o / 1024 / 1024).toFixed(1)} Mo`;
};

const frDate = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');

export default function EmployeeDocumentsTab({ employee }) {
  const canWrite = useAuthStore((s) => s.can('employee:write'));
  const { data: docs, isLoading } = useEmployeeDocuments(employee?.id);
  const upload = useUploadEmployeeDocument(employee?.id);
  const retirer = useDeleteEmployeeDocument(employee?.id);

  const inputRef = useRef(null);
  const [label, setLabel] = useState('');
  const [aRetirer, setARetirer] = useState(null);

  const pretAEnvoyer = label.trim().length >= 2;

  const choisir = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) { toast.error('Fichier trop lourd — 15 Mo au maximum'); return; }
    upload.mutate(
      { file: f, label: label.trim() },
      {
        onSuccess: () => { toast.success(`« ${label.trim()} » déposé`); setLabel(''); },
        onError: (err) => toast.error(err.message || 'Échec du dépôt'),
      }
    );
  };

  /* Ouvrir une pièce : elle est servie par le backend, jeton compris — une URL
     nue ne suffit pas, et c'est voulu. */
  const ouvrir = async (doc) => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(api.fileUrl(`/files/employee-document/${doc.id}`), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Pièce introuvable');
      const url = URL.createObjectURL(await res.blob());
      window.open(url, '_blank', 'noopener');
      // On rend la mémoire, mais assez tard pour que l'onglet ait chargé.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      toast.error(e.message || "Impossible d'ouvrir la pièce");
    }
  };

  const liste = docs ?? [];

  return (
    <div className="space-y-4">
      {canWrite && (
        <Card className="rounded-2xl border shadow-sm">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center gap-2">
              <Paperclip className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-semibold">Déposer une pièce</span>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <Label className="text-xs">Nature de la pièce</Label>
                <Input
                  className="h-11"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="CV, CIN, Diplôme…"
                  maxLength={120}
                />
              </div>
              <input ref={inputRef} type="file" className="hidden" onChange={choisir} />
              <Button
                className="h-11"
                disabled={!pretAEnvoyer || upload.isPending}
                title={pretAEnvoyer ? undefined : "Nommez d'abord la pièce"}
                onClick={() => inputRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                {upload.isPending ? 'Dépôt…' : 'Choisir le fichier'}
              </Button>
            </div>

            {/* Les libellés courants : trois clics de moins, et surtout la même
                orthographe d'une fiche à l'autre — « CIN », « C.I.N » et
                « carte identité » ne se comptent pas ensemble. */}
            <div className="flex flex-wrap gap-1.5">
              {LIBELLES_COURANTS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLabel(l)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs font-semibold transition',
                    label === l ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'
                  )}
                >
                  {l}
                </button>
              ))}
            </div>

            <p className="text-[11px] text-muted-foreground">
              Le libellé est obligatoire : sans lui, il faut ouvrir chaque fichier pour savoir
              ce qu&apos;il contient. 15 Mo au maximum par pièce.
            </p>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted/60" />)}
        </div>
      ) : !liste.length ? (
        <Card className="rounded-2xl border-dashed shadow-none">
          <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
            <Paperclip className="h-7 w-7 text-muted-foreground" />
            <p className="font-semibold">Aucune pièce au dossier</p>
            <p className="max-w-md text-sm text-muted-foreground">
              {canWrite
                ? 'Déposez le CV, la CIN, les diplômes ou le contrat signé. Rien n’est obligatoire : l’école n’a pas déclaré de liste de pièces attendues, donc cet écran ne peut pas signaler un dossier incomplet.'
                : 'Aucune pièce n’a encore été déposée pour cet employé.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-2xl border shadow-sm">
          <CardContent className="p-0">
            {liste.map((d) => {
              const image = d.contentType?.startsWith('image/');
              const Icone = image ? ImageIcon : FileText;
              return (
                <div
                  key={d.id}
                  className="flex items-center gap-3 border-b px-4 py-3 last:border-0 hover:bg-muted/40"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                    <Icone className="h-5 w-5 text-muted-foreground" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{d.label}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {d.fileName}
                      {d.size ? ` · ${poids(d.size)}` : ''}
                      {' · '}{frDate(d.uploadedAt)}
                      {d.uploadedByLabel ? ` · ${d.uploadedByLabel}` : ''}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => ouvrir(d)}>
                    <Download className="h-4 w-4" /> Ouvrir
                  </Button>
                  {canWrite && (
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Retirer la pièce"
                      onClick={() => setARetirer(d)}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Une suppression de fichier ne se rattrape pas : on demande. */}
      {aRetirer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md rounded-2xl">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div>
                  <p className="font-bold">Retirer « {aRetirer.label} » ?</p>
                  <p className="text-sm text-muted-foreground">
                    Le fichier {aRetirer.fileName} sera définitivement supprimé. Il n’y a pas de
                    corbeille.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setARetirer(null)}>Annuler</Button>
                <Button
                  variant="destructive"
                  disabled={retirer.isPending}
                  onClick={() => retirer.mutate(aRetirer.id, {
                    onSuccess: () => { toast.success('Pièce retirée'); setARetirer(null); },
                    onError: (e) => toast.error(e.message || 'Échec'),
                  })}
                >
                  <Trash2 className="h-4 w-4" /> Retirer
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
