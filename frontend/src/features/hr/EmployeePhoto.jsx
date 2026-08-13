import { useRef } from 'react';
import { Camera } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthedFileUrl } from '@/features/schooling/documents.api';
import { useUploadEmployeePhoto } from './employee-documents.api';
import { toast } from '@/stores/toast.store';

/**
 * La photo d'un employé.
 *
 * Repli sur les INITIALES et non sur une silhouette : dans une liste de vingt
 * personnes dont trois seulement ont une photo, dix-sept silhouettes identiques
 * n'aident pas à retrouver quelqu'un, alors que « LB » se distingue de « AC ».
 */
export default function EmployeePhoto({ employee, canWrite, size = 40, surFond = 'clair' }) {
  const inputRef = useRef(null);
  const upload = useUploadEmployeePhoto();
  // On ne demande l'image que si la fiche en porte une : sinon chaque ligne de
  // la liste réclamerait un 404 au serveur.
  const { data: url } = useAuthedFileUrl(
    `/files/employee/${employee?.id}/photo`,
    Boolean(employee?.id && employee?.photo)
  );

  const initiales = `${employee?.firstName?.[0] ?? ''}${employee?.lastName?.[0] ?? ''}`.toUpperCase() || '?';

  const choisir = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast.error('Le fichier doit être une image'); return; }
    if (f.size > 15 * 1024 * 1024) { toast.error('Image trop lourde — 15 Mo au maximum'); return; }
    upload.mutate(
      { employeeId: employee.id, file: f },
      {
        onSuccess: () => toast.success('Photo mise à jour'),
        onError: (err) => toast.error(err.message || 'Échec du dépôt'),
      }
    );
  };

  return (
    <div className="relative inline-block" style={{ width: size, height: size }}>
      {/* Le repli s'adapte au fond. Un blanc translucide se lit sur le bandeau
          dégradé de la fiche et DISPARAÎT sur une ligne de liste ; l'inverse
          est vrai du gris neutre. Une seule couleur pour les deux ferait
          forcément un endroit où les initiales ne se voient pas. */}
      <div
        className={cn(
          'flex items-center justify-center overflow-hidden rounded-full font-bold',
          surFond === 'colore'
            ? 'bg-white/20 text-white ring-1 ring-inset ring-white/25'
            : 'bg-muted text-muted-foreground'
        )}
        style={{ width: size, height: size, fontSize: Math.max(11, size / 2.8) }}
      >
        {url
          ? <img src={url} alt="" className="h-full w-full object-cover" />
          : <span>{initiales}</span>}
      </div>
      {canWrite && employee?.id && (
        <>
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={choisir} />
          <button
            type="button"
            title={employee.photo ? 'Changer la photo' : 'Ajouter une photo'}
            disabled={upload.isPending}
            onClick={() => inputRef.current?.click()}
            className="absolute -bottom-1 -right-1 rounded-full border bg-background p-1 text-foreground shadow transition hover:bg-muted disabled:opacity-50"
          >
            <Camera className="h-3 w-3" />
          </button>
        </>
      )}
    </div>
  );
}
