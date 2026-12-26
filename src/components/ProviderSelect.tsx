import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'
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
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({})
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const selectedIndex = Math.max(
    0,
    providers.findIndex((provider) => provider.kind === value),
  )

  useLayoutEffect(() => {
    if (!open) return

    function positionMenu() {
      if (!trigger.current) return
      const rect = trigger.current.getBoundingClientRect()
      const gap = 6
      const margin = 12
      const preferredHeight = Math.min(290, window.innerHeight * 0.38)
      const below = Math.max(0, window.innerHeight - rect.bottom - gap - margin)
      const above = Math.max(0, rect.top - gap - margin)
      const openAbove = below < preferredHeight && above > below
      const width = Math.min(rect.width, Math.max(0, window.innerWidth - margin * 2))

      setMenuStyle({
        left: Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin)),
        width,
        maxHeight: Math.min(preferredHeight, openAbove ? above : below),
        ...(openAbove
          ? { bottom: window.innerHeight - rect.top + gap }
          : { top: rect.bottom + gap }),
      })
    }

    positionMenu()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(positionMenu)
    if (trigger.current) observer?.observe(trigger.current)
    function onScroll(event: Event) {
      if (event.target !== list.current) positionMenu()
    }
    window.addEventListener('resize', positionMenu)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', positionMenu)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      const target = event.target as Node
      if (!root.current?.contains(target) && !list.current?.contains(target)) setOpen(false)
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
        ref={trigger}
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
      {open &&
        createPortal(
          <div
            className="provider-choices"
            style={menuStyle}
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
          </div>,
          root.current?.closest('.app-shell') ?? document.body,
        )}
    </div>
  )
}
