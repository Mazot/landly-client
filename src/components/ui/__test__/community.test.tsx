import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Chip, ChipGroup, LinkCard, OptionList, PlatformTile, type LinkCardProps } from '..'

const card: LinkCardProps = {
  platform: 'telegram',
  kind: 'chat',
  name: 'Russians in Berlin',
  url: 'https://t.me/berlin_ru_chat',
  handle: '@berlin_ru_chat',
  description: 'First questions after the move',
  verified: false,
  topic: 'Newcomers',
  place: 'Berlin',
  languages: ['Russian'],
}

describe('LinkCard', () => {
  it('says what the link is and opens it in a new tab', () => {
    render(<LinkCard {...card} members="38K" note="Just added" />)

    expect(screen.getByRole('heading', { name: 'Russians in Berlin' })).toBeInTheDocument()
    expect(screen.getByText('Telegram chat')).toBeInTheDocument()
    expect(screen.getByText('· @berlin_ru_chat', { exact: false })).toBeInTheDocument()
    for (const text of ['First questions after the move', 'Newcomers', 'Berlin', 'Russian', '38K', 'Just added']) expect(screen.getByText(text)).toBeInTheDocument()
    const join = screen.getByRole('link', { name: 'Join: Russians in Berlin' })
    expect(join).toHaveAttribute('href', card.url)
    expect(join).toHaveAttribute('target', '_blank')
    expect(join).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Verified')).not.toBeInTheDocument()
  })

  it.each([
    ['channel', 'Open'],
    ['group', 'Join'],
    ['bot', 'Start'],
  ] as const)('names the way in of a %s "%s"', (kind, action) => {
    render(<LinkCard {...card} kind={kind} />)
    expect(screen.getByRole('link', { name: `${action}: ${card.name}` })).toBeInTheDocument()
  })

  it('reads an invite link as such, marks a verified one and folds extra languages', () => {
    render(<LinkCard {...card} handle={null} description={null} verified languages={['Russian', 'Ukrainian', 'German', 'English', 'Polish']} />)

    expect(screen.getByText('Invite link', { exact: false })).toBeInTheDocument()
    expect(screen.getByLabelText('Verified')).toBeInTheDocument()
    expect(screen.getByText('German')).toBeInTheDocument()
    expect(screen.queryByText('English')).not.toBeInTheDocument()
    expect(screen.getByText('+2')).toBeInTheDocument()
  })

  it('toggles the bookmark and reports', async () => {
    const onToggleSave = vi.fn()
    const onReport = vi.fn()
    const { rerender } = render(<LinkCard {...card} onToggleSave={onToggleSave} onReport={onReport} />)

    await userEvent.click(screen.getByRole('button', { name: `Save ${card.name}` }))
    await userEvent.click(screen.getByRole('button', { name: `Report ${card.name}` }))
    expect(onToggleSave).toHaveBeenCalledTimes(1)
    expect(onReport).toHaveBeenCalledTimes(1)

    rerender(<LinkCard {...card} saved onToggleSave={onToggleSave} />)
    expect(screen.getByRole('button', { name: `Remove ${card.name} from saved` })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('PlatformTile and platform chips', () => {
  it('colour by platform', () => {
    const { container } = render(<PlatformTile platform="viber" kind="group" size="md" />)
    expect(container.firstChild).toHaveClass('bg-platform-viber-soft', 'text-platform-viber')

    render(
      <>
        <Chip platform="whatsapp">WhatsApp</Chip>
        <ChipGroup label="Platforms" options={[{ value: 'facebook', label: 'Facebook', platform: 'facebook' }]} />
      </>,
    )
    expect(screen.getByRole('button', { name: 'WhatsApp' }).querySelector('.bg-platform-whatsapp')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Facebook' }).querySelector('.bg-platform-facebook')).not.toBeNull()
  })
})

describe('OptionList', () => {
  const options = [
    { value: '', label: 'All topics', count: 3 },
    { value: 'jobs', label: 'Jobs' },
  ]

  it('picks one option, by click and by arrow keys', async () => {
    const onChange = vi.fn()
    render(<OptionList label="Topic" options={options} value="" onChange={onChange} />)

    expect(screen.getByRole('radio', { name: 'All topics 3' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Jobs' })).toHaveAttribute('tabindex', '-1')
    await userEvent.click(screen.getByRole('radio', { name: 'Jobs' }))
    expect(onChange).toHaveBeenLastCalledWith('jobs')

    screen.getByRole('radio', { name: 'All topics 3' }).focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenLastCalledWith('jobs')
  })
})
