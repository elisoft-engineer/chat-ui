import { useState } from 'react'
import type { AppSettings, ColorTheme, MotionPreference, VisualQuality } from '../types'
import Spinner from './Spinner'

interface SettingsViewProps {
  settings: AppSettings
  conversationCount: number
  providerCount: number
  onUpdate: (settings: AppSettings) => void
  onClearHistory: () => Promise<void>
}

export default function SettingsView({
  settings,
  conversationCount,
  providerCount,
  onUpdate,
  onClearHistory,
}: SettingsViewProps) {
  const [clearing, setClearing] = useState(false)
  const [error, setError] = useState('')
  async function clearHistory() {
    if (clearing) return
    setClearing(true)
    setError('')
    try {
      await onClearHistory()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not clear conversation history.')
    } finally {
      setClearing(false)
    }
  }
  return (
    <section className="settings-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">PREFERENCES</div>
          <h1>Settings</h1>
        </div>
      </div>
      <div className="settings-layout">
        <div className="settings-content panel">
          <div className="settings-group-head">
            <div>
              <h2>Appearance & motion</h2>
            </div>
            <span className="settings-icon">◌</span>
          </div>
          <label className="setting-row">
            <div>
              <strong>Color theme</strong>
              <small>Choose a palette or follow your system setting.</small>
            </div>
            <select
              value={settings.theme}
              onChange={(event) =>
                onUpdate({ ...settings, theme: event.target.value as ColorTheme })
              }
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label className="setting-row">
            <div>
              <strong>Quality preset</strong>
              <small>Lower presets reduce particles, pixel ratio, and effect layers.</small>
            </div>
            <select
              value={settings.visualQuality}
              onChange={(event) =>
                onUpdate({ ...settings, visualQuality: event.target.value as VisualQuality })
              }
            >
              <option value="auto">Automatic</option>
              <option value="low">Low</option>
              <option value="balanced">Balanced</option>
              <option value="high">High</option>
            </select>
          </label>
          <label className="setting-row">
            <div>
              <strong>Motion</strong>
              <small>Choose how much movement the interface can use.</small>
            </div>
            <select
              value={settings.motion}
              onChange={(event) =>
                onUpdate({ ...settings, motion: event.target.value as MotionPreference })
              }
            >
              <option value="system">Follow system</option>
              <option value="reduced">Reduced</option>
              <option value="full">Full</option>
            </select>
          </label>
          <label className="setting-row">
            <div>
              <strong>Ambient effects</strong>
              <small>Allow decorative background glow and canvas effects.</small>
            </div>
            <button
              className={`toggle ${settings.ambientEffects ? 'on' : ''}`}
              role="switch"
              aria-checked={settings.ambientEffects}
              onClick={() => onUpdate({ ...settings, ambientEffects: !settings.ambientEffects })}
            >
              <span />
            </button>
          </label>
        </div>
        <div className="settings-content panel">
          <div className="settings-group-head">
            <div>
              <h2>Local data</h2>
            </div>
            <span className="settings-icon">⌂</span>
          </div>
          <div className="data-summary">
            <div>
              <span>Saved conversations</span>
              <strong>{conversationCount}</strong>
            </div>
            <div>
              <span>Models</span>
              <strong>{providerCount}</strong>
            </div>
          </div>
          <button
            className="danger-button"
            disabled={!conversationCount || clearing}
            aria-busy={clearing}
            onClick={() => void clearHistory()}
          >
            {clearing && <Spinner />}Clear conversation history
          </button>
          {error && (
            <p className="model-empty is-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
