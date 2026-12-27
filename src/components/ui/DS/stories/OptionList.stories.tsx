import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { OptionList } from '../OptionList'

const meta = {
  title: 'Forms/OptionList',
  component: OptionList,
  args: {
    label: 'Topic',
    value: '',
    onChange: fn(),
    options: [
      { value: '', label: 'All topics', count: 64 },
      { value: 'newcomers', label: 'Newcomers', count: 9 },
      { value: 'jobs', label: 'Jobs', count: 7 },
      { value: 'events', label: 'Events & hobbies' },
    ],
  },
} satisfies Meta<typeof OptionList>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Chosen: Story = { args: { value: 'jobs' } }
