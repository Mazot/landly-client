import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { formatDay } from '@/lib/dates'
import { useAuthStore } from '@/stores/authStore'
import { useCorridorStore } from '@/stores/corridorStore'
import { authUser, communityLink, country, linkFacets, list, savedItem, userProfile } from '@/test/factories'
import { renderApp } from '@/test/render'
import { capture } from '@/test/server'
import { setViewportWidth } from '@/test/viewport'
import ChatsPage from '../ChatsPage'

const russia = country({ name: 'Russia', flag: '🇷🇺' })
const germany = country({ name: 'Germany', flag: '🇩🇪' })
const berlin = communityLink({ id: 'l1', name: 'Russians in Berlin', city: 'Berlin', membersCount: 38_300, publishedAt: '2026-01-10T10:00:00', metadataRefreshedAt: '2026-01-12T10:00:00' })
const jobs = communityLink({ id: 'l2', name: 'Jobs in Germany', kind: 'channel', city: null, topic: 'jobs', publishedAt: new Date().toISOString() })
const unknownTopic = communityLink({ id: 'l3', name: 'Old topic', topic: 'retired', publishedAt: null })

function Probe() {
  const location = useLocation()
  return <output data-testid="url">{location.pathname + location.search}</output>
}

const open = (route = '/chats') =>
  renderApp(
    <>
      <Routes>
        <Route path="/chats" element={<ChatsPage />} />
        <Route path="/signin" element={<p>Sign in screen</p>} />
      </Routes>
      <Probe />
    </>,
    { route },
  )

const url = () => screen.getByTestId('url').textContent
const corridorQuery = { from_country_id: russia.id, to_country_id: germany.id }

let lists: ReturnType<typeof capture>

beforeEach(async () => {
  await i18n.changeLanguage('en')
  capture('get', '/api/common/countries', [russia, germany])
  capture('get', '/api/community-link/facets', linkFacets({ total: 3 }))
  lists = capture('get', '/api/community-link/list', list([berlin, jobs, unknownTopic]))
})

