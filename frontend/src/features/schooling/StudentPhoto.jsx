import { useRef } from 'react';
import { Camera, User } from 'lucide-react';
import { useUploadStudentPhoto, useAuthedFileUrl } from './documents.api';
import { toast } from '@/stores/toast.store';

/**
 * A student's photo thumbnail. Shows the image (fetched auth-protected from the
 * backend proxy) or a placeholder; lets a writer upload/replace it.
 */
export default function StudentPhoto({ student, canWrite, size = 40 }) {
  const inputRef = useRef(null);
  const upload = useUploadStudentPhoto();
  // Only fetch the image if the student has a photo key.
  const { data: url } = useAuthedFileUrl(`/files/student/${student.id}/photo`, Boolean(student.photo));

  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast.error('Le fichier doit être une image'); return; }
    upload.mutate(
      { studentId: student.id, file: f },
      {
        onSuccess: () => toast.success('Photo mise à jour'),
        onError: (err) => toast.error(err.message || 'Échec'),
      }
    );
    e.target.value = '';
  };

  return (
    <div className="relative inline-block" style={{ width: size, height: size }}>
      <div
        className="flex items-center justify-center overflow-hidden rounded-full bg-muted"
        style={{ width: size, height: size }}
      >
        {url ? (
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : (
          <User className="h-1/2 w-1/2 text-muted-foreground" />
        )}
      </div>
      {canWrite && (
        <>
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={pick} />
          <button
            type="button"
            title="Changer la photo"
            disabled={upload.isPending}
            onClick={() => inputRef.current?.click()}
            className="absolute -bottom-1 -right-1 rounded-full border bg-background p-0.5 shadow hover:bg-muted"
          >
            <Camera className="h-3 w-3" />
          </button>
        </>
      )}
    </div>
  );
}
