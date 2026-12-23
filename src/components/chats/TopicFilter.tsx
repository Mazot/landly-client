import { useTranslation } from 'react-i18next'
import { ChipGroup, Field, OptionList, Select } from '@/components/ui'
import type { LinkFacets } from '@/types/api'

export interface TopicFilterProps {
  facets: LinkFacets | undefined
  /** Destination country, the name of "no particular city". */
  country: string
  topic: string | null
  city: string | null
  onTopic: (topic: string | null) => void
  onCity: (city: string | null) => void
  /** A list with counters (desktop sidebar) or a line of chips. */
  layout: 'sidebar' | 'row'
}

/** Topic and city of the catalogue, both offered by the server's counters. */
export function TopicFilter({ facets, country, topic, city, onTopic, onCity, layout }: TopicFilterProps) {
  const { t } = useTranslation()
  const topics = [{ value: '', label: t('chats.allTopics'), count: facets?.total }, ...(facets?.topics ?? []).map((item) => ({ value: item.slug, label: item.title, count: item.count }))]
  const whole = t('chats.wholeCountry', { country })
  // A city from a shared link stays selectable even when nothing is listed there.
  const cities = (facets?.cities ?? []).map((item) => item.city)
  const offered = city && !cities.includes(city) ? [city, ...cities] : cities
  const cityPicker = (
    <Select aria-label={t('chats.city')} size="sm" icon="pin" options={[{ value: '', label: whole }, ...offered.map((name) => ({ value: name, label: name }))]} value={city ?? ''} onChange={(event) => onCity(event.target.value || null)} />
  )

  if (layout === 'row')
    return (
      <div className="flex flex-col gap-2.5">
        {cityPicker}
        <ChipGroup scroll size="sm" label={t('chats.topic')} options={topics.map(({ value, label }) => ({ value, label }))} value={topic ?? ''} onChange={(value) => onTopic(value || null)} />
      </div>
    )

  return (
    <div className="flex flex-col gap-5">
      <Field group label={t('chats.topic')}>
        <OptionList label={t('chats.topic')} options={topics} value={topic ?? ''} onChange={(value) => onTopic(value || null)} />
      </Field>
      <Field group label={t('chats.city')}>
        {cityPicker}
      </Field>
    </div>
  )
}
