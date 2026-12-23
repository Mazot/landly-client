import { useDebouncedValue } from '@tanstack/react-pacer'
import { Trans, useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { ShowMore } from '@/components/account/ShowMore'
import { LinkList } from '@/components/chats/LinkList'
import { TopicFilter } from '@/components/chats/TopicFilter'
import { AppShell } from '@/components/layout/AppShell'
import { Accent, Button, Callout, ChipGroup, EmptyState, InlineStatus, MobileHeader, PageHeader, PLATFORM_NAMES, SearchField, Segmented, Select } from '@/components/ui'
import { useCommunityLinks, useLinkFacets } from '@/hooks/useCommunityLinks'
import { useCurrentCorridor } from '@/hooks/useCurrentCorridor'
import { chatFiltersToQuery, DEFAULT_CHAT_FILTERS, isNarrowed, LINK_TABS, parseChatFilters, platformsOf, serializeChatFilters, type ChatFilters } from '@/lib/chatFilters'
import { useBreakpoint } from '@/lib/useBreakpoint'
import { LINK_SORTS, type LinkPlatform, type LinkSort } from '@/types/api'

/** How long the search waits for the typing to pause before it asks the server. */
export const SEARCH_TYPING_PAUSE_MS = 300

/**
 * Chats, channels and bots of the current corridor (public). Links are added by members and checked
 * by moderators; topics, cities and counts come from the server.
 */
export default function ChatsPage() {
  return (
    <AppShell>
      <ChatsScreen />
    </AppShell>
  )
}

function ChatsScreen() {
  const { t } = useTranslation()
  const size = useBreakpoint()
  const [params, setParams] = useSearchParams()
  const { from, to, isPending: corridorPending } = useCurrentCorridor()

  const filters = parseChatFilters(params)
  const setFilters = (next: ChatFilters) => setParams(serializeChatFilters(next), { replace: true })
  const change = (patch: Partial<ChatFilters>) => setFilters({ ...filters, ...patch })
  // Typing asks the server once it pauses; the list keeps its cards meanwhile.
  const [q] = useDebouncedValue(filters.q, { wait: SEARCH_TYPING_PAUSE_MS })

  const corridor = from && to ? { from_country_id: from.id, to_country_id: to.id } : undefined
  const facets = useLinkFacets(corridor)
  const links = useCommunityLinks(corridor && { ...corridor, ...chatFiltersToQuery({ ...filters, q }) })
  const rows = links.data ?? []

  const phone = size === 'phone'
  const desktop = size === 'desktop'
  const bots = filters.tab === 'bot'
  const country = to?.name ?? ''
  const narrowed = isNarrowed(filters)
  const summary = from && to && facets.data ? `${from.name} → ${to.name} · ${t('chats.count', { count: facets.data.total })}` : undefined
  const topicFilter = (layout: 'sidebar' | 'row') => (
    <TopicFilter layout={layout} facets={facets.data} country={country} topic={filters.topic} city={filters.city} onTopic={(topic) => change({ topic })} onCity={(city) => change({ city })} />
  )

  const results = () => {
    if (links.isError) return <Callout tone="danger">{t('chats.loadFailed')}</Callout>
    if (!links.data) {
      // Without a corridor (no countries at all) there is nothing to wait for.
      return corridor || corridorPending ? <InlineStatus>{t('chats.loading')}</InlineStatus> : <EmptyState icon="globe" title={t('chats.noCorridor')} />
    }
    if (rows.length === 0)
      return (
        <EmptyState
          icon="chat"
          title={t(narrowed ? 'chats.nothingFound' : 'chats.empty')}
          description={t(narrowed ? 'chats.nothingFoundHint' : 'chats.emptyHint')}
          action={
            narrowed ? (
              <Button variant="secondary" size="sm" onClick={() => setFilters(DEFAULT_CHAT_FILTERS)}>
                {t('chats.reset')}
              </Button>
            ) : undefined
          }
        />
      )
    return (
      <>
        <LinkList links={rows} topics={facets.data?.topics ?? []} country={country} />
        <ShowMore hasMore={links.hasNextPage} loading={links.isFetchingNextPage} onMore={() => void links.fetchNextPage()} />
      </>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {phone && <MobileHeader title={t('chats.title')} subtitle={summary} />}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-295 px-4 py-3.5 md:px-7 md:py-7 lg:grid lg:grid-cols-[15rem_1fr] lg:items-start lg:gap-9 lg:px-8 lg:py-8">
          {desktop && <aside aria-label={t('chats.filters')}>{topicFilter('sidebar')}</aside>}
          <div className="min-w-0">
            {!phone && (
              <PageHeader
                className="mb-5"
                size="lg"
                eyebrow={summary}
                title={<Trans i18nKey={bots ? 'chats.headingBots' : 'chats.heading'} components={{ accent: <Accent>x</Accent> }} />}
              />
            )}
            <div className="mb-3 flex flex-col gap-2.5 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <SearchField size="sm" aria-label={t('chats.search')} placeholder={t('chats.search')} value={filters.q} onChange={(event) => change({ q: event.target.value })} />
              </div>
              <Segmented
                block={phone}
                label={t('chats.kind')}
                options={LINK_TABS.map((tab) => ({ value: tab, label: t(phone && tab === 'chat' ? 'chats.tab.chatShort' : `chats.tab.${tab}`) }))}
                value={filters.tab}
                onChange={(tab) => change({ tab, platforms: filters.platforms.filter((platform) => platformsOf(tab).includes(platform)) })}
              />
            </div>
            {!desktop && <div className="mb-2.5">{topicFilter('row')}</div>}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
              <ChipGroup<LinkPlatform>
                multiple
                size="sm"
                scroll
                className="min-w-0"
                label={t('chats.platform')}
                options={platformsOf(filters.tab).map((platform) => ({ value: platform, label: PLATFORM_NAMES[platform], platform }))}
                value={filters.platforms}
                onChange={(platforms) => change({ platforms })}
              />
              <div className="w-full md:w-48">
                <Select size="sm" aria-label={t('chats.sort.label')} options={LINK_SORTS.map((sort) => ({ value: sort, label: t(`chats.sort.${sort}`) }))} value={filters.sort} onChange={(event) => change({ sort: event.target.value as LinkSort })} />
              </div>
            </div>
            {results()}
            <Callout className="mt-4" icon="flag">
              {t('chats.note')}
            </Callout>
          </div>
        </div>
      </div>
    </div>
  )
}
