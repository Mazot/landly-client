// The "Add a link" form ↔ the create / update requests.
import type { CreateLinkRequest, LinkKind, MyCommunityLink, UpdateLinkRequest, Uuid } from '@/types/api'

export interface LinkFormValues {
  url: string
  /** '' until the link tells (or the submitter chooses) what it is. */
  kind: LinkKind | ''
  name: string
  topic: string
  /** '' is the whole country. */
  city: string
  description: string
  languages: string[]
  /** "I'm an owner or admin". */
  owner: boolean
}

export const EMPTY_LINK: LinkFormValues = { url: '', kind: '', name: '', topic: '', city: '', description: '', languages: [], owner: false }

export const toLinkValues = (link: MyCommunityLink): LinkFormValues => ({
  url: link.url,
  kind: link.kind,
  name: link.name,
  topic: link.topic,
  city: link.city ?? '',
  description: link.description ?? '',
  languages: link.languages,
  owner: link.submitterIsOwner,
})

/** The kind to start with: the only one the link allows, else a chat. */
export function kindFor(current: LinkKind | '', possible: readonly LinkKind[]): LinkKind | '' {
  if (current && possible.includes(current)) return current
  if (possible.length === 1) return possible[0]
  return possible.includes('chat') ? 'chat' : ''
}

export function toCreateLink(values: LinkFormValues, corridor: { fromId: Uuid; toId: Uuid }): CreateLinkRequest {
  const city = values.city.trim()
  const description = values.description.trim()
  return {
    from_country_id: corridor.fromId,
    to_country_id: corridor.toId,
    url: values.url.trim(),
    // The schema refuses an empty kind before this runs.
    kind: values.kind as LinkKind,
    name: values.name.trim(),
    topic: values.topic,
    ...(city && { city }),
    ...(description && { description }),
    ...(values.languages.length && { languages: values.languages }),
    ...(values.owner && { submitter_is_owner: true }),
  }
}

/** Every editable field, a cleared one as `""`; the URL only when it changed. */
export function toUpdateLink(values: LinkFormValues, link: MyCommunityLink): UpdateLinkRequest {
  const url = values.url.trim()
  return {
    ...(url !== link.url && { url }),
    kind: values.kind as LinkKind,
    name: values.name.trim(),
    topic: values.topic,
    city: values.city.trim(),
    description: values.description.trim(),
    languages: values.languages,
  }
}
