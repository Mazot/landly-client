import clsx from 'clsx'
import { useTranslation } from 'react-i18next'
import type { LinkKind, LinkPlatform } from '@/types/api'
import { PLATFORM_CLASSES, PLATFORM_NAMES } from './constants/platforms'
import { Badge } from './DS/Badge'
import { Button } from './DS/Button'
import { Card } from './DS/Card'
import { Icon } from './DS/Icon'
import { IconButton } from './DS/IconButton'
import { UI_NS } from './i18n'
import { PlatformTile } from './PlatformTile'
import { VerifiedMark } from './VerifiedMark'

/** Languages shown on a card before "+N". */
const LANGUAGES_SHOWN = 3

export interface LinkCardProps {
  platform: LinkPlatform
  kind: LinkKind
  name: string
  url: string
  /** `@name` or a phone number; null reads "Invite link". */
  handle: string | null
  description: string | null
  verified: boolean
  /** Topic title. */
  topic: string
  /** City, or the label of "the whole country". */
  place: string
  languages: string[]
  /** Formatted member count. */
  members?: string
  /** Short remark next to the count: "Just added". */
  note?: string
  /** Bookmark state; without `onToggleSave` there is no bookmark. */
  saved?: boolean
  onToggleSave?: () => void
  onReport?: () => void
}

/** A chat, channel, group or bot of the catalogue: who it is, what it is about, a way in. */
export function LinkCard({ platform, kind, name, url, handle, description, verified, topic, place, languages, members, note, saved, onToggleSave, onReport }: LinkCardProps) {
  const { t } = useTranslation(UI_NS)
  const action = t(kind === 'bot' ? 'link.start' : kind === 'channel' ? 'link.open' : 'link.join')
  const hidden = languages.length - LANGUAGES_SHOWN
  return (
    <Card as="article" className="flex h-full flex-col gap-2.75">
      <div className="flex items-start gap-3">
        <PlatformTile platform={platform} kind={kind} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="m-0 truncate text-md leading-tight font-bold text-ink-1">{name}</h3>
            {verified && <VerifiedMark />}
          </div>
          <div className="mt-1 truncate text-xs font-medium text-ink-3">
            <span className={clsx('font-bold', PLATFORM_CLASSES[platform].text)}>{t(`link.kind.${kind}`, { platform: PLATFORM_NAMES[platform] })}</span> · {handle ?? t('link.inviteLink')}
          </div>
        </div>
        {onToggleSave && <IconButton icon="bookmark" label={t(saved ? 'link.unsave' : 'link.save', { name })} pressed={!!saved} onClick={onToggleSave} />}
      </div>
      {description && <p className="m-0 line-clamp-2 text-label font-medium text-ink-2">{description}</p>}
      <div className="flex flex-wrap gap-1.5">
        <Badge>{topic}</Badge>
        <Badge icon="pin">{place}</Badge>
        {languages.slice(0, LANGUAGES_SHOWN).map((language) => (
          <Badge key={language}>{language}</Badge>
        ))}
        {hidden > 0 && <Badge>{t('link.moreLanguages', { count: hidden })}</Badge>}
      </div>
      <div className="mt-auto flex items-center gap-2.5 border-t border-border-1 pt-2.75">
        {members && (
          <span className="inline-flex items-center gap-1.5 text-label font-bold whitespace-nowrap text-ink-1">
            <Icon name="users" size={13} />
            {members}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink-3">{note}</span>
        {onReport && <IconButton icon="flag" label={t('link.report', { name })} size="sm" onClick={onReport} />}
        <Button href={url} variant="secondary" size="sm" iconRight="external" aria-label={`${action}: ${name}`}>
          {action}
        </Button>
      </div>
    </Card>
  )
}
