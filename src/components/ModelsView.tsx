import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  discoverModels,
  hasPublicModelCatalog,
  providerDefaults,
  testConnection,
  usesOpenAiCompatibleApi,
} from '../providers'
import type { ModelOption, ProviderKind, ProviderProfile } from '../types'
import ModelPicker from './ModelPicker'
import Spinner from './Spinner'
import ModelCard from './ModelCard'
import ProviderSelect from './ProviderSelect'

interface ModelsViewProps {
  providers: ProviderProfile[]
  activeProviderId?: string
  preferredProviderId?: string
  onUse: (providerId: string) => Promise<void>
  onSave: (provider: ProviderProfile) => Promise<void>
  onDelete: (providerId: string) => Promise<void>
}

type ProviderTab = 'connection' | 'advanced' | 'options'
type CheckState = 'idle' | 'testing' | 'success' | 'error'

function blankProvider(kind: ProviderKind = 'openai'): ProviderProfile {
  const defaults = providerDefaults[kind]
  return {
    id: crypto.randomUUID(),
    name: defaults.name,
    kind,
    baseUrl: defaults.baseUrl,
    model: '',
    apiKey: '',
    headersJson: '{}',
    optionsJson: '{}',
    updatedAt: Date.now(),
  }
}

function fingerprint(provider: ProviderProfile): string {
  return JSON.stringify([
    provider.kind,
    provider.baseUrl,
    provider.model,
    provider.apiKey,
    provider.headersJson,
    provider.optionsJson,
  ])
}

function modelsPerPage(): number {
  if (window.innerHeight < 480) return 1
  if (window.innerHeight < 720) return 2
  if (window.innerHeight < 900) return 3
  return 4
}