describe('ChatsPage', () => {
  it('shows the links of the corridor with their topic, place and freshness', async () => {
    open()

    const items = await screen.findByRole('list', { name: 'Links' })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Chats & channels')
    expect(await screen.findByText('Russia → Germany · 3 links')).toBeInTheDocument()
    expect(Object.fromEntries(lists[0].query)).toEqual({ ...corridorQuery, sort: 'recommended', limit: '20', offset: '0' })

    const [first, second, third] = within(items).getAllByRole('article')
    expect(within(first).getByText('Newcomers')).toBeInTheDocument()
    expect(within(first).getByText('Berlin')).toBeInTheDocument()
    expect(within(first).getByText('38.3K')).toBeInTheDocument()
    expect(within(first).getByText(`Checked ${formatDay('2026-01-12T10:00:00', 'en')}`)).toBeInTheDocument()
    expect(within(second).getByText('All of Germany')).toBeInTheDocument()
    expect(within(second).getByText('Just added')).toBeInTheDocument()
    // A topic the counters do not know is shown by its slug.
    expect(within(third).getByText('retired')).toBeInTheDocument()
  })

  it('narrows by topic, city, kind, platform and order, keeping them in the URL', async () => {
    const user = userEvent.setup()
    open()
    await screen.findByRole('list', { name: 'Links' })
    const sidebar = screen.getByRole('complementary', { name: 'Filters' })

    await user.click(await within(sidebar).findByRole('radio', { name: 'Jobs 1' }))
    await user.selectOptions(within(sidebar).getByRole('combobox', { name: 'City' }), 'Berlin')
    await user.click(screen.getByRole('radio', { name: 'Chats & groups' }))
    await user.click(screen.getByRole('button', { name: 'Viber' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Order' }), 'newest')

    expect(url()).toBe('/chats?topic=jobs&city=Berlin&platforms=viber&kind=chat&sort=newest')
    await waitFor(() => expect(Object.fromEntries(lists[lists.length - 1].query)).toEqual({ ...corridorQuery, topic: 'jobs', city: 'Berlin', platforms: 'viber', kinds: 'chat,group', sort: 'newest', limit: '20', offset: '0' }))

    // Bots are not on Viber: the choice is dropped with the tab.
    await user.click(screen.getByRole('radio', { name: 'Bots' }))
    expect(url()).toBe('/chats?topic=jobs&city=Berlin&kind=bot&sort=newest')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Useful bots')
    expect(screen.queryByRole('button', { name: 'Viber' })).not.toBeInTheDocument()
    await user.click(within(sidebar).getByRole('radio', { name: 'All topics 3' }))
    await user.selectOptions(within(sidebar).getByRole('combobox', { name: 'City' }), '')
    expect(url()).toBe('/chats?kind=bot&sort=newest')
  })

  it('asks the server once typing pauses', async () => {
    const user = userEvent.setup()
    open()
    await screen.findByRole('list', { name: 'Links' })

    await user.type(screen.getByRole('searchbox', { name: 'Search chats, channels, bots' }), 'kita')

    expect(url()).toBe('/chats?q=kita')
    await waitFor(() => expect(lists[lists.length - 1].query.get('q')).toBe('kita'))
    expect(lists.map((request) => request.query.get('q'))).toEqual([null, 'kita'])
  })

  it('offers to reset filters that match nothing, keeping a city from the URL selectable', async () => {
    const user = userEvent.setup()
    lists = capture('get', '/api/community-link/list', list([]))
    open('/chats?city=Bonn')

    expect(await screen.findByText('Nothing found')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Bonn' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reset filters' }))
    expect(url()).toBe('/chats')
    expect(await screen.findByText('No links yet')).toBeInTheDocument()
  })

  it('says when the links cannot be loaded', async () => {
    capture('get', '/api/community-link/list', 'Internal Server Error', 500)
    open()
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the links")
  })

  it('still lists the links when the counters fail, naming topics by slug', async () => {
    capture('get', '/api/community-link/facets', 'Internal Server Error', 500)
    open()
    const items = await screen.findByRole('list', { name: 'Links' })
    expect(within(items).getByText('jobs')).toBeInTheDocument()
  })

  it('keeps the cards when the next page fails, and lets it be asked again', async () => {
    const user = userEvent.setup()
    capture('get', '/api/community-link/list', list(Array.from({ length: 20 }, (_, i) => communityLink({ name: `Chat ${i}` }))))
    open()
    const more = await screen.findByRole('button', { name: 'Show more' })
    capture('get', '/api/community-link/list', 'Internal Server Error', 500)

    await user.click(more)

    expect(await screen.findByText("Couldn't load more links. Try again.")).toBeInTheDocument()
    expect(screen.getByText('Chat 0')).toBeInTheDocument()
    capture('get', '/api/community-link/list', list([jobs]))
    await user.click(screen.getByRole('button', { name: 'Show more' }))
    expect(await screen.findByText('Jobs in Germany')).toBeInTheDocument()
  })

  it('never asks for a longer search than the server takes', async () => {
    open(`/chats?q=${'a'.repeat(150)}`)
    await screen.findByRole('list', { name: 'Links' })

    const search = screen.getByRole('searchbox', { name: 'Search chats, channels, bots' })
    expect(search).toHaveAttribute('maxlength', '100')
    expect(search).toHaveValue('a'.repeat(100))
    expect(lists[0].query.get('q')).toBe('a'.repeat(100))
  })

  it('asks for a corridor when there are no countries to make one', async () => {
    capture('get', '/api/common/countries', [])
    open()
    expect(await screen.findByText('Choose a corridor to see its chats')).toBeInTheDocument()
  })

  it('sends a guest who saves a link to sign in', async () => {
    const user = userEvent.setup()
    open('/chats?kind=chat')
    await screen.findByRole('list', { name: 'Links' })

    await user.click(screen.getByRole('button', { name: 'Save Russians in Berlin' }))

    expect(screen.getByText('Sign in screen')).toBeInTheDocument()
    expect(url()).toBe('/signin')
  })

  it('saves and unsaves for a signed-in user', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setAuth(authUser())
    capture('get', '/api/user/me', userProfile())
    capture('get', '/api/corridor/list', list([]))
    capture('get', '/api/saved/list', list([savedItem({ id: 's1', kind: 'link', targetId: 'l1' })]))
    const created = capture('post', '/api/saved/create', savedItem())
    open()

    expect(await screen.findByRole('button', { name: 'Remove Russians in Berlin from saved' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save Jobs in Germany' }))
    await waitFor(() => expect(created[0]?.body).toEqual({ kind: 'link', target_id: 'l2' }))
  })

  it.each(['button', 'link'])('sends a guest who wants to add a link to sign in (%s)', async (way) => {
    const user = userEvent.setup()
    open(way === 'link' ? '/chats?add=1' : '/chats')
    if (way === 'button') await user.click(await screen.findByRole('button', { name: 'Add a link' }))
    expect(screen.getByText('Sign in screen')).toBeInTheDocument()
  })

  it('sends a guest who reports a link to sign in', async () => {
    const user = userEvent.setup()
    open()
    await screen.findByRole('list', { name: 'Links' })
    await user.click(screen.getByRole('button', { name: 'Report Russians in Berlin' }))
    expect(screen.getByText('Sign in screen')).toBeInTheDocument()
  })

  it.each([375, 1440])('opens the add form and the report form for a signed-in user (%ipx)', async (width) => {
    const user = userEvent.setup()
    setViewportWidth(width)
    useAuthStore.getState().setAuth(authUser())
    capture('get', '/api/user/me', userProfile())
    capture('get', '/api/corridor/list', list([]))
    capture('get', '/api/saved/list', list([]))
    capture('get', '/api/common/languages', [])
    open('/chats?kind=chat')
    await screen.findByRole('list', { name: 'Links' })

    await user.click(screen.getByRole('button', { name: 'Add a link' }))
    expect(url()).toBe('/chats?kind=chat&add=1')
    const sheet = screen.getByRole('dialog', { name: 'Add a link' })
    await user.click(within(sheet).getByRole('button', { name: 'Cancel' }))
    expect(url()).toBe('/chats?kind=chat')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Report Russians in Berlin' }))
    const report = screen.getByRole('dialog', { name: 'Report Russians in Berlin' })
    await user.click(within(report).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('loads the next page on demand', async () => {
    const user = userEvent.setup()
    capture('get', '/api/community-link/list', list(Array.from({ length: 20 }, (_, i) => communityLink({ name: `Chat ${i}` }))))
    open()
    const more = await screen.findByRole('button', { name: 'Show more' })
    const next = capture('get', '/api/community-link/list', list([jobs]))

    await user.click(more)

    expect(await screen.findByText('Jobs in Germany')).toBeInTheDocument()
    expect(next[0].query.get('offset')).toBe('20')
  })

  it.each([375, 834])('at %ipx offers topics and cities as a row, not a sidebar', async (width) => {
    const user = userEvent.setup()
    setViewportWidth(width)
    open()
    await screen.findByRole('list', { name: 'Links' })

    expect(screen.queryByRole('complementary', { name: 'Filters' })).not.toBeInTheDocument()
    const topics = screen.getByRole('group', { name: 'Topic' })
    await user.click(await within(topics).findByRole('button', { name: 'Jobs' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'City' }), 'Berlin')
    expect(url()).toBe('/chats?topic=jobs&city=Berlin')
    await user.click(within(topics).getByRole('button', { name: 'All topics' }))
    expect(url()).toBe('/chats?city=Berlin')
  })

  it('says when a count was read only where there is a count', async () => {
    // What a refresh leaves of a link that no longer works: a read time and no count.
    capture('get', '/api/community-link/list', list([communityLink({ name: 'Gone', membersCount: null, publishedAt: '2026-01-10T10:00:00', metadataRefreshedAt: '2026-01-12T10:00:00' })]))
    open()
    await screen.findByRole('list', { name: 'Links' })
    expect(screen.queryByText(/Checked/)).not.toBeInTheDocument()
  })

  it('drops the city when the destination changes, but not the one a shared link brought', async () => {
    const france = country({ name: 'France', flag: '🇫🇷' })
    capture('get', '/api/common/countries', [russia, germany, france])
    open('/chats?city=Berlin&topic=jobs')
    await screen.findByRole('list', { name: 'Links' })
    expect(url()).toBe('/chats?city=Berlin&topic=jobs')

    // Another origin, same destination: its cities are the same.
    act(() => useCorridorStore.getState().setCorridor(france.id, germany.id))
    await waitFor(() => expect(lists[lists.length - 1].query.get('from_country_id')).toBe(france.id))
    expect(url()).toBe('/chats?city=Berlin&topic=jobs')

    act(() => useCorridorStore.getState().setCorridor(russia.id, france.id))
    await waitFor(() => expect(url()).toBe('/chats?topic=jobs'))
    await waitFor(() => expect(lists[lists.length - 1].query.get('to_country_id')).toBe(france.id))
    expect(lists.some((request) => request.query.get('to_country_id') === france.id && request.query.has('city'))).toBe(false)
  })

  it('on a phone has its own header and short tab names', async () => {
    setViewportWidth(375)
    open()

    expect(await screen.findByText('Russia → Germany · 3 links')).toBeInTheDocument()
    expect(screen.getByText('Chats & bots')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Chats' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Order' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
  })
})
