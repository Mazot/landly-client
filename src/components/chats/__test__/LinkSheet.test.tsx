import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { useAuthStore } from '@/stores/authStore'
import { authUser, linkFacets, myCommunityLink, userProfile } from '@/test/factories'
import { renderApp } from '@/test/render'
import { capture } from '@/test/server'
import { LinkSheet } from '../LinkSheet'

const corridor = { fromId: 'ru', toId: 'de' }
const preview = { platform: 'telegram', url: 'https://t.me/kita', handle: '@kita', kinds: ['chat', 'group'], name: 'Kita Berlin · RU', description: null, membersCount: 1240 }

const open = (props: Partial<Parameters<typeof LinkSheet>[0]> = {}) => {
  const onClose = vi.fn()
  renderApp(<LinkSheet corridor={corridor} country="Germany" onClose={onClose} {...props} />)
  return onClose
}

const urlField = () => screen.getByRole('textbox', { name: 'Link or @username' })
const nameField = () => screen.getByRole('textbox', { name: 'Name' })
const send = () => screen.getByRole('button', { name: 'Send for review' })

let previews: ReturnType<typeof capture>

beforeEach(async () => {
  await i18n.changeLanguage('en')
  useAuthStore.getState().setAuth(authUser())
  capture('get', '/api/user/me', userProfile())
  capture('get', '/api/community-link/facets', linkFacets())
  capture('get', '/api/common/languages', [{ id: 'l1', name: 'Russian', symbol: 'rus' }])
  previews = capture('post', '/api/community-link/preview', preview)
})

