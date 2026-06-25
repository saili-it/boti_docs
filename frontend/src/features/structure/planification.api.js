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
