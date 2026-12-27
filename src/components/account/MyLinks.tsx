import { compact } from 'es-toolkit'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LinkSheet } from '@/components/chats/LinkSheet'
import { Callout, EmptyState, InlineStatus, List, ListItem, PLATFORM_NAMES, PlatformTile, Section, StatusBadge, TextLink } from '@/components/ui'
import { useUiLocale } from '@/hooks/useUiLocale'
import { formatAgo, formatDay } from '@/lib/dates'
import { ROUTES } from '@/lib/routes'
import { ShowMore, type ShowMoreProps } from './ShowMore'
import type { Country, MyCommunityLink } from '@/types/api'

export interface MyLinksProps {
  /** `undefined` while loading. */
  links: MyCommunityLink[] | undefined
  error: boolean
  /** Names the link's destination country in the edit form. */
  countries: Country[]
  more: ShowMoreProps
}

/** "My links": the caller's chats and bots in every moderation status, with the moderator's note. */
export function MyLinks({ links, error, countries, more }: MyLinksProps) {
  const { t } = useTranslation()
  const locale = useUiLocale()
  const [editing, setEditing] = useState<MyCommunityLink>()

  const standing = (link: MyCommunityLink) => {
    if (link.status === 'live') return t('account.links.liveSince', { date: formatDay(link.publishedAt ?? link.updatedAt, locale) })
    const ago = formatAgo(link.updatedAt, locale)
    if (link.status === 'rejected') return t('account.links.rejected', { ago })
    return link.moderationNote ? t('account.changesRequested', { ago }) : t('account.links.submitted', { ago })
  }

  return (
    <Section as="h2" title={t('account.links.title')} subtitle={t('account.links.subtitle')} action={<TextLink to={`${ROUTES.chats}?add=1`}>{t('account.links.add')}</TextLink>}>
      {error ? (
        <Callout tone="danger">{t('account.links.loadFailed')}</Callout>
      ) : !links ? (
        <InlineStatus>{t('account.loading')}</InlineStatus>
      ) : links.length === 0 ? (
        <EmptyState icon="chat" title={t('account.links.empty')} description={t('account.links.emptyHint')} />
      ) : (
        <>
          <List label={t('account.links.title')}>
            {links.map((link) => (
              <ListItem
                key={link.id}
                variant="card"
                leading={<PlatformTile platform={link.platform} kind={link.kind} size="md" />}
                title={link.name}
                subtitle={compact([PLATFORM_NAMES[link.platform], standing(link)]).join(' · ')}
                trailing={<StatusBadge status={link.status} />}
                footer={
                  <>
                    {link.moderationNote && (
                      <Callout tone="danger" icon={false}>
                        <b>{t('account.moderator')}</b> {link.moderationNote}
                      </Callout>
                    )}
                    <TextLink icon="pencil" onClick={() => setEditing(link)}>
                      {t('account.links.edit')}
                    </TextLink>
                  </>
                }
              />
            ))}
          </List>
          <ShowMore {...more} />
        </>
      )}
      {editing && (
        <LinkSheet
          link={editing}
          corridor={{ fromId: editing.fromCountryId, toId: editing.toCountryId }}
          country={countries.find((country) => country.id === editing.toCountryId)?.name ?? ''}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Section>
  )
}
