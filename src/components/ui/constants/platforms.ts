import type { LinkKind, LinkPlatform } from '@/types/api'
import type { IconName } from '../DS/Icon'

/** Token classes per community-link platform. */
export const PLATFORM_CLASSES: Record<LinkPlatform, { dot: string; soft: string; text: string }> = {
  telegram: { dot: 'bg-platform-telegram', soft: 'bg-platform-telegram-soft', text: 'text-platform-telegram' },
  whatsapp: { dot: 'bg-platform-whatsapp', soft: 'bg-platform-whatsapp-soft', text: 'text-platform-whatsapp' },
  facebook: { dot: 'bg-platform-facebook', soft: 'bg-platform-facebook-soft', text: 'text-platform-facebook' },
  viber: { dot: 'bg-platform-viber', soft: 'bg-platform-viber-soft', text: 'text-platform-viber' },
}

/** Brand names, the same in every language. */
export const PLATFORM_NAMES: Record<LinkPlatform, string> = { telegram: 'Telegram', whatsapp: 'WhatsApp', facebook: 'Facebook', viber: 'Viber' }

export const LINK_KIND_ICONS: Record<LinkKind, IconName> = { channel: 'megaphone', chat: 'chat', group: 'users', bot: 'bot' }
