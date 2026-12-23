import apiClient from '@/lib/axios'
import type {
  CommunityLink,
  CommunityLinksQuery,
  CreateLinkRequest,
  LinkFacets,
  LinkFacetsQuery,
  LinkPreview,
  ListResponse,
  MyCommunityLink,
  MyLinksQuery,
  PreviewLinkRequest,
  UpdateLinkRequest,
  Uuid,
  VerifyLinkRequest,
} from '@/types/api'

export const communityLinkApi = {
  /** Published links of a corridor. */
  list: async (query: CommunityLinksQuery): Promise<ListResponse<CommunityLink>> =>
    (await apiClient.get('/api/community-link/list', { params: query })).data,

  facets: async (query: LinkFacetsQuery): Promise<LinkFacets> =>
    (await apiClient.get('/api/community-link/facets', { params: query })).data,

  /** A published link. */
  fetch: async (id: Uuid): Promise<CommunityLink> =>
    (await apiClient.get(`/api/community-link/fetch/${id}`)).data,

  /** Auth; the caller's links in every status, with the moderator's note. */
  mine: async (query?: MyLinksQuery): Promise<ListResponse<MyCommunityLink>> =>
    (await apiClient.get('/api/community-link/mine', { params: query })).data,

  /** Auth; reads what the link is (Telegram's name and count). Rate limited. */
  preview: async (body: PreviewLinkRequest): Promise<LinkPreview> =>
    (await apiClient.post('/api/community-link/preview', body)).data,

  /** Auth; created as `pending`. */
  create: async (body: CreateLinkRequest): Promise<MyCommunityLink> =>
    (await apiClient.post('/api/community-link/create', body)).data,

  /** Auth; creator or moderator. A creator edit of a live link returns it to `pending`. */
  update: async (id: Uuid, body: UpdateLinkRequest): Promise<MyCommunityLink> =>
    (await apiClient.put(`/api/community-link/update/${id}`, body)).data,

  /** Auth; creator or moderator. */
  remove: async (id: Uuid): Promise<void> => {
    await apiClient.delete(`/api/community-link/delete/${id}`)
  },

  /** Moderator only: the owner-confirmed mark. */
  verify: async (id: Uuid, body: VerifyLinkRequest): Promise<MyCommunityLink> =>
    (await apiClient.put(`/api/community-link/verify/${id}`, body)).data,
}
