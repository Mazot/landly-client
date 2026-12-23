// Filters of the chats & bots catalogue. They live in the URL (`/chats?kind=bot&topic=jobs`), so a
// reload or a shared link keeps the view, and map onto `GET /api/community-link/list`.
import { compact, pickBy } from 'es-toolkit'
import { BOT_PLATFORMS, FILTER_MAX_CHARS, LINK_PLATFORMS, LINK_SORTS, type CommunityLinksQuery, type LinkKind, type LinkPlatform, type LinkSort } from '@/types/api'

/** The kind switch: groups are chats with more people, so one tab holds both. */
export const LINK_TABS = ['all', 'channel', 'chat', 'bot'] as const
export type LinkTab = (typeof LINK_TABS)[number]

const TAB_KINDS: Record<LinkTab, LinkKind[]> = { all: [], channel: ['channel'], chat: ['chat', 'group'], bot: ['bot'] }

export interface ChatFilters {
  /** Search text. */
  q: string
  /** Topic slug; null is "All topics". */
  topic: string | null
  /** Null is the whole country. */
  city: string | null
  platforms: LinkPlatform[]
  tab: LinkTab
  sort: LinkSort
}

export const DEFAULT_CHAT_FILTERS: ChatFilters = { q: '', topic: null, city: null, platforms: [], tab: 'all', sort: 'recommended' }

/** The platforms a tab offers: bots live on two of them. */
export const platformsOf = (tab: LinkTab): readonly LinkPlatform[] => (tab === 'bot' ? BOT_PLATFORMS : LINK_PLATFORMS)

/** A text filter cut to what the server takes (it counts characters); a longer one is a 422. */
const capped = (value: string | null) => [...(value ?? '')].slice(0, FILTER_MAX_CHARS).join('')

/** Filters from the URL; unknown or malformed values fall back to the defaults. */
export function parseChatFilters(params: URLSearchParams): ChatFilters {
  const tab = LINK_TABS.find((candidate) => candidate === params.get('kind')) ?? DEFAULT_CHAT_FILTERS.tab
  const asked = params.get('platforms')?.split(',') ?? []
  return {
    q: capped(params.get('q')),
    topic: capped(params.get('topic')) || null,
    city: capped(params.get('city')) || null,
    platforms: platformsOf(tab).filter((platform) => asked.includes(platform)),
    tab,
    sort: LINK_SORTS.find((candidate) => candidate === params.get('sort')) ?? DEFAULT_CHAT_FILTERS.sort,
  }
}

/** URL parameters of `filters`: only what differs from the defaults. */
export function serializeChatFilters(filters: ChatFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.q) params.set('q', filters.q)
  if (filters.topic) params.set('topic', filters.topic)
  if (filters.city) params.set('city', filters.city)
  if (filters.platforms.length) params.set('platforms', filters.platforms.join(','))
  if (filters.tab !== DEFAULT_CHAT_FILTERS.tab) params.set('kind', filters.tab)
  if (filters.sort !== DEFAULT_CHAT_FILTERS.sort) params.set('sort', filters.sort)
  return params
}

/** Whether anything narrows the list (the sort order does not). */
export function isNarrowed(filters: ChatFilters): boolean {
  return compact([filters.q.trim(), filters.topic, filters.city, filters.platforms.length, filters.tab !== 'all']).length > 0
}

/** The filters part of a list request; empty ones are left out. */
export function chatFiltersToQuery(filters: ChatFilters): Partial<CommunityLinksQuery> {
  const kinds = TAB_KINDS[filters.tab]
  return {
    ...pickBy({ q: filters.q.trim(), topic: filters.topic ?? '', city: filters.city ?? '' }, (value) => value !== ''),
    ...(filters.platforms.length && { platforms: filters.platforms }),
    ...(kinds.length && { kinds }),
    sort: filters.sort,
  }
}
