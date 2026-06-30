import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** Aggregated overview for the active établissement (counts, gender, revenue, recent). */
export function useDashboard() {
  return useQuery({
    queryKey: ['/dashboard'],
    queryFn: () => api.get('/dashboard'),
    staleTime: 60_000,
  });
}
