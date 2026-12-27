// Chats, channels, groups and bots of a corridor — server feature `community_link`.
import type { PaginationParams, ServerDateTime, Uuid } from './shared'

export const LINK_PLATFORMS = ['telegram', 'whatsapp', 'facebook', 'viber'] as const
export type LinkPlatform = (typeof LINK_PLATFORMS)[number]

/** Platforms a bot link can be on (`community_link/urls.rs`: a `…bot` username or a `wa.me` number). */
export const BOT_PLATFORMS = ['telegram', 'whatsapp'] as const satisfies readonly LinkPlatform[]

export const LINK_KINDS = ['channel', 'chat', 'group', 'bot'] as const
export type LinkKind = (typeof LINK_KINDS)[number]

export const LINK_STATUSES = ['pending', 'live', 'rejected'] as const
export type LinkStatus = (typeof LINK_STATUSES)[number]

export const LINK_SORTS = ['recommended', 'newest'] as const
export type LinkSort = (typeof LINK_SORTS)[number]

/** `code` of the 422s the app explains in the reader's language (`community_link/entities.rs::error_code`). */
export const LINK_ERROR_CODES = ['link_unsupported', 'telegram_not_found', 'telegram_personal_account', 'link_kind_mismatch', 'link_changed'] as const
export type LinkErrorCode = (typeof LINK_ERROR_CODES)[number]

/** `constraint` of the 422 for a community the corridor already lists. */
export const LINK_DUPLICATE_CONSTRAINT = 'community_links_url_corridor_key'

/** `CommunityLinkContent` — a link as the catalogue shows it. */
export interface CommunityLink {
  id: Uuid
  fromCountryId: Uuid
  toCountryId: Uuid
  platform: LinkPlatform
  kind: LinkKind
  /** https URL to open. */
  url: string
  /** `@name` or a phone number; null for invite links. */
  handle: string | null
  name: string
  description: string | null
  /** Topic slug (`LinkFacets.topics`). */
  topic: string
  /** Null: the whole destination country. */
  city: string | null
  /** Language names. */
  languages: string[]
  /** Members, subscribers or monthly users, when the platform tells. */
  membersCount: number | null
  /** When the count was last read from the platform. */
  metadataRefreshedAt: ServerDateTime | null
  /** A moderator confirmed the owner. */
  verified: boolean
  /** First approval. */
  publishedAt: ServerDateTime | null
  createdAt: ServerDateTime
}

/** `MyCommunityLinkContent` — the author's view, with status and note. */
export interface MyCommunityLink extends CommunityLink {
  status: LinkStatus
  moderationNote: string | null
  submitterIsOwner: boolean
  updatedAt: ServerDateTime
}

export interface LinkTopicCount {
  slug: string
  title: string
  count: number
}

export interface LinkCityCount {
  city: string
  count: number
}

/** `GET /api/community-link/facets` — the corridor's published links, counted. */
export interface LinkFacets {
  total: number
  /** Every topic in the server's order, zeros included. */
  topics: LinkTopicCount[]
  /** Cities that have links, busiest first. */
  cities: LinkCityCount[]
}

/** `LinkPreviewContent` — what the server knows about a link before it is submitted. */
export interface LinkPreview {
  platform: LinkPlatform
  url: string
  handle: string | null
  /** Kinds this link can be; one when the platform told which. */
  kinds: LinkKind[]
  /** Null when the platform does not tell (only Telegram does). */
  name: string | null
  description: string | null
  membersCount: number | null
}

export interface LinkFacetsQuery {
  from_country_id: Uuid
  to_country_id: Uuid
}

/** `GET /api/community-link/list` (limit default 20, max 100). Arrays are sent comma-separated. */
export interface CommunityLinksQuery extends LinkFacetsQuery, PaginationParams {
  /** Substring of the name, description or handle. */
  q?: string
  topic?: string
  /** Links of this city plus the country-wide ones. */
  city?: string
  platforms?: LinkPlatform[]
  kinds?: LinkKind[]
  sort?: LinkSort
}

/** `GET /api/community-link/mine` (limit default 20, max 100). */
export type MyLinksQuery = PaginationParams

/** `POST /api/community-link/preview` (auth). */
export interface PreviewLinkRequest {
  /** Link or `@username` (Telegram). */
  url: string
}

/** `POST /api/community-link/create` (auth). Waits for moderation. */
export interface CreateLinkRequest extends LinkFacetsQuery {
  url: string
  kind: LinkKind
  name: string
  description?: string
  topic: string
  /** Omit for the whole country. */
  city?: string
  languages?: string[]
  submitter_is_owner?: boolean
}

/** `PUT /api/community-link/update/{id}` — absent fields stay; `""` clears `description` / `city`. */
export interface UpdateLinkRequest {
  url?: string
  kind?: LinkKind
  name?: string
  description?: string
  topic?: string
  city?: string
  languages?: string[]
}

/** `PUT /api/community-link/verify/{id}` (moderator). */
export interface VerifyLinkRequest {
  verified: boolean
}
