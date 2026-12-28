import { lazy, Suspense, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import GlobeFallback from './GlobeFallback'
import GlobeBoundary from './GlobeBoundary'
import { shortDate } from '../format'
import type { AppSettings, Conversation, ProviderProfile } from '../types'
import { useChatScroll } from './useChatScroll'

const DotGlobe = lazy(() => import('./DotGlobe'))
const MarkdownMessage = lazy(() => import('./MarkdownMessage'))

interface ChatViewProps {
  activeConversation: Conversation | null
  activeProvider: ProviderProfile | null
  providers: ProviderProfile[]
  settings: AppSettings
  loading: boolean
  busy: boolean
  draft: string
  reduceMotion: boolean
  onDraftChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onStop: () => void
  onOpenModels: () => void
}

export default function ChatView({
  activeConversation,
  activeProvider,
  providers,
  settings,
  loading,
  busy,
  draft,
  reduceMotion,
  onDraftChange,
  onSubmit,
  onStop,
  onOpenModels,
}: ChatViewProps) {
  const [globeReady, setGlobeReady] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const { scrollRef, contentRef, showJump, onScroll, followLatest } = useChatScroll(
    activeConversation?.id,
    activeConversation?.messages,
  )

  useLayoutEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, 160)}px`
  }, [draft])

  return (
    <section className="chat-page">
      <div className="chat-transcript">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className={`message-scroll ${activeConversation?.messages.length ? 'has-messages' : ''}`}
          tabIndex={activeConversation?.messages.length ? 0 : undefined}
          role="region"
          aria-label="Conversation"
        >
          {activeConversation?.messages.length ? (
            <div className="messages" ref={contentRef}>
              {activeConversation.messages.map((message) => (
                <motion.article
                  initial={reduceMotion ? false : { opacity: 0, y: 7 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`message message-${message.role}`}
                  key={message.id}
                >
                  <div className="message-avatar">
                    {message.role === 'assistant' ? (
                      <div className="mini-mark">
                        <span />
                      </div>
                    ) : (
                      'Y'
                    )}
                  </div>
                  <div className="message-body">
                    <div className="message-meta">
                      <strong>
                        {message.role === 'assistant'
                          ? message.modelName || activeConversation.model || 'Assistant'
                          : message.role === 'user'
                            ? 'You'
                            : 'System'}
                      </strong>
                      <span>{shortDate(message.createdAt)}</span>
                      {message.status === 'streaming' && (
                        <span
                          className="streaming-label"
                          role="status"
                          aria-label="Generating response"
                        >
                          <i />
                        </span>
                      )}
                    </div>
                    {message.content ? (
                      message.role === 'assistant' ? (
                        <Suspense fallback={<div className="message-text">{message.content}</div>}>
                          <MarkdownMessage content={message.content} />
                        </Suspense>
                      ) : (
                        <div className="message-text">{message.content}</div>
                      )
                    ) : message.status === 'streaming' ? (
                      <div className="typing-indicator">
                        <i />
                        <i />
                        <i />
                      </div>
                    ) : null}
                    {message.status === 'error' && (
                      <div className="message-error">
                        <strong>Couldn’t get a response</strong>
                        <span>
                          {message.error ??
                            'The request failed. Check the endpoint settings and try again.'}
                        </span>
                      </div>
                    )}
                    {message.status === 'stopped' && (
                      <div className="message-stopped">Generation stopped.</div>
                    )}
                  </div>
                </motion.article>
              ))}
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                className="welcome-layout"
                key="welcome"
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -5 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
              >
                <div className="welcome-copy">
                  <h2>
                    Good ideas need
                    <br />
                    <span>room to unfold.</span>
                  </h2>
                  <p>Your ideas, gathered in one place.</p>
                  {!providers.length && (
                    <button className="welcome-link" onClick={onOpenModels}>
                      Connect a model <span>↗</span>
                    </button>
                  )}
                  {providers.length > 0 && (
                    <div className="suggestion-row">
                      <button onClick={() => onDraftChange('Help me think through a new idea.')}>
                        01 <span>Explore an idea</span>
                      </button>
                      <button
                        onClick={() => onDraftChange('Summarize the key points from this text: ')}
                      >
                        02 <span>Summarize something</span>
                      </button>
                      <button
                        onClick={() =>
                          onDraftChange('Help me write a clear, concise message about ')
                        }
                      >
                        03 <span>Draft a message</span>
                      </button>
                    </div>
                  )}
                </div>
                <div className="hero-visual" aria-label="A slowly rotating globe made from points">
                  {(!globeReady ||
                    !settings.ambientEffects ||
                    settings.visualQuality === 'low') && (
                    <GlobeFallback quality={settings.visualQuality} theme={settings.theme} />
                  )}
                  {settings.ambientEffects && settings.visualQuality !== 'low' && (
                    <GlobeBoundary onFailure={() => setGlobeReady(false)}>
                      <Suspense fallback={null}>
                        <DotGlobe
                          quality={settings.visualQuality}
                          motion={settings.motion}
                          theme={settings.theme}
                          onReady={() => setGlobeReady(true)}
                        />
                      </Suspense>
                    </GlobeBoundary>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </div>
        {showJump && (
          <button
            type="button"
            className="jump-latest"
            onClick={followLatest}
            aria-label="Jump to latest message"
            title="Jump to latest message"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14m-6-6 6 6 6-6" />
            </svg>
          </button>
        )}
      </div>

      <div className="composer-wrap">
        <form
          className="composer"
          onSubmit={(event) => {
            followLatest()
            onSubmit(event)
          }}
        >
          <textarea
            ref={inputRef}
            aria-label="Message"
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing &&
                !busy
              ) {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }}
            placeholder={
              providers.length ? 'Message your model…' : 'Connect a model to start chatting'
            }
            rows={1}
            disabled={!providers.length || loading}
          />
          {busy ? (
            <button
              type="button"
              className="composer-send stop-button"
              aria-label="Stop generation"
              title="Stop generation"
              onClick={onStop}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            </button>
          ) : (
            <button
              type="submit"
              className="composer-send"
              aria-label="Send message"
              title="Send message"
              disabled={!draft.trim() || !activeProvider}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 19V5m-6 6 6-6 6 6" />
              </svg>
            </button>
          )}
        </form>
      </div>
    </section>
  )
}
