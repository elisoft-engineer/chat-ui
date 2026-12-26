import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { AppPage } from './Sidebar'
import Spinner from './Spinner'

export default function WorkspaceMenu({
  name,
  onRename,
  onNavigate,
}: {
  name: string
  onRename: (name: string) => Promise<void>
  onNavigate: (page: AppPage) => void
}) {
  const [open, setOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)

  function close(restoreFocus = false) {
    setOpen(false)
    setRenaming(false)
    setError('')
    if (restoreFocus) trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) {
        setOpen(false)
        setRenaming(false)
        setError('')
      }
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  useEffect(() => {
    if (open) popup.current?.querySelector<HTMLElement>(renaming ? 'input' : 'button')?.focus()
  }, [open, renaming])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      close(true)
    } else if (open && !renaming && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      const buttons = Array.from(popup.current?.querySelectorAll('button') ?? [])
      if (!buttons.length) return
      event.preventDefault()
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? buttons.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
      buttons[next]?.focus()
    }
  }

  async function saveName() {
    const next = draft.trim()
    if (!next || saving) return
    setSaving(true)
    setError('')
    try {
      await onRename(next)
      close(true)
    } catch {
      setError('Could not save the workspace name. Try again.')
    } finally {
      setSaving(false)
    }
  }

  function navigate(page: AppPage) {
    close()
    onNavigate(page)
  }

  return (
    <div
      className="workspace-menu"
      ref={root}
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close()
      }}
    >
      <button
        type="button"
        ref={trigger}
        className="profile-chip"
        aria-label={`Workspace menu for ${name}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          if (open) close()
          else {
            setDraft(name)
            setOpen(true)
          }
        }}
      >
        <span className="profile-avatar" aria-hidden="true">
          C
        </span>
        <span className="profile-details">
          <strong>{name}</strong>
          <small>Personal</small>
        </span>
        <span className="profile-more" aria-hidden="true">
          ⋮
        </span>
      </button>
      {open && (
        <div className="workspace-popup" ref={popup}>
          {renaming ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void saveName()
              }}
            >
              <label htmlFor="workspace-name">Workspace name</label>
              <input
                id="workspace-name"
                value={draft}
                maxLength={40}
                onChange={(event) => setDraft(event.target.value)}
              />
              {error && <small role="alert">{error}</small>}
              <div className="workspace-form-actions">
                <button type="button" onClick={() => setRenaming(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={!draft.trim() || saving} aria-busy={saving}>
                  {saving && <Spinner />} Save
                </button>
              </div>
            </form>
          ) : (
            <div role="menu" aria-label="Workspace">
              <button type="button" role="menuitem" onClick={() => setRenaming(true)}>
                Rename workspace
              </button>
              <button type="button" role="menuitem" onClick={() => navigate('models')}>
                Manage models
              </button>
              <button type="button" role="menuitem" onClick={() => navigate('settings')}>
                Workspace settings
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
