import { useQuery } from '@tanstack/react-query'
import api from '../api/axios'

export function useWorkspaces() {
  return useQuery({
    queryKey: ['workspaces'],
    queryFn: async () => {
      const { data } = await api.get('/workspaces')
      return data
    },
  })
}

// Detalhe do workspace, com os membros e o role de cada um.
export function useWorkspace(workspaceId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId],
    queryFn: async () => {
      const { data } = await api.get(`/workspaces/${workspaceId}`)
      return data
    },
    enabled: !!workspaceId,
  })
}
