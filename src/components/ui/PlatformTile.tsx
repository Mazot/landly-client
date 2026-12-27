import clsx from 'clsx'
import type { LinkKind, LinkPlatform } from '@/types/api'
import { LINK_KIND_ICONS, PLATFORM_CLASSES } from './constants/platforms'
import { Icon } from './DS/Icon'

export interface PlatformTileProps {
  platform: LinkPlatform
  kind: LinkKind
  /** 40 / 46 px. */
  size?: 'md' | 'lg'
}

/** Square tile of a community link: the platform's colour with the kind's icon. Decorative. */
export function PlatformTile({ platform, kind, size = 'lg' }: PlatformTileProps) {
  const colors = PLATFORM_CLASSES[platform]
  return (
    <span aria-hidden="true" className={clsx('inline-flex shrink-0 items-center justify-center rounded-r3', size === 'lg' ? 'size-11.5' : 'size-10', colors.soft, colors.text)}>
      <Icon name={LINK_KIND_ICONS[kind]} size={size === 'lg' ? 21 : 18} />
    </span>
  )
}
