import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** The document checklist for an inscription (types + uploaded files). */
export function useDocumentChecklist(inscriptionId) {
  return useQuery({
    queryKey: ['/inscription-documents', inscriptionId],
    enabled: Boolean(inscriptionId),
    queryFn: async () =>
      (await api.get(`/inscription-documents/inscription/${inscriptionId}`)).checklist,
  });
}

/** Upload (or replace) a document for a (inscription, type). */
export function useUploadDocument(inscriptionId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ documentTypeId, file }) =>
      api.upload(`/inscription-documents/inscription/${inscriptionId}/type/${documentTypeId}`, file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/inscription-documents', inscriptionId] }),
  });
}

/** Delete an uploaded document. */
export function useDeleteDocument(inscriptionId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (documentId) => api.del(`/inscription-documents/${documentId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/inscription-documents', inscriptionId] }),
  });
}

/** The document checklist for a STUDENT (via their inscription). */
export function useStudentDocumentChecklist(studentId, enabled = true) {
  return useQuery({
    queryKey: ['/inscription-documents', 'student', studentId],
    enabled: Boolean(enabled && studentId),
    queryFn: async () =>
      (await api.get(`/inscription-documents/student/${studentId}`)).checklist,
  });
}

/** Upload (or replace) a document for a student (via their inscription). */
export function useUploadStudentDocument(studentId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ documentTypeId, file }) =>
      api.upload(`/inscription-documents/student/${studentId}/type/${documentTypeId}`, file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/inscription-documents', 'student', studentId] });
      qc.invalidateQueries({ queryKey: ['/students'] });
    },
  });
}

/** Delete a student's uploaded document. */
export function useDeleteStudentDocument(studentId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (documentId) => api.del(`/inscription-documents/${documentId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/inscription-documents', 'student', studentId] });
      qc.invalidateQueries({ queryKey: ['/students'] });
    },
  });
}

/** Upload a student's photo. */
export function useUploadStudentPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ studentId, file }) => api.upload(`/files/student/${studentId}/photo`, file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/students'] }),
  });
}

/**
 * Fetch an auth-protected file as an object URL (for <img> / inline view).
 * Returns { url, loading } and revokes the URL on cleanup via the caller.
 */
export function useAuthedFileUrl(path, enabled = true) {
  return useQuery({
    queryKey: ['file-blob', path],
    enabled: Boolean(enabled && path),
    queryFn: async () => {
      const token = (await import('@/stores/auth.store')).useAuthStore.getState().token;
      const res = await fetch(api.fileUrl(path), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to load file');
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    },
    staleTime: 5 * 60 * 1000,
  });
}
