import clsx from 'clsx'
import { FOCUS_RING } from '../lib/classes'
import { onRadioGroupKeyDown, radioTabIndex } from '../lib/internal'

export interface OptionListItem {
  value: string
  label: string
  /** Muted number on the right. */
  count?: number
}

export interface OptionListProps {
  options: OptionListItem[]
  /** Accessible name of the group. */
  label: string
  value: string
  onChange: (value: string) => void
}

/** Vertical one-of-many list with counters: the topics of a sidebar. */
export function OptionList({ options, label, value, onChange }: OptionListProps) {
  const checkedIndex = options.findIndex((o) => o.value === value)
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={(e) => onRadioGroupKeyDown(e, (i) => onChange(options[i].value))} className="flex flex-col gap-0.5">
      {options.map((o, i) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={radioTabIndex(i, checkedIndex)}
            onClick={() => onChange(o.value)}
            className={clsx(
              'flex min-h-11 w-full touch-manipulation items-center justify-between gap-3 rounded-r2 border px-3 text-left text-label lg:min-h-8.5',
              FOCUS_RING,
              on ? 'border-border-1 bg-surface font-bold text-ink-1' : 'border-transparent font-medium text-ink-2 hover:bg-surface-2',
            )}
          >
            <span className="min-w-0 truncate">{o.label}</span>
            {/* A space of its own, so the name reads "Jobs 7", not "Jobs7". */}{' '}
            {o.count !== undefined && <span className="shrink-0 text-xs font-medium text-ink-3">{o.count}</span>}
          </button>
        )
      })}
    </div>
  )
}
