import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { ProviderKind } from '../types'
import ProviderMark from './ProviderMark'

const providers: { kind: ProviderKind; label: string }[] = [
  { kind: 'openai', label: 'OpenAI' },
  { kind: 'openrouter', label: 'OpenRouter' },
  { kind: 'anthropic', label: 'Anthropic' },
  { kind: 'gemini', label: 'Google AI Studio · Gemini' },
  { kind: 'groq', label: 'Groq' },
  { kind: 'mistral', label: 'Mistral' },
  { kind: 'deepseek', label: 'DeepSeek' },
  { kind: 'openai-compatible', label: 'Custom OpenAI-compatible' },
]

export default function ProviderSelect({
  value,
  onChange,
}: {
  value: ProviderKind
  onChange: (kind: ProviderKind) => void
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const selectedIndex = providers.findIndex((provider) => provider.kind === value)

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  useEffect(() => {
    if (!open || !list.current) return
    const option = list.current.children[active] as HTMLElement | undefined
    if (option) {
      if (option.offsetTop < list.current.scrollTop) list.current.scrollTop = option.offsetTop
      else if (
        option.offsetTop + option.offsetHeight >
        list.current.scrollTop + list.current.clientHeight
      ) {
        list.current.scrollTop = option.offsetTop + option.offsetHeight - list.current.clientHeight
      }
    }
  }, [active, open])

  function choose(index: number) {
    onChange(providers[index].kind)
    setOpen(false)
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setActive(selectedIndex)
        setOpen(true)
      } else
        setActive(
          (index) =>
            (index + (event.key === 'ArrowDown' ? 1 : -1) + providers.length) % providers.length,
        )
    } else if (event.key === 'Home' || event.key === 'End') {
      if (!open) return
      event.preventDefault()
      setActive(event.key === 'Home' ? 0 : providers.length - 1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (open) choose(active)
      else {
        setActive(selectedIndex)
        setOpen(true)
      }
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const index = providers.findIndex((provider) =>
        provider.label.toLowerCase().startsWith(event.key.toLowerCase()),
      )
      if (index >= 0) {
        event.preventDefault()
        setActive(index)
        setOpen(true)
      }
    }
  }

  return (
    <div className="form-field provider-select" ref={root}>
      <span id="provider-select-label">Provider</span>
      <button
        type="button"
        className="provider-select-trigger"
        role="combobox"
        aria-labelledby="provider-select-label"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? 'provider-choices' : undefined}
        aria-activedescendant={open ? `provider-choice-${providers[active].kind}` : undefined}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        onClick={() => {
          setActive(selectedIndex)
          setOpen(!open)
        }}
      >
        <ProviderMark kind={value} />
        <span>{providers[selectedIndex].label}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div
          className="provider-choices"
          role="listbox"
          id="provider-choices"
          aria-labelledby="provider-select-label"
          ref={list}
        >
          {providers.map((provider, index) => (
            <div
              key={provider.kind}
              id={`provider-choice-${provider.kind}`}
              role="option"
              aria-selected={value === provider.kind}
              className={`provider-choice ${active === index ? 'is-active' : ''}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => setActive(index)}
              onClick={() => choose(index)}
            >
              <ProviderMark kind={provider.kind} />
              <span>{provider.label}</span>
              {value === provider.kind && (
                <span className="choice-check" aria-hidden="true">
                  ✓
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
