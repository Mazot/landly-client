import { waitFor } from '@testing-library/react'
import type { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { authUser, communityLink, linkFacets, list, myCommunityLink } from '@/test/factories'
import { createTestQueryClient, isInvalidated, renderQueryHook, runMutation, seed } from '@/test/render'
import { capture } from '@/test/server'
import {
  useCommunityLink,
  useCommunityLinks,
  useCreateLink,
  useDeleteLink,
  useLinkFacets,
  useLinkPreview,
  useMyLinks,
  useUpdateLink,
  useVerifyLink,
} from '../useCommunityLinks'

const corridor = { from_country_id: 'ru', to_country_id: 'de' }

describe('community link queries', () => {
  it('stay idle without a corridor, an id, a url or a session', () => {
    expect(renderQueryHook(() => useCommunityLinks(undefined)).result.current.fetchStatus).toBe('idle')
    expect(renderQueryHook(() => useLinkFacets(undefined)).result.current.fetchStatus).toBe('idle')
    expect(renderQueryHook(() => useCommunityLink(undefined)).result.current.fetchStatus).toBe('idle')
    expect(renderQueryHook(() => useLinkPreview(undefined)).result.current.fetchStatus).toBe('idle')
    expect(renderQueryHook(() => useMyLinks()).result.current.fetchStatus).toBe('idle')
  })

  it('pages the catalogue of a corridor until a short page', async () => {
    const first = [communityLink(), communityLink()]
    const requests = capture('get', '/api/community-link/list', list(first))
    const { result } = renderQueryHook(() => useCommunityLinks({ ...corridor, kinds: ['bot'] }, 2))

    await waitFor(() => expect(result.current.data).toEqual(first))
    expect(Object.fromEntries(requests[0].query)).toEqual({ ...corridor, kinds: 'bot', limit: '2', offset: '0' })

    const next = capture('get', '/api/community-link/list', list([communityLink()]))
    void result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data).toHaveLength(3))
    expect(next[0].query.get('offset')).toBe('2')
    expect(result.current.hasNextPage).toBe(false)
  })

  it('shows a link once when it moved to the next page between the two requests', async () => {
    const [a, b, c] = [communityLink(), communityLink(), communityLink()]
    capture('get', '/api/community-link/list', list([a, b]))
    const { result } = renderQueryHook(() => useCommunityLinks(corridor, 2))
    await waitFor(() => expect(result.current.data).toEqual([a, b]))

    capture('get', '/api/community-link/list', list([b, c]))
    void result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data).toEqual([a, b, c]))
  })

  it('keeps the list while a filter loads, but not while another corridor does', async () => {
    const germany = [communityLink()]
    capture('get', '/api/community-link/list', list(germany))
    const { result, rerender } = renderQueryHook((query: Parameters<typeof useCommunityLinks>[0]) => useCommunityLinks(query), { initialProps: corridor as Parameters<typeof useCommunityLinks>[0] })
    await waitFor(() => expect(result.current.data).toEqual(germany))

    rerender({ ...corridor, topic: 'jobs' })
    expect(result.current.data).toEqual(germany)
    await waitFor(() => expect(result.current.isFetching).toBe(false))

    rerender({ from_country_id: 'ru', to_country_id: 'fr' })
    expect(result.current.data).toBeUndefined()
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('loads the facets, one link and a preview', async () => {
    const facets = linkFacets()
    const link = communityLink({ id: 'l1' })
    capture('get', '/api/community-link/facets', facets)
    capture('get', '/api/community-link/fetch/l1', link)
    const previews = capture('post', '/api/community-link/preview', { platform: 'telegram' })

    const counted = renderQueryHook(() => useLinkFacets(corridor)).result
    const one = renderQueryHook(() => useCommunityLink('l1')).result
    const preview = renderQueryHook(() => useLinkPreview('@kita')).result

    await waitFor(() => expect(counted.current.data).toEqual(facets))
    await waitFor(() => expect(one.current.data).toEqual(link))
    await waitFor(() => expect(preview.current.data).toEqual({ platform: 'telegram' }))
    expect(previews[0].body).toEqual({ url: '@kita' })
  })

  it('does not retry a refused preview', async () => {
    const requests = capture('post', '/api/community-link/preview', { error: 'This is a personal account' }, 422)
    const { result } = renderQueryHook(() => useLinkPreview('@ivan'))

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(requests).toHaveLength(1)
  })

  it('loads the caller’s links when signed in', async () => {
    useAuthStore.getState().setAuth(authUser())
    const mine = [myCommunityLink()]
    const requests = capture('get', '/api/community-link/mine', list(mine))
    const { result } = renderQueryHook(() => useMyLinks())

    await waitFor(() => expect(result.current.data).toEqual(mine))
    expect(Object.fromEntries(requests[0].query)).toEqual({ limit: '20', offset: '0' })
  })
})

describe('community link writes', () => {
  const written = [queryKeys.communityLinks.facets(corridor), queryKeys.communityLinks.mine(), queryKeys.moderation.queue()]

  it.each([
    ['create', 'post', '/api/community-link/create', (c: QueryClient) => runMutation(c, useCreateLink, { ...corridor, url: '@kita', kind: 'chat' as const, name: 'Kita', topic: 'kids' })],
    ['update', 'put', '/api/community-link/update/l1', (c: QueryClient) => runMutation(c, useUpdateLink, { id: 'l1', body: { name: 'New' } })],
    ['verify', 'put', '/api/community-link/verify/l1', (c: QueryClient) => runMutation(c, useVerifyLink, { id: 'l1', verified: true })],
  ] as const)('%s refreshes the links and the queue but no preview', async (_, method, path, run) => {
    const requests = capture(method, path, myCommunityLink())
    const client = createTestQueryClient()
    seed(client, ...written, queryKeys.linkPreview('@kita'), queryKeys.saved.counts)

    await run(client)

    expect(requests).toHaveLength(1)
    for (const key of written) expect(isInvalidated(client, key)).toBe(true)
    expect(isInvalidated(client, queryKeys.linkPreview('@kita'))).toBe(false)
    expect(isInvalidated(client, queryKeys.saved.counts)).toBe(false)
  })

  it('delete also refreshes the bookmarks and the profile counters', async () => {
    capture('delete', '/api/community-link/delete/l1', 'OK')
    const client = createTestQueryClient()
    seed(client, ...written, queryKeys.saved.counts, queryKeys.me)

    await runMutation(client, useDeleteLink, 'l1')

    for (const key of [...written, queryKeys.saved.counts, queryKeys.me]) expect(isInvalidated(client, key)).toBe(true)
  })
})
