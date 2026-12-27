import { describe, expect, it } from 'vitest'
import { chatFiltersToQuery, DEFAULT_CHAT_FILTERS, isNarrowed, parseChatFilters, platformsOf, serializeChatFilters, type ChatFilters } from '../chatFilters'

const full: ChatFilters = { q: 'kita', topic: 'kids', city: 'Berlin', platforms: ['telegram', 'viber'], tab: 'chat', sort: 'newest' }

describe('chat filters ↔ URL', () => {
  it('round-trips everything and leaves the defaults out', () => {
    const params = serializeChatFilters(full)
    expect(Object.fromEntries(params)).toEqual({ q: 'kita', topic: 'kids', city: 'Berlin', platforms: 'telegram,viber', kind: 'chat', sort: 'newest' })
    expect(parseChatFilters(params)).toEqual(full)
    expect(serializeChatFilters(DEFAULT_CHAT_FILTERS).toString()).toBe('')
  })

  it('falls back to the defaults for unknown values', () => {
    expect(parseChatFilters(new URLSearchParams('kind=forum&sort=random&platforms=signal&topic=&city='))).toEqual(DEFAULT_CHAT_FILTERS)
  })

  it('cuts texts to what the server takes, counting characters', () => {
    const parsed = parseChatFilters(new URLSearchParams({ q: '😀'.repeat(101), topic: 't'.repeat(101), city: 'c'.repeat(101) }))
    expect([...parsed.q]).toHaveLength(100)
    expect(parsed.topic).toHaveLength(100)
    expect(parsed.city).toHaveLength(100)
  })

  it('drops the platforms a bot cannot be on', () => {
    expect(platformsOf('bot')).toEqual(['telegram', 'whatsapp'])
    expect(parseChatFilters(new URLSearchParams('kind=bot&platforms=viber,whatsapp')).platforms).toEqual(['whatsapp'])
  })
})

describe('chat filters → query', () => {
  it('asks for chats and groups under one tab, and leaves empty filters out', () => {
    expect(chatFiltersToQuery(full)).toEqual({ q: 'kita', topic: 'kids', city: 'Berlin', platforms: ['telegram', 'viber'], kinds: ['chat', 'group'], sort: 'newest' })
    expect(chatFiltersToQuery({ ...DEFAULT_CHAT_FILTERS, q: '   ' })).toEqual({ sort: 'recommended' })
    expect(chatFiltersToQuery({ ...DEFAULT_CHAT_FILTERS, tab: 'bot' })).toEqual({ kinds: ['bot'], sort: 'recommended' })
  })

  it('knows whether anything narrows the list', () => {
    expect(isNarrowed(DEFAULT_CHAT_FILTERS)).toBe(false)
    expect(isNarrowed({ ...DEFAULT_CHAT_FILTERS, sort: 'newest', q: ' ' })).toBe(false)
    for (const patch of [{ q: 'a' }, { topic: 'jobs' }, { city: 'Bonn' }, { platforms: ['viber' as const] }, { tab: 'bot' as const }]) {
      expect(isNarrowed({ ...DEFAULT_CHAT_FILTERS, ...patch })).toBe(true)
    }
  })
})
