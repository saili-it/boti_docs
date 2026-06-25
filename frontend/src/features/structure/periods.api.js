import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const KEY = ['/periods/template'];

/** The semester template (one per établissement, applies to every année). */
export function useSemesterTemplate() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await api.get('/periods/template')).template,
  });
}

/** Save the template — the backend re-syncs periods for all années. */
export function useSaveSemesterTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put('/periods/template', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      // Périodes/années may have regenerated.
      qc.invalidateQueries({ queryKey: ['/academic-years'] });
    },
  });
}
