import { parseServerDateTime } from './dates'
import type { ServerDateTime } from '@/types/api'

/** A link reads "Just added" this long after its approval. */
export const NEW_LINK_DAYS = 7

export function isJustAdded(publishedAt: ServerDateTime | null, now = new Date()): boolean {
  if (!publishedAt) return false
  return now.getTime() - parseServerDateTime(publishedAt).getTime() < NEW_LINK_DAYS * 24 * 60 * 60 * 1000
}

/** "38K", "1.2K", "486" in the reader's language. */
export const formatMembers = (count: number, locale: string) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(count)
