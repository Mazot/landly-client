import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { uniqBy } from 'es-toolkit'
import { nextOffset } from '@/lib/query'
import { queryKeys } from '@/lib/queryKeys'
import { communityLinkApi } from '@/services/community-link.service'
import { useAuthStore } from '@/stores/authStore'
import type { CommunityLinksQuery, CreateLinkRequest, LinkFacetsQuery, UpdateLinkRequest, Uuid } from '@/types/api'
import { LINK_LIST_DEFAULT_LIMIT, MINE_DEFAULT_LIMIT } from '@/types/api'

/**
 * The catalogue of a corridor, `pageSize` at a time. Pass `undefined` until the corridor is
 * known; the previous list stays on screen while another filter loads — never another corridor's,
 * which the screen would label with the new country.
 */
export const useCommunityLinks = (query: Omit<CommunityLinksQuery, 'limit' | 'offset'> | undefined, pageSize = LINK_LIST_DEFAULT_LIMIT) =>
  useInfiniteQuery({
    queryKey: queryKeys.communityLinks.list({ ...query, limit: pageSize }),
    queryFn: ({ pageParam }) => communityLinkApi.list({ ...query!, limit: pageSize, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: nextOffset(pageSize),
    // The order moves (a new approval, a fresh count), so a link can come again on the next page.
    select: (data) => uniqBy(data.pages.flatMap((page) => page.items), (link) => link.id),
    enabled: !!query,
    placeholderData: (previous, previousQuery) => {
      const before = previousQuery?.queryKey[2]
      return before?.from_country_id === query?.from_country_id && before?.to_country_id === query?.to_country_id ? previous : undefined
    },
  })

/** Counters of the corridor's published links: total, topics, cities. */
export const useLinkFacets = (query: LinkFacetsQuery | undefined) =>
  useQuery({
    queryKey: queryKeys.communityLinks.facets(query),
    queryFn: () => communityLinkApi.facets(query!),
    enabled: !!query,
  })

export const useCommunityLink = (id: Uuid | undefined) =>
  useQuery({
    queryKey: queryKeys.communityLinks.detail(id ?? ''),
    queryFn: () => communityLinkApi.fetch(id!),
    enabled: !!id,
  })

/**
 * The caller's links in every moderation status; disabled while signed out. Never served stale,
 * so a moderator's decision shows as soon as the screen is opened again.
 */
export const useMyLinks = (pageSize = MINE_DEFAULT_LIMIT) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  return useInfiniteQuery({
    queryKey: queryKeys.communityLinks.mine({ limit: pageSize }),
    queryFn: ({ pageParam }) => communityLinkApi.mine({ limit: pageSize, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: nextOffset(pageSize),
    select: (data) => data.pages.flatMap((page) => page.items),
    enabled: isAuthenticated,
    staleTime: 0,
  })
}

/**
 * What the server reads from a pasted link. Pass `undefined` until there is something to read.
 * Not retried (a refusal is the answer) and kept: the route is rate limited.
 */
export const useLinkPreview = (url: string | undefined) =>
  useQuery({
    queryKey: queryKeys.linkPreview(url ?? ''),
    queryFn: () => communityLinkApi.preview({ url: url! }),
    enabled: !!url,
    retry: false,
    staleTime: 5 * 60_000,
  })

/** A write changes the catalogue, the author's list and the moderation queue. */
const useInvalidateLinks = () => {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.communityLinks.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.moderation.all })
  }
}

export const useCreateLink = () => {
  const invalidate = useInvalidateLinks()
  return useMutation({
    mutationFn: (body: CreateLinkRequest) => communityLinkApi.create(body),
    onSuccess: invalidate,
  })
}

export const useUpdateLink = () => {
  const invalidate = useInvalidateLinks()
  return useMutation({
    mutationFn: ({ id, body }: { id: Uuid; body: UpdateLinkRequest }) => communityLinkApi.update(id, body),
    onSuccess: invalidate,
  })
}

export const useDeleteLink = () => {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateLinks()
  return useMutation({
    mutationFn: (id: Uuid) => communityLinkApi.remove(id),
    onSuccess: () => {
      invalidate()
      // Its bookmarks went with it.
      queryClient.invalidateQueries({ queryKey: queryKeys.saved.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.me })
    },
  })
}

export const useVerifyLink = () => {
  const invalidate = useInvalidateLinks()
  return useMutation({
    mutationFn: ({ id, verified }: { id: Uuid; verified: boolean }) => communityLinkApi.verify(id, { verified }),
    onSuccess: invalidate,
  })
}
