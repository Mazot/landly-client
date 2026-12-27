import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { communityLink } from '@/test/factories'
import { renderApp } from '@/test/render'
import { capture } from '@/test/server'
import { ReportLinkSheet } from '../ReportLinkSheet'

const link = communityLink({ id: 'l1', name: 'Flat deals' })

const open = () => {
  const onClose = vi.fn()
  renderApp(<ReportLinkSheet link={link} onClose={onClose} />)
  return onClose
}
const reason = () => screen.getByRole('textbox', { name: "What's wrong?" })
const send = () => screen.getByRole('button', { name: 'Send report' })

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

describe('ReportLinkSheet', () => {
  it('sends the reason and thanks', async () => {
    const user = userEvent.setup()
    const reports = capture('post', '/api/report/create', { id: 'r1' })
    const onClose = open()

    await user.type(reason(), '  Asks for a deposit ')
    await user.click(send())

    expect(await screen.findByText('Thanks. Moderators will check it.')).toBeInTheDocument()
    expect(reports[0].body).toEqual({ target_kind: 'link', target_id: 'l1', reason: 'Asks for a deposit' })
    await user.click(screen.getAllByRole('button', { name: 'Close' })[1])
    expect(onClose).toHaveBeenCalled()
  })

  it('needs a reason', async () => {
    const user = userEvent.setup()
    open()
    await user.type(reason(), '   ')
    await user.click(send())
    expect(screen.getByRole('alert')).toHaveTextContent('Say what is wrong.')
    await user.type(reason(), 'Spam')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([
    [429, 'Too many requests. Try again in a minute.'],
    [500, 'Something went wrong. Please try again.'],
  ])('explains a %i', async (status, message) => {
    const user = userEvent.setup()
    capture('post', '/api/report/create', 'error', status)
    const onClose = open()

    await user.type(reason(), 'Spam')
    await user.click(send())

    expect(await screen.findByText(message)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
  })
})
