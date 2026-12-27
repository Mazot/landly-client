import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { LinkCard } from '@/components/ui'
import { useSavedLinks } from '@/hooks/useSavedPlaces'
import { useUiLocale } from '@/hooks/useUiLocale'
import { formatDay } from '@/lib/dates'
import { formatMembers, isJustAdded } from '@/lib/links'
import { ROUTES, type ReturnState } from '@/lib/routes'
import { useAuthStore } from '@/stores/authStore'
import type { CommunityLink, LinkTopicCount } from '@/types/api'
import { ReportLinkSheet } from './ReportLinkSheet'

export interface LinkListProps {
  links: CommunityLink[]
  /** Resolves a link's topic slug to its title. */
  topics: LinkTopicCount[]
  /** Destination country, for links that are not about one city. */
  country: string
}

/** The catalogue's cards. Saving and reporting need an account: a guest is sent to sign in and back. */
export function LinkList({ links, topics, country }: LinkListProps) {
  const { t } = useTranslation()
  const locale = useUiLocale()
  const navigate = useNavigate()
  const location = useLocation()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const saved = useSavedLinks()

  const [reporting, setReporting] = useState<CommunityLink>()
  const signedIn = (action: () => void) => {
    if (isAuthenticated) return action()
    const state: ReturnState = { from: { pathname: location.pathname, search: location.search } }
    navigate(ROUTES.signIn, { state })
  }

  const note = (link: CommunityLink) => {
    if (isJustAdded(link.publishedAt)) return t('chats.justAdded')
    // A read without a count found nothing to vouch for (a link that stopped working included).
    return link.membersCount !== null && link.metadataRefreshedAt ? t('chats.checked', { date: formatDay(link.metadataRefreshedAt, locale) }) : undefined
  }

  return (
    <>
      <ul aria-label={t('chats.list')} className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
        {links.map((link) => (
          <li key={link.id} className="min-w-0">
            <LinkCard
              platform={link.platform}
              kind={link.kind}
              name={link.name}
              url={link.url}
              handle={link.handle}
              description={link.description}
              verified={link.verified}
              topic={topics.find((topic) => topic.slug === link.topic)?.title ?? link.topic}
              place={link.city ?? t('chats.wholeCountry', { country })}
              languages={link.languages}
              members={link.membersCount === null ? undefined : formatMembers(link.membersCount, locale)}
              note={note(link)}
              saved={isAuthenticated && saved.isSaved(link.id)}
              onToggleSave={() => signedIn(() => saved.toggle(link.id))}
              onReport={() => signedIn(() => setReporting(link))}
            />
          </li>
        ))}
      </ul>
      {reporting && <ReportLinkSheet link={reporting} onClose={() => setReporting(undefined)} />}
    </>
  )
}
