import { describe, expect, it } from 'vitest'
import { formatMembers, isJustAdded } from '../links'

describe('isJustAdded', () => {
  const now = new Date('2026-12-23T12:00:00Z')

  it('lasts a week from the approval', () => {
    expect(isJustAdded('2026-12-17T12:00:01', now)).toBe(true)
    expect(isJustAdded('2026-12-16T12:00:00', now)).toBe(false)
  })

  it('is false for a link that was never approved', () => {
    expect(isJustAdded(null, now)).toBe(false)
  })
})

describe('formatMembers', () => {
  it('writes big counts short, in the reader’s language', () => {
    expect(formatMembers(486, 'en')).toBe('486')
    expect(formatMembers(38_300, 'en')).toBe('38.3K')
    expect(formatMembers(38_300, 'ru')).toBe(new Intl.NumberFormat('ru', { notation: 'compact', maximumFractionDigits: 1 }).format(38_300))
  })
})
