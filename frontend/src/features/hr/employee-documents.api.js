import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Le dossier de l'employé : sa photo et ses pièces.
 *
 * Les fichiers ne sont JAMAIS servis directement depuis MinIO — il reste privé,
 * et le backend fait proxy en vérifiant le droit `employee:read`. Un CV ou une
 * CIN ne s'ouvrent donc pas avec une simple URL devinée.
 */

const cle = (employeeId) => ['/employees', employeeId, 'documents'];

export function useEmployeeDocuments(employeeId) {
  return useQuery({
    queryKey: cle(employeeId),
    enabled: Boolean(employeeId),
    queryFn: async () => (await api.get(`/employees/${employeeId}/documents`)).documents,
  });
}

export function useUploadEmployeeDocument(employeeId) {
  const qc = useQueryClient();
  return useMutation({
    // `label` part AVANT le fichier : voir `api.upload`.
    mutationFn: ({ file, label }) =>
      api.upload(`/employees/${employeeId}/documents`, file, { fields: { label } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cle(employeeId) }),
  });
}

export function useDeleteEmployeeDocument(employeeId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (docId) => api.del(`/employees/${employeeId}/documents/${docId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: cle(employeeId) }),
  });
}

export function useUploadEmployeePhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, file }) => api.upload(`/employees/${employeeId}/photo`, file),
    onSuccess: (_r, v) => {
      qc.invalidateQueries({ queryKey: ['/employees'] });
      // La vignette est mise en cache par son chemin : sans cette invalidation,
      // remplacer la photo laisserait l'ancienne à l'écran jusqu'au prochain
      // rechargement complet — et on croirait le dépôt raté.
      qc.invalidateQueries({ queryKey: ['file-blob', `/files/employee/${v.employeeId}/photo`] });
    },
  });
}
