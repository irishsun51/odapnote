import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase'

// 스토리지 사진 경로 → 서명 URL (1시간 유효, 50분 캐시)
export function useSignedUrl(path: string) {
  return useQuery({
    queryKey: ['signed', path],
    enabled: !!path,
    queryFn: async () =>
      (await supabase.storage.from('photos').createSignedUrl(path, 3600)).data?.signedUrl ?? '',
    staleTime: 50 * 60 * 1000,
  }).data
}
