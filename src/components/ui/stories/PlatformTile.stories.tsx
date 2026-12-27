import type { Meta, StoryObj } from '@storybook/react-vite'
import { LINK_KINDS, LINK_PLATFORMS } from '@/types/api'
import { PlatformTile } from '../PlatformTile'

const meta = {
  title: 'Data display/PlatformTile',
  component: PlatformTile,
  args: { platform: 'telegram', kind: 'chat', size: 'lg' },
  argTypes: { platform: { control: 'select', options: LINK_PLATFORMS }, kind: { control: 'select', options: LINK_KINDS } },
} satisfies Meta<typeof PlatformTile>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const EveryPlatformAndKind: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      {LINK_PLATFORMS.flatMap((platform) => LINK_KINDS.map((kind) => <PlatformTile key={`${platform}-${kind}`} {...args} platform={platform} kind={kind} />))}
    </div>
  ),
}
