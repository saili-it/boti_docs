import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const KEY = ['/periods/templates'];

/** All cycle templates (one per cycle: 2 semestres or 3 trimestres). */
export function usePeriodTemplates() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await api.get('/periods/templates')).templates,
  });
}

/** Save one cycle's template — the backend re-syncs its periods for all années. */
export function useSavePeriodTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cycle, ...body }) =>
      api.put(`/periods/templates/${encodeURIComponent(cycle)}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      // Périodes/années may have regenerated.
      qc.invalidateQueries({ queryKey: ['/academic-years'] });
    },
  });
}
