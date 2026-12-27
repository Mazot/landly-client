import { useForm, useStore } from '@tanstack/react-form'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FormTextField } from '@/components/auth/FormTextField'
import { firstErrorKey } from '@/components/auth/schemas'
import { LanguagesField } from '@/components/place/LanguagesField'
import { Callout, Checkbox, ChipGroup, Field, Icon, InlineStatus, ListItem, PLATFORM_NAMES, PlatformTile, TextArea } from '@/components/ui'
import { useCreateLink, useLinkFacets, useLinkPreview, useUpdateLink } from '@/hooks/useCommunityLinks'
import { useUiLocale } from '@/hooks/useUiLocale'
import { useMe } from '@/hooks/useUser'
import { apiErrorBodyText, apiErrorCode, apiErrorConstraint, apiErrorStatus } from '@/lib/errors'
import { EMPTY_LINK, kindFor, toCreateLink, toLinkValues, toUpdateLink } from '@/lib/linkDraft'
import { CITY_MAX_CHARS, LINK_DESCRIPTION_MAX_CHARS, LINK_DUPLICATE_CONSTRAINT, LINK_ERROR_CODES, LINK_KINDS, LINK_NAME_MAX_CHARS, URL_MAX_CHARS, type LinkErrorCode, type MyCommunityLink, type Uuid } from '@/types/api'
import { linkSchema } from './schema'

/** How each refusal the server names is worded. */
const REFUSALS: Record<LinkErrorCode, string> = {
  link_unsupported: 'chats.form.errors.unsupported',
  telegram_not_found: 'chats.form.errors.notFound',
  telegram_personal_account: 'chats.form.errors.personal',
  link_kind_mismatch: 'chats.form.errors.kindMismatch',
  link_changed: 'chats.form.errors.changed',
}

export interface LinkFormProps {
  /** Id of the `<form>`, so a button outside it (the sheet's footer) can submit. */
  id: string
  corridor: { fromId: Uuid; toId: Uuid }
  /** Destination country, the name of "no particular city". */
  country: string
  /** Edit mode: the caller's link being changed. */
  link?: MyCommunityLink
  /** The link was sent (or saved), as the server now has it. */
  onDone: (link: MyCommunityLink) => void
  /** Whether the link is being read or sent: not the moment to submit. */
  onBusy?: (busy: boolean) => void
}

/**
 * "Add a link" (`POST /community-link/create` → moderation), or the edit of one's own link. Leaving
 * the link field asks the server what it is: Telegram's name is filled in and a personal account or
 * a missing username is told at once.
 */
