import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Callout, EmptyState, Sheet, TextLink } from '@/components/ui'
import { useDeleteLink } from '@/hooks/useCommunityLinks'
import type { MyCommunityLink, Uuid } from '@/types/api'
import { LinkForm } from './LinkForm'

export interface LinkSheetProps {
  corridor: { fromId: Uuid; toId: Uuid }
  country: string
  /** Edit this link of the caller's instead of adding one. */
  link?: MyCommunityLink
  onClose: () => void
}

/** The add / edit form in a sheet, then "sent for review"; an own link can also be deleted here. */
export function LinkSheet({ corridor, country, link, onClose }: LinkSheetProps) {
  const { t } = useTranslation()
  const formId = useId()
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const remove = useDeleteLink()

  return (
    <Sheet
      open
      onClose={onClose}
      width="lg"
      title={t(link ? 'chats.form.editTitle' : 'chats.form.title')}
      subtitle={sent ? undefined : t('chats.form.subtitle')}
      footer={
        sent ? (
          <Button block onClick={onClose}>
            {t('chats.form.close')}
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              {t('chats.form.cancel')}
            </Button>
            <Button type="submit" form={formId} variant="accent" block loading={busy}>
              {t(link ? 'chats.form.save' : 'chats.form.submit')}
            </Button>
          </>
        )
      }
    >
      {sent ? (
        <EmptyState icon="check" tone="success" align="center" card={false} title={t('chats.form.sent')} description={t('chats.form.sentHint')} />
      ) : (
        <>
          <LinkForm id={formId} corridor={corridor} country={country} link={link} onDone={() => setSent(true)} onBusy={setBusy} />
          {link && !confirming && (
            <TextLink tone="danger" onClick={() => setConfirming(true)}>
              {t('chats.form.delete')}
            </TextLink>
          )}
          {link && confirming && (
            <Callout
              tone="danger"
              title={t('chats.form.deleteConfirm', { name: link.name })}
              actions={
                <>
                  <Button variant="danger" size="sm" loading={remove.isPending} onClick={() => remove.mutate(link.id, { onSuccess: onClose })}>
                    {t('chats.form.deleteYes')}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setConfirming(false)}>
                    {t('chats.form.cancel')}
                  </Button>
                </>
              }
            >
              {remove.isError ? t('chats.form.errors.generic') : undefined}
            </Callout>
          )}
        </>
      )}
    </Sheet>
  )
}
