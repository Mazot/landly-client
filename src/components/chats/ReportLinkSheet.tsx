import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Callout, EmptyState, Field, Sheet, TextArea } from '@/components/ui'
import { useCreateReport } from '@/hooks/useReports'
import { apiErrorStatus } from '@/lib/errors'
import { REPORT_REASON_MAX_CHARS, type CommunityLink } from '@/types/api'

export interface ReportLinkSheetProps {
  link: CommunityLink
  onClose: () => void
}

/** "Report a link": the reason goes to the moderators, who decide whether it stays. */
export function ReportLinkSheet({ link, onClose }: ReportLinkSheetProps) {
  const { t } = useTranslation()
  const report = useCreateReport()
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)

  const send = () => {
    const text = reason.trim()
    if (!text) return setMissing(true)
    report.mutate({ target_kind: 'link', target_id: link.id, reason: text })
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={t('chats.report.title', { name: link.name })}
      subtitle={report.isSuccess ? undefined : t('chats.report.subtitle')}
      footer={
        report.isSuccess ? (
          <Button block onClick={onClose}>
            {t('chats.form.close')}
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              {t('chats.form.cancel')}
            </Button>
            <Button variant="accent" block loading={report.isPending} onClick={send}>
              {t('chats.report.submit')}
            </Button>
          </>
        )
      }
    >
      {report.isSuccess ? (
        <EmptyState icon="check" tone="success" align="center" card={false} title={t('chats.report.sent')} />
      ) : (
        <div className="flex flex-col gap-3 pb-2">
          <Field label={t('chats.report.reason')} error={missing && !reason.trim() ? t('chats.report.required') : undefined}>
            <TextArea rows={4} maxLength={REPORT_REASON_MAX_CHARS} value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
          {report.isError && <Callout tone="danger">{t(apiErrorStatus(report.error) === 429 ? 'chats.report.tooMany' : 'chats.form.errors.generic')}</Callout>}
        </div>
      )}
    </Sheet>
  )
}
