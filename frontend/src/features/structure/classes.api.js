import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** A class with its enrolled students + gender stats (for the detail page). */
export function useClassDetail(id) {
  return useQuery({
    queryKey: ['/classes', id, 'students'],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/classes/${id}/students`)).class,
  });
}
