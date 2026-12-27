import { z } from 'zod'
import { charCount } from '@/lib/text'
import { CITY_MAX_CHARS, LINK_DESCRIPTION_MAX_CHARS, LINK_KINDS, LINK_NAME_MAX_CHARS, TAG_MAX_CHARS, TAGS_PER_LIST_MAX, URL_MAX_CHARS } from '@/types/api'

/**
 * Client-side mirror of the server's checks on `POST /community-link/create`
 * (`community_link/usecases.rs`). Messages are `chats.form.errors.*` i18n keys.
 */

const capped = (max: number) => z.string().refine((value) => charCount(value.trim()) <= max, 'chats.form.errors.tooLong')
const required = (max: number, key: string) => z.string().trim().min(1, key).refine((value) => charCount(value) <= max, 'chats.form.errors.tooLong')

export const linkSchema = z.object({
  url: required(URL_MAX_CHARS, 'chats.form.errors.urlRequired'),
  kind: z.enum(['', ...LINK_KINDS]).refine((value) => value !== '', 'chats.form.errors.kindRequired'),
  name: required(LINK_NAME_MAX_CHARS, 'chats.form.errors.nameRequired'),
  topic: z.string().min(1, 'chats.form.errors.topicRequired'),
  city: capped(CITY_MAX_CHARS),
  description: capped(LINK_DESCRIPTION_MAX_CHARS),
  languages: z.array(z.string().refine((value) => charCount(value) <= TAG_MAX_CHARS, 'chats.form.errors.tooLong')).max(TAGS_PER_LIST_MAX, 'chats.form.errors.tooMany'),
  owner: z.boolean(),
})
