import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const KEY = ['/planification'];

/** The two-year grid: actuals (current) + targets (next) per niveau. */
export function usePlanificationGrid() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.get('/planification'),
  });
}

/** Save the target for one niveau (next année). Effectif derives server-side. */
export function useSaveTarget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put('/planification/target', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/** Generate the classes for a niveau straight from its planification target. */
export function useGenerateFromPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ levelId, academicYearId }) =>
      api.post('/class-generation/from-plan', { levelId, academicYearId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      qc.invalidateQueries({ queryKey: ['/classes'] });
    },
  });
}
