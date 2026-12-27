import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { LinkCard } from '../LinkCard'

const meta = {
  title: 'Data display/LinkCard',
  component: LinkCard,
  args: {
    platform: 'telegram',
    kind: 'chat',
    name: 'Russians in Berlin',
    url: 'https://t.me/berlin_ru_chat',
    handle: '@berlin_ru_chat',
    description: 'First questions after the move: Anmeldung, SIM, transport. Search the history before asking.',
    verified: true,
    topic: 'Newcomers',
    place: 'Berlin',
    languages: ['Russian'],
    members: '38K',
    saved: false,
    onToggleSave: fn(),
    onReport: fn(),
  },
} satisfies Meta<typeof LinkCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Saved: Story = { args: { saved: true } }

/** Invite link, long name and many languages; nothing to count, just added. */
export const InviteWithLongTexts: Story = {
  args: {
    platform: 'whatsapp',
    kind: 'group',
    name: 'Mamas and papas of Charlottenburg-Wilmersdorf and around',
    handle: null,
    verified: false,
    topic: 'Kids & school',
    languages: ['Russian', 'Ukrainian', 'German', 'English', 'Polish'],
    members: undefined,
    note: 'Just added',
  },
}

export const Bot: Story = { args: { kind: 'bot', name: 'Termin Watch', handle: '@termin_watch_bot', description: null, onToggleSave: undefined, onReport: undefined } }
