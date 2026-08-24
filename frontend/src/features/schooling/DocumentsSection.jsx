import { useRef } from 'react';
import { Upload, FileCheck, Trash2, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import {
  useDocumentChecklist,
  useUploadDocument,
  useDeleteDocument,
  useStudentDocumentChecklist,
  useUploadStudentDocument,
  useDeleteStudentDocument,
} from './documents.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * The document checklist + upload/replace/view/delete. Works in two modes:
 *  - inscription dossier:  pass `inscriptionId`
 *  - student (Students pg): pass `studentId` (resolves to their inscription)
 * Files go to MinIO via the backend.
 */
export default function DocumentsSection({ inscriptionId, studentId, canWrite }) {
  const byStudent = Boolean(studentId);

  // Two hook sets; only the active mode's queries are enabled.
  const insChecklist = useDocumentChecklist(byStudent ? null : inscriptionId);
  const stuChecklist = useStudentDocumentChecklist(studentId, byStudent);
  const insUpload = useUploadDocument(inscriptionId);
  const stuUpload = useUploadStudentDocument(studentId);
  const insRemove = useDeleteDocument(inscriptionId);
  const stuRemove = useDeleteStudentDocument(studentId);

  const { data: checklist, isLoading } = byStudent ? stuChecklist : insChecklist;
  const upload = byStudent ? stuUpload : insUpload;
  const remove = byStudent ? stuRemove : insRemove;

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement des documents…</p>;
  if (!checklist?.length) {
    return (
      <p className="rounded-md border p-3 text-sm text-muted-foreground">
        Aucun type de document configuré. Ajoutez-en dans Paramètres → Documents requis.
      </p>
    );
  }

  const provided = checklist.filter((c) => c.document).length;
  const requiredMissing = checklist.filter((c) => c.required && !c.document).length;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">Documents ({provided}/{checklist.length})</span>
        {requiredMissing > 0 && (
          <Badge variant="warning">{requiredMissing} obligatoire(s) manquant(s)</Badge>
        )}
      </div>
      <div className="overflow-hidden rounded-md border">
        {checklist.map((c) => (
          <DocRow
            key={c.documentTypeId}
            item={c}
            canWrite={canWrite}
            uploading={upload.isPending}
            onUpload={(file) =>
              upload.mutate(
                { documentTypeId: c.documentTypeId, file },
                {
                  onSuccess: () => toast.success(`${c.name} téléversé`),
                  onError: (e) => toast.error(e.message || 'Échec du téléversement'),
                }
              )
            }
            onDelete={() =>
              remove.mutate(c.document.id, {
                onSuccess: () => toast.success('Document supprimé'),
                onError: (e) => toast.error(e.message || 'Échec'),
              })
            }
          />
        ))}
      </div>
    </div>
  );
}

function DocRow({ item, canWrite, uploading, onUpload, onDelete }) {
  const inputRef = useRef(null);
  const has = Boolean(item.document);

  const view = async () => {
    // Auth-protected file → fetch as blob with the token, open in a new tab.
    const token = useAuthStore.getState().token;
    const res = await fetch(api.fileUrl(`/files/document/${item.document.id}`), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return toast.error('Impossible d’ouvrir le document');
    const url = URL.createObjectURL(await res.blob());
    window.open(url, '_blank');
  };

  return (
    <div className="flex items-center justify-between border-b px-3 py-2 last:border-0">
      <div className="flex items-center gap-2 text-sm">
        {has ? <FileCheck className="h-4 w-4 text-green-600" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
        <span className="font-medium">{item.name}</span>
        {/* Trois cas, pas deux. Une pièce conditionnelle que ce dossier ne doit
            PAS fournir n'est pas « optionnelle » : elle est sans objet ici, et
            le dire évite qu'on la réclame quand même à la famille par excès de
            zèle — ou qu'on la croie oubliée. */}
        {item.required ? (
          <Badge variant="secondary">Obligatoire</Badge>
        ) : item.requiredIf === 'previous_school' ? (
          <Badge variant="muted" title="Réclamée seulement aux élèves venant d’un autre établissement — celui-ci n’en a pas.">
            Sans objet ici
          </Badge>
        ) : (
          <Badge variant="muted">Optionnel</Badge>
        )}
        {has && <span className="text-xs text-muted-foreground">— {item.document.fileName}</span>}
      </div>
      <div className="flex items-center gap-1">
        {has && (
          <Button variant="ghost" size="icon" title="Voir" onClick={view}>
            <Eye className="h-4 w-4" />
          </Button>
        )}
        {canWrite && (
          <>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUpload(f);
                e.target.value = '';
              }}
            />
            <Button variant="ghost" size="sm" disabled={uploading} onClick={() => inputRef.current?.click()}>
              <Upload className="h-4 w-4" /> {has ? 'Remplacer' : 'Téléverser'}
            </Button>
            {has && (
              <Button variant="ghost" size="icon" title="Supprimer" onClick={onDelete}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
