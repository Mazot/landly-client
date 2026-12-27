// Moderation queue and decisions — server feature `moderation` (moderator/admin only).
import type { ServerDateTime, Uuid } from './shared'

export const MODERATION_KINDS = ['org', 'person', 'link'] as const
export type ModerationKind = (typeof MODERATION_KINDS)[number]

export const MODERATION_ACTIONS = ['submitted', 'approve', 'request_changes', 'reject'] as const
export type ModerationAction = (typeof MODERATION_ACTIONS)[number]

/**
 * Submit-time auto-checks written by the server into the `submitted` event.
 * Which keys are set depends on the event: org submission, person submission,
 * `editedAfterApproval` when a creator edited a live place, or `resubmittedAfterChanges` when
 * the creator edited a place a moderator sent back with a note.
 */
export interface ModerationFlags {
  // organisation submission
  duplicateNearby?: boolean
  /** Null when no phone was given. */
  phoneLooksValid?: boolean | null
  creatorLiveOrgs?: number
  trustedVolunteer?: boolean
  /** Null without a place id, false when the server had no Places key. */
  googlePlaceVerified?: boolean | null
  /** Google's `businessStatus`, e.g. "OPERATIONAL". */
  googleBusinessStatus?: string | null
  // person submission
  recommenderApprovedPeople?: number
  trustedRecommender?: boolean
  // community link submission
  /** The submitter says they run it. */
  ownerClaimed?: boolean
  /** A `wa.me` bot: check the number is not a person's. */
  phoneNumber?: boolean
  /** Another corridor already publishes it. */
  listedElsewhere?: boolean
  creatorLiveLinks?: number
  // creator edit of a live organisation or link
  editedAfterApproval?: boolean
  // creator edit answering a moderator's "request changes" note
  resubmittedAfterChanges?: boolean
  [key: string]: unknown
}

/** `ModerationEventContent`. */
export interface ModerationEvent {
  action: ModerationAction
  /** Null for the automatic `submitted` event. */
  moderatorId: Uuid | null
  note: string | null
  flags: ModerationFlags | null
  createdAt: ServerDateTime
}

/** `ModerationQueueItemContent` — a pending organisation, person or link, or a reported link. */
export interface ModerationQueueItem {
  kind: ModerationKind
  targetId: Uuid
  name: string
  city: string | null
  /** `pending`, or `live` for a published link that was reported. */
  status: string
  /** Creator of the organisation or link / recommender of the person. */
  submittedBy: Uuid | null
  lastEvent: ModerationEvent | null
  /** Open user reports against this item. */
  openReports: number
  /** Where a community link leads; null for organisations and people. */
  url: string | null
  createdAt: ServerDateTime
  /** Last change: the version a decision is made on. */
  updatedAt: ServerDateTime
}

/** `GET /api/moderation/queue` — every kind when omitted. */
export interface ModerationQueueQuery {
  kind?: ModerationKind
}

/**
 * Body of `POST /api/moderation/{approve,request-changes,reject}`.
 * Approve flips org / link → `live` and person → `awaiting`; request-changes requires a
 * `note` and keeps the item pending (a published link goes back to `pending`).
 */
export interface ModerationDecisionRequest {
  kind: ModerationKind
  target_id: Uuid
  note?: string
  /**
   * The queue item's `updatedAt`. Required to approve a link; a decision on one edited since is a
   * 422 `link_changed`. Ignored for organisations and people.
   */
  seen_updated_at?: ServerDateTime
}