describe('adding a link', () => {
  it('fills the name from the link, sends it for review and says so', async () => {
    const user = userEvent.setup()
    const created = capture('post', '/api/community-link/create', myCommunityLink())
    const onClose = open()

    await user.type(urlField(), 't.me/kita')
    await user.tab()
    await waitFor(() => expect(nameField()).toHaveValue('Kita Berlin · RU'))
    expect(previews[0].body).toEqual({ url: 't.me/kita' })
    expect(screen.getByText('Telegram · 1,240 members · filled from the link')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chat' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Group' }))
    await user.click(await screen.findByRole('button', { name: 'Kids & school' }))
    await user.type(screen.getByRole('textbox', { name: /^City/ }), 'Berlin')
    await user.type(screen.getByRole('textbox', { name: /^Why is it useful/ }), 'Free places')
    await user.click(await screen.findByRole('button', { name: 'Russian' }))
    await user.click(screen.getByRole('checkbox', { name: /owner or admin/ }))
    await user.click(send())

    expect(await screen.findByText('Sent for review')).toBeInTheDocument()
    expect(created[0].body).toEqual({
      from_country_id: 'ru', to_country_id: 'de', url: 't.me/kita', kind: 'group', name: 'Kita Berlin · RU', topic: 'kids',
      city: 'Berlin', description: 'Free places', languages: ['Russian'], submitter_is_owner: true,
    })
    await user.click(screen.getAllByRole('button', { name: 'Close' })[1])
    expect(onClose).toHaveBeenCalled()
  })

  it('takes the next link’s name, but keeps a typed one', async () => {
    const user = userEvent.setup()
    open()
    await user.type(urlField(), 't.me/kita')
    await user.tab()
    await waitFor(() => expect(nameField()).toHaveValue('Kita Berlin · RU'))

    capture('post', '/api/community-link/preview', { ...preview, name: 'Jobs', membersCount: null })
    await user.clear(urlField())
    await user.type(urlField(), '@jobs')
    await user.tab()
    await waitFor(() => expect(nameField()).toHaveValue('Jobs'))

    await user.clear(nameField())
    await user.type(nameField(), 'Mine')
    capture('post', '/api/community-link/preview', { ...preview, name: 'Other' })
    await user.clear(urlField())
    await user.type(urlField(), '@other')
    await user.tab()
    expect(await screen.findByText(/filled from the link/)).toBeInTheDocument()
    expect(nameField()).toHaveValue('Mine')
  })

  it('shows an invite link that tells nothing, and requires the rest', async () => {
    const user = userEvent.setup()
    previews = capture('post', '/api/community-link/preview', { ...preview, platform: 'viber', handle: null, name: null, membersCount: null, kinds: ['group'] })
    open()
    await user.type(urlField(), 'https://invite.viber.com/?g2=abc')
    await user.tab()
    expect(await screen.findByText('Invite link')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Kind' })).not.toBeInTheDocument()

    await user.click(send())

    expect(screen.getByText('Give it a name.')).toBeInTheDocument()
    expect(screen.getByText('Choose a topic.')).toBeInTheDocument()
  })

  it('asks for a link first', async () => {
    const user = userEvent.setup()
    open()
    await user.click(send())
    expect(screen.getByText('Paste a link or @username.')).toBeInTheDocument()
    expect(previews).toHaveLength(0)
  })

  it('tells what is wrong with a refused link', async () => {
    const user = userEvent.setup()
    capture('post', '/api/community-link/preview', { error: 'This is a personal account' }, 422)
    open()
    await user.type(urlField(), '@ivan')
    await user.tab()
    expect(await screen.findByRole('alert')).toHaveTextContent('This is a personal account')
    expect(screen.queryByRole('group', { name: 'Kind' })).not.toBeInTheDocument()
  })

  it('falls back to a general message for a refusal without one', async () => {
    const user = userEvent.setup()
    capture('post', '/api/community-link/preview', null, 422)
    open()
    await user.type(urlField(), '@ivan')
    await user.tab()
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
  })

  it.each([
    [429, {}, "You've sent a lot of links. Try again later."],
    [422, { error: 'x', constraint: 'community_links_url_corridor_key' }, 'This corridor already lists it.'],
    [422, { error: 'topic is unknown' }, 'topic is unknown'],
    [500, 'Internal Server Error', 'Something went wrong. Please try again.'],
  ])('offers every kind when the link cannot be read, and explains a %i on sending', async (status, body, message) => {
    const user = userEvent.setup()
    capture('post', '/api/community-link/preview', 'Too many requests', 429)
    capture('post', '/api/community-link/create', body, status)
    open()
    await user.type(urlField(), '@kita')
    await user.tab()
    await user.click(await screen.findByRole('button', { name: 'Channel' }))
    await user.type(nameField(), 'Kita')
    await user.click(await screen.findByRole('button', { name: 'Kids & school' }))
    await user.click(send())

    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  it.each([
    ['link_unsupported', 'Only Telegram, WhatsApp, Facebook and Viber links to a chat, channel, group or bot can be added.'],
    ['telegram_not_found', 'Telegram has no such username.'],
    ['telegram_personal_account', 'This is a personal account or phone number, not a chat, channel, group or bot.'],
  ])('explains a refusal of %s in the reader’s language', async (code, message) => {
    const user = userEvent.setup()
    capture('post', '/api/community-link/preview', { error: 'server words', code }, 422)
    open()
    await user.type(urlField(), '@ivan')
    await user.tab()
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it.each([
    ['link_kind_mismatch', "This link can't be of that kind. Choose another."],
    ['link_changed', 'The link changed meanwhile. Close this and try again.'],
  ])('explains a %s on saving', async (code, message) => {
    const user = userEvent.setup()
    capture('post', '/api/community-link/create', { error: 'server words', code }, 422)
    open()
    await user.type(urlField(), '@kita')
    await user.tab()
    await waitFor(() => expect(nameField()).toHaveValue('Kita Berlin · RU'))
    await user.click(await screen.findByRole('button', { name: 'Kids & school' }))
    await user.click(send())
    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  it('reads a new address first, instead of sending what the previous one filled in', async () => {
    const user = userEvent.setup()
    const created = capture('post', '/api/community-link/create', myCommunityLink())
    open()
    await user.type(urlField(), 't.me/kita')
    await user.tab()
    await waitFor(() => expect(nameField()).toHaveValue('Kita Berlin · RU'))
    await user.click(await screen.findByRole('button', { name: 'Kids & school' }))

    const next = capture('post', '/api/community-link/preview', { ...preview, name: 'Jobs' })
    await user.clear(urlField())
    await user.type(urlField(), '@jobs')
    // Enter in the field: the browser submits, the focus stays where it is (user-event does not
    // count the sheet's button, which sits outside the form).
    fireEvent.submit(urlField().closest('form')!)

    await waitFor(() => expect(nameField()).toHaveValue('Jobs'))
    expect(next[0].body).toEqual({ url: '@jobs' })
    expect(created).toHaveLength(0)
    await user.click(send())
    await waitFor(() => expect(created[0]?.body).toMatchObject({ url: '@jobs', name: 'Jobs' }))
  })

  it('says when the topics could not be loaded', async () => {
    capture('get', '/api/community-link/facets', 'Internal Server Error', 500)
    open()
    expect(await screen.findByText("Couldn't load the topics. Close this and try again.")).toBeInTheDocument()
  })

  it('closes on cancel', async () => {
    const user = userEvent.setup()
    const onClose = open()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
  })
})

describe('editing a link', () => {
  const link = myCommunityLink({ id: 'l1', status: 'live', name: 'Old name', url: 'https://t.me/kita', city: 'Berlin' })

  it('starts from the link, warns about review and saves the changes', async () => {
    const user = userEvent.setup()
    const updated = capture('put', '/api/community-link/update/l1', myCommunityLink())
    open({ link })

    expect(await screen.findByText('Saving sends the link back to review.')).toBeInTheDocument()
    expect(urlField()).toHaveValue('https://t.me/kita')
    await screen.findByText(/filled from the link/)
    expect(nameField()).toHaveValue('Old name')
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()

    await user.clear(nameField())
    await user.type(nameField(), 'New name')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Sent for review')).toBeInTheDocument()
    expect(updated[0].body).toEqual({ kind: 'chat', name: 'New name', topic: 'newcomers', city: 'Berlin', description: '', languages: [] })
  })

  it('keeps a stored bot a bot when Telegram cannot be asked', async () => {
    const user = userEvent.setup()
    // Without Telegram the preview only knows what the URL suggests: `@BotFather` looks like a chat.
    capture('post', '/api/community-link/preview', { ...preview, name: null, membersCount: null, kinds: ['channel', 'chat', 'group'] })
    const updated = capture('put', '/api/community-link/update/l1', myCommunityLink())
    open({ link: { ...link, kind: 'bot', url: 'https://t.me/BotFather' } })
    await screen.findByRole('button', { name: 'Chat' })

    expect(screen.getByRole('button', { name: 'Bot' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(updated[0]?.body).toMatchObject({ kind: 'bot' }))
  })

  it('goes back to the stored kind when the stored address is put back', async () => {
    const user = userEvent.setup()
    open({ link: { ...link, kind: 'channel', url: 'https://t.me/news' } })
    await screen.findByText(/filled from the link/)
    // The preview offers chat and group only: the stored channel stays chosen beside them.
    expect(screen.getByRole('button', { name: 'Channel' })).toHaveAttribute('aria-pressed', 'true')

    await user.clear(urlField())
    await user.type(urlField(), '@other')
    await user.tab()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Chat' })).toHaveAttribute('aria-pressed', 'true'))

    await user.clear(urlField())
    await user.type(urlField(), 'https://t.me/news')
    await user.tab()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Channel' })).toHaveAttribute('aria-pressed', 'true'))
  })

  it.each([
    ['live', 'The changes are published.'],
    ['rejected', /stays rejected/],
  ] as const)('says what happens to a link the server keeps %s', async (status, message) => {
    const user = userEvent.setup()
    capture('put', '/api/community-link/update/l1', myCommunityLink({ status }))
    open({ link: { ...link, status } })
    await screen.findByText(/filled from the link/)

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.queryByText('Sent for review')).not.toBeInTheDocument()
  })

  it.each(['moderator', 'admin'] as const)('does not warn a %s about review: their edit stays published', async (role) => {
    const requests = capture('get', '/api/user/me', userProfile({ role }))
    open({ link })
    await screen.findByText(/filled from the link/)
    await waitFor(() => expect(requests).toHaveLength(1))

    expect(screen.queryByText('Saving sends the link back to review.')).not.toBeInTheDocument()
  })

  it('deletes after a confirmation', async () => {
    const user = userEvent.setup()
    const removed = capture('delete', '/api/community-link/delete/l1', 'OK')
    const onClose = open({ link: { ...link, status: 'rejected' } })

    expect(screen.queryByText('Saving sends the link back to review.')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete link' }))
    await user.click(screen.getAllByRole('button', { name: 'Cancel' })[0])
    await user.click(screen.getByRole('button', { name: 'Delete link' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(removed).toHaveLength(1)
  })

  it('says when deleting fails', async () => {
    const user = userEvent.setup()
    capture('delete', '/api/community-link/delete/l1', 'Internal Server Error', 500)
    open({ link })
    await user.click(screen.getByRole('button', { name: 'Delete link' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument()
  })
})
