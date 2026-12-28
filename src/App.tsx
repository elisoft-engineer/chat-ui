import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useReducedMotion } from 'framer-motion'
import {
  clearConversations,
  listConversations,
  listProviders,
  loadSettings,
  removeConversation,
  removeProvider,
  saveConversation,
  saveProvider,
  saveSettings,
  setConversationTitle,
} from './storage'
import { streamReply } from './providers'
import { generateTitle } from './generateTitle'
import { conversationTitle } from './format'
import ChatView from './components/ChatView'
import ModelsView from './components/ModelsView'
import SettingsView from './components/SettingsView'
import Sidebar, { type AppPage } from './components/Sidebar'
import {
  defaultSettings,
  type AppSettings,
  type ChatMessage,
  type Conversation,
  type ProviderProfile,
} from './types'

const makeId = () => crypto.randomUUID()

export default function App() {
  const [providers, setProviders] = useState<ProviderProfile[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [settings, setSettings] = useState<AppSettings>(defaultSettings)
  const [page, setPage] = useState<AppPage>('chat')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const titleRequests = useRef(new Set<string>())

  useEffect(() => {
    let mounted = true
    Promise.all([listProviders(), listConversations(), loadSettings()])
      .then(async ([savedProviders, savedConversations, savedSettings]) => {
        const recoveredConversations = savedConversations.map((conversation) => ({
          ...conversation,
          ...(conversation.title === 'New chat' && conversation.pendingTitle
            ? { title: conversation.pendingTitle, pendingTitle: undefined }
            : {}),
          messages: conversation.messages.map((message) =>
            message.status === 'streaming' ? { ...message, status: 'stopped' as const } : message,
          ),
        }))
        await Promise.all(
          recoveredConversations
            .filter(
              (conversation, index) =>
                conversation.title !== savedConversations[index].title ||
                conversation.messages.some(
                  (message, messageIndex) =>
                    message !== savedConversations[index].messages[messageIndex],
                ),
            )
            .map(saveConversation),
        )
        if (!mounted) return
        setProviders(savedProviders)
        setConversations(recoveredConversations)
        setSettings(savedSettings)
        if (recoveredConversations.length) setActiveId(recoveredConversations[0].id)
      })
      .catch((cause: unknown) => {
        if (mounted) setError(cause instanceof Error ? cause.message : 'Could not load local data.')
      })
      .finally(() => mounted && setLoading(false))
    return () => {
      mounted = false
      abortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey)) return
      if (event.key.toLowerCase() === 'k') {
        event.preventDefault()
        void createConversation()
      } else if (event.key === ',') {
        event.preventDefault()
        navigate('settings')
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [providers, settings])

  useEffect(() => {
    if (!sidebarOpen) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [sidebarOpen])

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) ?? null,
    [activeId, conversations],
  )
  const activeProvider = useMemo(
    () =>
      providers.find((provider) => provider.id === activeConversation?.providerId) ??
      providers.find((provider) => provider.id === settings.preferredProviderId) ??
      providers[0] ??
      null,
    [activeConversation?.providerId, providers, settings.preferredProviderId],
  )
  const prefersReducedMotion = useReducedMotion()
  const reduceMotion =
    settings.motion === 'reduced' || (settings.motion === 'system' && Boolean(prefersReducedMotion))

  function navigate(nextPage: AppPage) {
    setPage(nextPage)
    setSidebarOpen(false)
  }

  function patchConversation(id: string, patch: Partial<Conversation>) {
    setConversations((current) =>
      current
        .map((item) =>
          item.id === id
            ? {
                ...item,
                ...patch,
                title:
                  patch.title === 'New chat' && item.title !== 'New chat'
                    ? item.title
                    : (patch.title ?? item.title),
              }
            : item,
        )
        .sort((a, b) => b.updatedAt - a.updatedAt),
    )
  }

  async function createConversation() {
    if (!providers.length) {
      navigate('models')
      return
    }
    const provider =
      providers.find((item) => item.id === settings.preferredProviderId) ?? providers[0]
    const now = Date.now()
    const conversation: Conversation = {
      id: makeId(),
      title: 'New chat',
      providerId: provider.id,
      model: provider.model,
      messages: [],
      createdAt: now,
      updatedAt: now,
    }
    setConversations((current) => [conversation, ...current])
    setActiveId(conversation.id)
    setPage('chat')
    setDraft('')
    setError('')
    setSidebarOpen(false)
    await saveConversation(conversation)
  }

  function goHome() {
    setPage('chat')
    setSidebarOpen(false)
  }

  function selectConversation(conversation: Conversation) {
    setActiveId(conversation.id)
    setPage('chat')
    setDraft('')
    setError('')
    setSidebarOpen(false)
  }

  async function deleteConversation(conversation: Conversation) {
    if (!window.confirm(`Delete “${conversation.title}” from this browser?`)) return
    await removeConversation(conversation.id)
    const remaining = conversations.filter((item) => item.id !== conversation.id)
    setConversations(remaining)
    if (activeId === conversation.id) setActiveId(remaining[0]?.id ?? null)
  }

  async function chooseProvider(providerId: string) {
    if (!activeConversation) return
    const provider = providers.find((item) => item.id === providerId)
    if (!provider) return
    const updated = {
      ...activeConversation,
      providerId,
      model: provider.model,
      updatedAt: Date.now(),
    }
    patchConversation(updated.id, updated)
    await saveConversation(updated)
  }

  async function useProvider(providerId: string) {
    const provider = providers.find((item) => item.id === providerId)
    if (!provider) return
    await persistSettings({ ...settings, preferredProviderId: provider.id })
    if (activeConversation) await chooseProvider(provider.id)
  }

  function queueTitle(conversation: Conversation, provider: ProviderProfile) {
    if (conversation.title !== 'New chat' || titleRequests.current.has(conversation.id)) return
    const user = conversation.messages.find((message) => message.role === 'user')
    const reply = conversation.messages.find(
      (message) => message.role === 'assistant' && !message.status && message.content.trim(),
    )
    if (!user || !reply) return
    titleRequests.current.add(conversation.id)
    void (async () => {
      try {
        const title = await generateTitle(provider, user.content, reply.content)
        if (!title || title === 'New chat') return
        if (await setConversationTitle(conversation.id, title)) {
          setConversations((current) =>
            current.map((item) =>
              item.id === conversation.id && item.title === 'New chat'
                ? { ...item, title, pendingTitle: undefined }
                : item,
            ),
          )
        }
      } catch {
        // The conversation remains usable if local storage is unavailable.
      }
    })()
  }

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || !activeProvider || busy) return
    setError('')
    const now = Date.now()
    const conversation = activeConversation ?? {
      id: makeId(),
      title: 'New chat',
      providerId: activeProvider.id,
      model: activeProvider.model,
      messages: [],
      createdAt: now,
      updatedAt: now,
    }
    if (!activeConversation) {
      setActiveId(conversation.id)
      setConversations((current) => [conversation, ...current])
    }
    const userMessage: ChatMessage = { id: makeId(), role: 'user', content: text, createdAt: now }
    const assistantMessage: ChatMessage = {
      id: makeId(),
      role: 'assistant',
      content: '',
      createdAt: now,
      modelName: activeProvider.modelLabel?.trim() || activeProvider.model.trim() || 'Assistant',
      status: 'streaming',
    }
    const nextConversation: Conversation = {
      ...conversation,
      providerId: activeProvider.id,
      model: activeProvider.model,
      messages: [...conversation.messages, userMessage, assistantMessage],
      updatedAt: now,
    }
    patchConversation(nextConversation.id, nextConversation)
    setDraft('')
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    let accumulated = ''

    try {
      await saveConversation(nextConversation)
      await streamReply(
        activeProvider,
        [...conversation.messages, userMessage],
        controller.signal,
        (delta) => {
          accumulated += delta
          setConversations((current) =>
            current.map((item) => {
              if (item.id !== nextConversation.id) return item
              return {
                ...item,
                messages: item.messages.map((message) =>
                  message.id === assistantMessage.id
                    ? { ...message, content: message.content + delta }
                    : message,
                ),
              }
            }),
          )
        },
      )
      const completedAssistant: ChatMessage = {
        ...assistantMessage,
        content: accumulated,
        status: undefined,
      }
      const hadSuccessfulReply = conversation.messages.some(
        (message) => message.role === 'assistant' && !message.status && message.content.trim(),
      )
      const fallbackTitle = conversationTitle(
        nextConversation.messages.find((message) => message.role === 'user')?.content ?? text,
        accumulated,
      )
      const finished = {
        ...nextConversation,
        pendingTitle:
          !hadSuccessfulReply && nextConversation.title === 'New chat' && accumulated.trim()
            ? fallbackTitle === 'New chat'
              ? 'Conversation'
              : fallbackTitle
            : nextConversation.pendingTitle,
        messages: nextConversation.messages.map((message) =>
          message.id === assistantMessage.id ? completedAssistant : message,
        ),
        updatedAt: Date.now(),
      }
      setConversations((current) =>
        current.map((item) =>
          item.id === finished.id
            ? { ...finished, title: item.title === 'New chat' ? finished.title : item.title }
            : item,
        ),
      )
      await saveConversation(finished)
      if (!hadSuccessfulReply && accumulated.trim()) queueTitle(finished, activeProvider)
    } catch (cause) {
      const isAborted = controller.signal.aborted
      const message = cause instanceof Error ? cause.message : 'The request failed.'
      const failedAssistant: ChatMessage = {
        ...assistantMessage,
        content: accumulated,
        status: isAborted ? 'stopped' : 'error',
        error: isAborted ? undefined : message,
      }
      const failed: Conversation = {
        ...nextConversation,
        updatedAt: Date.now(),
        messages: nextConversation.messages.map((candidate) =>
          candidate.id === assistantMessage.id ? failedAssistant : candidate,
        ),
      }
      setConversations((current) =>
        current.map((item) =>
          item.id === failed.id
            ? { ...failed, title: item.title === 'New chat' ? failed.title : item.title }
            : item,
        ),
      )
      await saveConversation(failed)
    } finally {
      abortRef.current = null
      setBusy(false)
    }
  }

  async function persistSettings(next: AppSettings) {
    setSettings(next)
    await saveSettings(next)
  }

  async function saveProviderProfile(provider: ProviderProfile) {
    await saveProvider(provider)
    setProviders((current) => {
      const hasProfile = current.some((item) => item.id === provider.id)
      return hasProfile
        ? current.map((item) => (item.id === provider.id ? provider : item))
        : [provider, ...current]
    })
    if (!providers.some((item) => item.id === settings.preferredProviderId)) {
      await persistSettings({ ...settings, preferredProviderId: provider.id })
    }
    setError('')
  }

  async function deleteProviderProfile(providerId: string) {
    await removeProvider(providerId)
    setProviders((current) => current.filter((item) => item.id !== providerId))
    if (settings.preferredProviderId === providerId) {
      const replacement = providers.find((item) => item.id !== providerId)?.id
      await persistSettings({ ...settings, preferredProviderId: replacement })
    }
  }

  async function clearHistory() {
    if (
      !conversations.length ||
      !window.confirm(
        'Delete all saved conversations from this browser? Endpoint profiles will stay.',
      )
    )
      return
    await clearConversations()
    setConversations([])
    setActiveId(null)
  }

  function stopGeneration() {
    abortRef.current?.abort()
  }

  return (
    <div
      className={`app-shell quality-${settings.visualQuality} motion-${settings.motion} ${!settings.ambientEffects ? 'effects-off' : ''}`}
      data-theme={settings.theme}
    >
      <Sidebar
        page={page}
        sidebarOpen={sidebarOpen}
        sidebarCollapsed={sidebarCollapsed}
        loading={loading}
        conversations={conversations}
        activeId={activeId}
        providers={providers}
        activeProvider={activeProvider}
        workspaceName={settings.workspaceName || 'Local workspace'}
        onRenameWorkspace={async (workspaceName) => {
          const next = { ...settings, workspaceName }
          await saveSettings(next)
          setSettings(next)
        }}
        onHome={goHome}
        onNewConversation={() => void createConversation()}
        onSelectConversation={selectConversation}
        onDeleteConversation={(conversation) => void deleteConversation(conversation)}
        onNavigate={navigate}
        onToggleCollapsed={() => setSidebarCollapsed((collapsed) => !collapsed)}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="main-panel">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label="Open sidebar"
            aria-controls="primary-sidebar"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(true)}
          >
            ☰
          </button>
          <div className="topbar-actions">
            <span className="local-badge">
              <span /> LOCAL DATA
            </span>
            <button
              className="icon-button top-more"
              aria-label="Settings"
              onClick={() => navigate('settings')}
            >
              ⚙
            </button>
          </div>
        </header>

        {error && (
          <div className="notice" role="alert">
            <span className="notice-mark" aria-hidden="true">
              !
            </span>
            <div>
              <strong>Action needed</strong>
              <span>{error}</span>
            </div>
            <button onClick={() => setError('')} aria-label="Dismiss message">
              ×
            </button>
          </div>
        )}

        {page === 'models' && (
          <ModelsView
            providers={providers}
            activeProviderId={activeProvider?.id}
            preferredProviderId={settings.preferredProviderId}
            onUse={useProvider}
            onSave={saveProviderProfile}
            onDelete={deleteProviderProfile}
          />
        )}
        {page === 'settings' && (
          <SettingsView
            settings={settings}
            conversationCount={conversations.length}
            providerCount={providers.length}
            onUpdate={(next) => void persistSettings(next)}
            onClearHistory={clearHistory}
          />
        )}
        {page === 'chat' && (
          <ChatView
            activeConversation={activeConversation}
            activeProvider={activeProvider}
            providers={providers}
            settings={settings}
            loading={loading}
            busy={busy}
            draft={draft}
            reduceMotion={reduceMotion}
            onDraftChange={setDraft}
            onSubmit={(event) => void submitMessage(event)}
            onStop={stopGeneration}
            onOpenModels={() => navigate('models')}
          />
        )}
      </main>
    </div>
  )
}