export function LinkForm({ id, corridor, country, link, onDone, onBusy }: LinkFormProps) {
  const { t } = useTranslation()
  const locale = useUiLocale()
  const create = useCreateLink()
  const update = useUpdateLink()
  const saving = link ? update : create
  const facets = useLinkFacets({ from_country_id: corridor.fromId, to_country_id: corridor.toId })
  const topics = facets.data?.topics ?? []
  // The link as last left in its field: what the preview is asked about.
  const [committedUrl, setCommittedUrl] = useState(link?.url ?? '')
  const preview = useLinkPreview(committedUrl || undefined)
  // Refused links cannot be sent; with no answer for another reason every kind is on offer.
  const refused = apiErrorStatus(preview.error) === 422
  const offered = preview.data?.kinds ?? (preview.isError && !refused ? [...LINK_KINDS] : [])
  // The stored link keeps the kind it was accepted with, even if a preview that could not ask
  // Telegram does not offer it.
  const stored = !!link && committedUrl === link.url
  const kinds = stored && offered.length > 0 && !offered.includes(link.kind) ? [link.kind, ...offered] : offered
  const role = useMe().data?.role
  const moderator = role === 'moderator' || role === 'admin'

  const form = useForm({
    defaultValues: link ? toLinkValues(link) : EMPTY_LINK,
    validators: { onSubmit: linkSchema },
    onSubmit: ({ value }) => {
      const options = { onSuccess: (saved: MyCommunityLink) => onDone(saved) }
      if (link) update.mutate({ id: link.id, body: toUpdateLink(value, link) }, options)
      else create.mutate(toCreateLink(value, corridor), options)
    },
  })
  const kind = useStore(form.store, (state) => state.values.kind)

  // What the preview tells goes into the fields the submitter has not filled themselves: a name
  // taken from one link is replaced by the next link's, a typed one stays.
  const found = preview.data
  const filledName = useRef('')
  useEffect(() => {
    if (!found) return
    form.setFieldValue('kind', stored ? link.kind : kindFor(form.getFieldValue('kind'), found.kinds))
    const name = form.getFieldValue('name')
    if (name && name !== filledName.current) return
    filledName.current = found.name ?? ''
    form.setFieldValue('name', filledName.current)
  }, [found, form, stored, link])

  const busy = preview.isFetching || saving.isPending
  useEffect(() => onBusy?.(busy), [busy, onBusy])

  const errorOf = (errors: readonly unknown[]) => {
    const key = firstErrorKey(errors)
    return key ? t(key) : undefined
  }
  /** Why the server refused: in the reader's language when it says which refusal it is. */
  const refusal = (error: unknown) => {
    const code = LINK_ERROR_CODES.find((known) => known === apiErrorCode(error))
    return code ? t(REFUSALS[code]) : apiErrorBodyText(error)
  }
  const failure = () => {
    if (apiErrorStatus(saving.error) === 429) return t('chats.form.errors.quota')
    if (apiErrorConstraint(saving.error) === LINK_DUPLICATE_CONSTRAINT) return t('chats.form.errors.duplicate')
    return refusal(saving.error) ?? t('chats.form.errors.generic')
  }

  return (
    <form
      id={id}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        const url = form.getFieldValue('url').trim()
        setCommittedUrl(url)
        // Name and kind on screen may still be another address's: read this one first.
        if (url && (url !== committedUrl || preview.isFetching)) return
        void form.handleSubmit()
      }}
      className="flex flex-col gap-4 pb-2"
    >
      {/* A moderator's edit leaves a published link published. */}
      {link?.status === 'live' && role && !moderator && <Callout tone="warning" title={t('chats.form.reviewAgain')} />}

      <form.Field name="url" listeners={{ onBlur: ({ value }) => setCommittedUrl(value.trim()) }}>
        {(field) => (
          <FormTextField
            field={field}
            label={t('chats.form.url')}
            placeholder={t('chats.form.urlPlaceholder')}
            icon="link"
            autoComplete="off"
            inputMode="url"
            maxLength={URL_MAX_CHARS}
            serverError={refused ? (refusal(preview.error) ?? t('chats.form.errors.generic')) : undefined}
          />
        )}
      </form.Field>

      {preview.isFetching && <InlineStatus>{t('chats.form.reading')}</InlineStatus>}
      {found && (
        <ListItem
          variant="card"
          size="sm"
          leading={<PlatformTile platform={found.platform} kind={kind || found.kinds[0]} size="md" />}
          title={found.name ?? found.handle ?? t('chats.form.inviteLink')}
          subtitle={[PLATFORM_NAMES[found.platform], found.membersCount === null ? undefined : t('chats.form.members', { count: found.membersCount, formatted: found.membersCount.toLocaleString(locale) }), found.name ? t('chats.form.fromLink') : undefined]
            .filter(Boolean)
            .join(' · ')}
          trailing={<Icon name="check" size={16} />}
        />
      )}

      {kinds.length > 1 && (
        <form.Field name="kind">
          {(field) => (
            <Field group label={t('chats.kind')} error={errorOf(field.state.meta.errors)}>
              <ChipGroup label={t('chats.kind')} options={kinds.map((value) => ({ value, label: t(`chats.form.kind.${value}`) }))} value={field.state.value || null} onChange={(value) => field.handleChange(value)} />
            </Field>
          )}
        </form.Field>
      )}

      <form.Field name="name">{(field) => <FormTextField field={field} label={t('chats.form.name')} autoComplete="off" maxLength={LINK_NAME_MAX_CHARS} />}</form.Field>

      {facets.isError && <Callout tone="danger">{t('chats.form.topicsFailed')}</Callout>}

      <form.Field name="topic">
        {(field) => (
          <Field group label={t('chats.topic')} error={errorOf(field.state.meta.errors)}>
            <ChipGroup size="sm" label={t('chats.topic')} options={topics.map((topic) => ({ value: topic.slug, label: topic.title }))} value={field.state.value || null} onChange={(value) => field.handleChange(value)} />
          </Field>
        )}
      </form.Field>

      <form.Field name="city">
        {(field) => <FormTextField field={field} label={t('chats.city')} optional icon="pin" placeholder={t('chats.wholeCountry', { country })} hint={t('chats.form.cityHint')} maxLength={CITY_MAX_CHARS} />}
      </form.Field>

      <form.Field name="languages">
        {(field) => (
          <Field group label={t('chats.form.languages')} error={errorOf(field.state.meta.errors)}>
            <LanguagesField label={t('chats.form.languages')} value={field.state.value} onChange={(languages) => field.handleChange(languages)} countryIds={[corridor.fromId, corridor.toId]} />
          </Field>
        )}
      </form.Field>

      <form.Field name="description">
        {(field) => (
          <Field label={t('chats.form.why')} optional error={errorOf(field.state.meta.errors)}>
            <TextArea rows={2} maxLength={LINK_DESCRIPTION_MAX_CHARS} value={field.state.value} onBlur={field.handleBlur} onChange={(event) => field.handleChange(event.target.value)} />
          </Field>
        )}
      </form.Field>

      {!link && (
        <form.Field name="owner">
          {(field) => <Checkbox checked={field.state.value} onChange={(checked) => field.handleChange(checked)} label={t('chats.form.owner')} description={t('chats.form.ownerHint')} />}
        </form.Field>
      )}

      {saving.isError && <Callout tone="danger">{failure()}</Callout>}
    </form>
  )
}