export default function ModelsView({
  providers,
  activeProviderId,
  preferredProviderId,
  onUse,
  onSave,
  onDelete,
}: ModelsViewProps) {
  const [draft, setDraft] = useState<ProviderProfile | null>(null)
  const [tab, setTab] = useState<ProviderTab>('connection')
  const [options, setOptions] = useState<ModelOption[]>([])
  const [findingModels, setFindingModels] = useState(false)
  const [findMessage, setFindMessage] = useState('')
  const [findError, setFindError] = useState(false)
  const [checkState, setCheckState] = useState<CheckState>('idle')
  const [checkMessage, setCheckMessage] = useState('')
  const [testedFingerprint, setTestedFingerprint] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [usingId, setUsingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [manualMode, setManualMode] = useState(false)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(modelsPerPage)
  const listAbort = useRef<AbortController | null>(null)
  const testAbort = useRef<AbortController | null>(null)
  const manualModeRef = useRef(false)
  const testPassed = Boolean(draft && testedFingerprint === fingerprint(draft))
  const keyRequired = Boolean(draft && draft.kind !== 'openai-compatible')
  const pageCount = Math.max(1, Math.ceil(providers.length / pageSize))
  const visiblePage = Math.min(page, pageCount - 1)

  useEffect(() => {
    function resizePage() {
      setPageSize(modelsPerPage())
    }
    window.addEventListener('resize', resizePage)
    return () => window.removeEventListener('resize', resizePage)
  }, [])

  function closeEditor() {
    listAbort.current?.abort()
    testAbort.current?.abort()
    listAbort.current = null
    testAbort.current = null
    setDraft(null)
  }

  function editProvider(provider: ProviderProfile = blankProvider()) {
    listAbort.current?.abort()
    testAbort.current?.abort()
    setDraft(provider)
    setTab('connection')
    setOptions([])
    setFindingModels(false)
    setFindMessage('')
    setFindError(false)
    setCheckState('idle')
    setCheckMessage('')
    setTestedFingerprint('')
    setSaveError('')
    manualModeRef.current = false
    setManualMode(false)
  }

  function updateDraft(patch: Partial<ProviderProfile>) {
    if (!draft) return
    testAbort.current?.abort()
    testAbort.current = null
    setDraft({ ...draft, ...patch })
    setTestedFingerprint('')
    setCheckState('idle')
    setCheckMessage('')
    setSaveError('')
    if ('kind' in patch) {
      manualModeRef.current = false
      setManualMode(false)
    }
    if ('kind' in patch || 'baseUrl' in patch || 'apiKey' in patch || 'headersJson' in patch) {
      listAbort.current?.abort()
      listAbort.current = null
      setFindingModels(false)
      setOptions([])
      setFindMessage('')
      setFindError(false)
    }
  }

  async function findModels() {
    if (!draft) return
    const controller = new AbortController()
    listAbort.current?.abort()
    listAbort.current = controller
    setFindingModels(true)
    setTestedFingerprint('')
    setCheckState('idle')
    setCheckMessage('')
    setFindMessage('')
    setFindError(false)
    try {
      const found = await discoverModels(draft, controller.signal)
      if (controller.signal.aborted) return
      setOptions([...found].sort((a, b) => a.label.localeCompare(b.label)))
      setDraft((current) => {
        if (!current) return current
        const selected =
          found.find((option) => option.id === current.model) ??
          (!manualModeRef.current && found.length === 1 ? found[0] : undefined)
        if (!selected && manualModeRef.current) return current
        return { ...current, model: selected?.id ?? '', modelLabel: selected?.label ?? '' }
      })
      setTestedFingerprint('')
      setCheckState('idle')
      setCheckMessage('')
      setFindMessage(found.length ? '' : 'No models were returned.')
    } catch (cause) {
      if (controller.signal.aborted) return
      setOptions([])
      setFindError(true)
      setFindMessage(
        cause instanceof Error
          ? cause.message
          : 'Could not load models. You can enter a model name manually.',
      )
    } finally {
      if (listAbort.current === controller) {
        listAbort.current = null
        setFindingModels(false)
      }
    }
  }

  async function runConnectionTest() {
    if (!draft || checkState === 'testing') return
    if (!draft.model.trim()) {
      setCheckState('error')
      setCheckMessage('Select a model from the list first.')
      return
    }
    const controller = new AbortController()
    testAbort.current?.abort()
    testAbort.current = controller
    const currentFingerprint = fingerprint(draft)
    setCheckState('testing')
    setCheckMessage('')
    setTestedFingerprint('')
    try {
      await testConnection(draft, controller.signal)
      if (controller.signal.aborted) return
      setTestedFingerprint(currentFingerprint)
      setCheckState('success')
      setCheckMessage('The model answered. You can save this connection now.')
    } catch (cause) {
      if (controller.signal.aborted) return
      setCheckState('error')
      setCheckMessage(cause instanceof Error ? cause.message : 'Connection test failed.')
    } finally {
      if (testAbort.current === controller) testAbort.current = null
    }
  }

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || saving) return
    if (!testPassed) {
      setCheckState('error')
      setCheckMessage('Test this connection before saving it.')
      return
    }
    try {
      const headers = JSON.parse(draft.headersJson || '{}') as unknown
      const requestOptions = JSON.parse(draft.optionsJson || '{}') as unknown
      if (!headers || Array.isArray(headers) || typeof headers !== 'object')
        throw new Error('Custom headers must be a JSON object.')
      if (!requestOptions || Array.isArray(requestOptions) || typeof requestOptions !== 'object')
        throw new Error('Request options must be a JSON object.')
      const saved: ProviderProfile = {
        ...draft,
        name: draft.name.trim(),
        baseUrl: draft.baseUrl.trim(),
        model: draft.model.trim(),
        modelLabel: draft.modelLabel?.trim() || draft.model.trim(),
        updatedAt: Date.now(),
      }
      if (!saved.name || !saved.baseUrl || !saved.model)
        throw new Error('Name, base URL, and model are required.')
      setSaving(true)
      await onSave(saved)
      closeEditor()
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not save this connection.')
    } finally {
      setSaving(false)
    }
  }

  async function removeDraft() {
    if (!draft || !providers.some((provider) => provider.id === draft.id)) return
    if (
      !window.confirm(
        `Remove the “${draft.name}” connection? Existing chat history will stay here.`,
      )
    )
      return
    setDeleting(true)
    try {
      await onDelete(draft.id)
      closeEditor()
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not remove this connection.')
    } finally {
      setDeleting(false)
    }
  }

  async function useModel(id: string) {
    if (usingId) return
    setUsingId(id)
    setActionError('')
    try {
      await onUse(id)
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not select this model.')
    } finally {
      setUsingId(null)
    }
  }

  useEffect(() => {
    if (!draft) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') closeEditor()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [draft])

  useEffect(() => {
    if (!draft) return
    const readyToDiscover = hasPublicModelCatalog(draft)
      ? true
      : draft.kind === 'openai-compatible'
        ? Boolean(draft.baseUrl.trim())
        : Boolean(draft.apiKey.trim())
    if (!readyToDiscover) return
    const timer = window.setTimeout(() => void findModels(), 650)
    return () => {
      window.clearTimeout(timer)
      listAbort.current?.abort()
    }
  }, [draft?.kind, draft?.baseUrl, draft?.apiKey, draft?.headersJson])

  return (
    <section className="settings-page endpoint-page">
      <div className="page-heading">
        <h1>Models</h1>
        <button className="primary-button" onClick={() => editProvider()}>
          <span>＋</span> Connect model
        </button>
      </div>
      {actionError && (
        <p className="model-empty is-error" role="alert">
          {actionError}
        </p>
      )}

      {providers.length === 0 ? (
        <div className="empty-panel panel">
          <div className="empty-icon">◈</div>
          <h2>Connect a model</h2>
          <p>Add a model endpoint to start a conversation.</p>
          <button className="primary-button" onClick={() => editProvider()}>
            Connect model <span>→</span>
          </button>
        </div>
      ) : (
        <div className="provider-list">
          {providers.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize).map((provider) => (
            <ModelCard
              key={provider.id}
              provider={provider}
              selected={activeProviderId === provider.id}
              isDefault={preferredProviderId === provider.id}
              using={usingId === provider.id}
              actionsDisabled={Boolean(usingId)}
              onUse={() => void useModel(provider.id)}
              onEdit={() => editProvider(provider)}
            />
          ))}
          {pageCount > 1 && (
            <nav className="provider-pagination" aria-label="Model pages">
              <button
                type="button"
                className="secondary-button"
                disabled={visiblePage === 0}
                onClick={() => setPage(visiblePage - 1)}
              >
                Previous
              </button>
              <span>
                {visiblePage + 1} / {pageCount}
              </span>
              <button
                type="button"
                className="secondary-button"
                disabled={visiblePage === pageCount - 1}
                onClick={() => setPage(visiblePage + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </div>
      )}

      <DialogPresence>
        {draft && (
          <motion.div
            className="dialog-backdrop"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeEditor()
            }}
          >
            <motion.form
              className="provider-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="provider-dialog-title"
              onSubmit={(event) => void saveDraft(event)}
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.985 }}
              transition={{ duration: 0.18 }}
            >
              <div className="dialog-heading">
                <h2 id="provider-dialog-title">
                  {providers.some((item) => item.id === draft.id) ? 'Edit model' : 'Connect model'}
                </h2>
                <button
                  type="button"
                  className="icon-button dialog-close"
                  aria-label="Close dialog"
                  onClick={closeEditor}
                >
                  ×
                </button>
              </div>
              <div className="dialog-tabs" role="tablist" aria-label="Connection settings">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'connection'}
                  className={tab === 'connection' ? 'active' : ''}
                  onClick={() => setTab('connection')}
                >
                  Connection
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'advanced'}
                  className={tab === 'advanced' ? 'active' : ''}
                  onClick={() => setTab('advanced')}
                >
                  Advanced
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'options'}
                  className={tab === 'options' ? 'active' : ''}
                  onClick={() => setTab('options')}
                >
                  Options
                </button>
              </div>
              <div className="dialog-content">
                <section className="dialog-tab-panel" role="tabpanel" hidden={tab !== 'connection'}>
                  <div className="form-grid">
                    <ProviderSelect
                      value={draft.kind}
                      onChange={(kind) => {
                        const currentPresetName = providerDefaults[draft.kind].name
                        const name =
                          draft.name === currentPresetName || draft.name === 'OpenAI API'
                            ? providerDefaults[kind].name
                            : draft.name
                        updateDraft({
                          kind,
                          name,
                          baseUrl: providerDefaults[kind].baseUrl,
                          model: '',
                          modelLabel: '',
                          apiKey: '',
                          headersJson: '{}',
                          optionsJson: '{}',
                        })
                      }}
                    />
                    <label className="form-field">
                      <span>API key</span>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={draft.apiKey}
                        onChange={(event) => updateDraft({ apiKey: event.target.value })}
                        placeholder={keyRequired ? 'Enter API key' : 'Optional'}
                        required={keyRequired}
                      />
                    </label>
                    {draft.kind === 'openai-compatible' && (
                      <label className="form-field span-two">
                        <span>Base URL</span>
                        <input
                          value={draft.baseUrl}
                          onChange={(event) => updateDraft({ baseUrl: event.target.value })}
                          placeholder="https://api.example.com/v1"
                          required
                        />
                      </label>
                    )}
                    <div className="span-two">
                      <ModelPicker
                        key={`${draft.kind}:${draft.baseUrl}`}
                        options={options}
                        selected={draft.model}
                        manual={manualMode}
                        loading={findingModels}
                        error={findError || (!findingModels && findMessage) ? findMessage : ''}
                        emptyMessage={
                          !draft.baseUrl.trim()
                            ? 'Enter a base URL.'
                            : keyRequired && !draft.apiKey.trim() && !hasPublicModelCatalog(draft)
                              ? 'Enter an API key to load models.'
                              : ''
                        }
                        canRefresh={
                          Boolean(draft.baseUrl.trim()) &&
                          (!keyRequired ||
                            Boolean(draft.apiKey.trim()) ||
                            hasPublicModelCatalog(draft))
                        }
                        onRefresh={() => void findModels()}
                        onSelect={(option) =>
                          updateDraft({ model: option.id, modelLabel: option.label })
                        }
                        onManualMode={(manual) => {
                          manualModeRef.current = manual
                          setManualMode(manual)
                          if (!manual && !options.some((option) => option.id === draft.model))
                            updateDraft({ model: '', modelLabel: '' })
                        }}
                        onManualChange={(value) => updateDraft({ model: value, modelLabel: value })}
                      />
                    </div>
                  </div>
                </section>
                <section
                  className="dialog-tab-panel advanced-panel"
                  role="tabpanel"
                  hidden={tab !== 'advanced'}
                >
                  <label className="form-field">
                    <span>Name</span>
                    <input
                      value={draft.name}
                      onChange={(event) => updateDraft({ name: event.target.value })}
                      placeholder="Connection name"
                    />
                  </label>
                  {draft.kind !== 'openai-compatible' && (
                    <label className="form-field">
                      <span>Base URL</span>
                      <input
                        value={draft.baseUrl}
                        onChange={(event) => updateDraft({ baseUrl: event.target.value })}
                      />
                    </label>
                  )}
                  {usesOpenAiCompatibleApi(draft.kind) && (
                    <label className="form-field">
                      <span>
                        Custom headers <em>JSON</em>
                      </span>
                      <textarea
                        rows={3}
                        value={draft.headersJson}
                        onChange={(event) => updateDraft({ headersJson: event.target.value })}
                        spellCheck={false}
                      />
                    </label>
                  )}
                </section>
                <section
                  className="dialog-tab-panel advanced-panel"
                  role="tabpanel"
                  hidden={tab !== 'options'}
                >
                  <label className="form-field">
                    <span>
                      Request options <em>JSON</em>
                    </span>
                    <textarea
                      rows={5}
                      value={draft.optionsJson}
                      onChange={(event) => updateDraft({ optionsJson: event.target.value })}
                      spellCheck={false}
                    />
                  </label>
                </section>
              </div>
              <div className="dialog-footer">
                {(checkState === 'success' || checkState === 'error' || saveError) && (
                  <div
                    className={`test-feedback ${checkState}`}
                    role={checkState === 'error' || saveError ? 'alert' : 'status'}
                  >
                    {saveError || (checkState === 'success' ? '✓ Connection ready' : checkMessage)}
                  </div>
                )}
                <div className="dialog-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    aria-busy={checkState === 'testing'}
                    onClick={() => void runConnectionTest()}
                    disabled={
                      checkState === 'testing' ||
                      findingModels ||
                      !(manualMode
                        ? Boolean(draft.model.trim())
                        : options.some((option) => option.id === draft.model)) ||
                      !draft.baseUrl.trim() ||
                      (keyRequired && !draft.apiKey.trim())
                    }
                  >
                    {checkState === 'testing' && <Spinner />}Test connection
                  </button>
                  {providers.some((item) => item.id === draft.id) && (
                    <button
                      type="button"
                      className="icon-button dialog-delete"
                      aria-busy={deleting}
                      disabled={deleting}
                      aria-label={`Remove ${draft.name}`}
                      title="Remove model"
                      onClick={() => void removeDraft()}
                    >
                      {deleting ? <Spinner /> : '×'}
                    </button>
                  )}
                  <button
                    type="submit"
                    className="primary-button"
                    aria-busy={saving}
                    disabled={!testPassed || saving}
                  >
                    {saving && <Spinner />}Save model
                  </button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </DialogPresence>
    </section>
  )
}

function DialogPresence({ children }: { children: ReactNode }) {
  return createPortal(
    <AnimatePresence>{children}</AnimatePresence>,
    document.querySelector('.app-shell') ?? document.body,
  )
}
