import { describe, expect, it } from 'vitest'
import { myCommunityLink } from '@/test/factories'
import { EMPTY_LINK, kindFor, toCreateLink, toLinkValues, toUpdateLink, type LinkFormValues } from '../linkDraft'

const filled: LinkFormValues = { url: ' t.me/kita ', kind: 'chat', name: ' Kita Berlin ', topic: 'kids', city: ' Berlin ', description: ' Free places ', languages: ['Russian'], owner: true }

describe('kindFor', () => {
  it('keeps a kind the link allows, takes the only one, else starts with a chat', () => {
    expect(kindFor('group', ['channel', 'chat', 'group'])).toBe('group')
    expect(kindFor('chat', ['bot'])).toBe('bot')
    expect(kindFor('', ['channel', 'chat', 'group'])).toBe('chat')
    expect(kindFor('bot', ['channel', 'group'])).toBe('')
  })
})

describe('toCreateLink', () => {
  it('trims and sends what was filled in', () => {
    expect(toCreateLink(filled, { fromId: 'ru', toId: 'de' })).toEqual({
      from_country_id: 'ru', to_country_id: 'de', url: 't.me/kita', kind: 'chat', name: 'Kita Berlin', topic: 'kids',
      city: 'Berlin', description: 'Free places', languages: ['Russian'], submitter_is_owner: true,
    })
  })

  it('leaves the empty optional fields out', () => {
    const bare = { ...EMPTY_LINK, url: '@kita', kind: 'chat' as const, name: 'Kita', topic: 'kids' }
    expect(toCreateLink(bare, { fromId: 'ru', toId: 'de' })).toEqual({ from_country_id: 'ru', to_country_id: 'de', url: '@kita', kind: 'chat', name: 'Kita', topic: 'kids' })
  })
})

describe('editing', () => {
  const link = myCommunityLink({ city: null, description: null, submitterIsOwner: true })

  it('fills the form from the link', () => {
    expect(toLinkValues(link)).toEqual({ url: link.url, kind: 'chat', name: link.name, topic: 'newcomers', city: '', description: '', languages: [], owner: true })
    expect(toLinkValues(myCommunityLink({ description: 'd' }))).toMatchObject({ city: 'Berlin', description: 'd' })
  })

  it('sends every editable field, cleared ones empty, and the URL only when it changed', () => {
    const values = toLinkValues(link)
    expect(toUpdateLink(values, link)).toEqual({ kind: 'chat', name: link.name, topic: 'newcomers', city: '', description: '', languages: [] })
    expect(toUpdateLink({ ...values, url: ' @other ' }, link).url).toBe('@other')
  })
})
