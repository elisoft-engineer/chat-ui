import { shortDate } from '../format'
import type { Conversation, ProviderProfile } from '../types'
import Spinner from './Spinner'
import WorkspaceMenu from './WorkspaceMenu'

export type AppPage = 'chat' | 'models' | 'settings'

interface SidebarProps {
  page: AppPage
  sidebarOpen: boolean
  sidebarCollapsed: boolean
  loading: boolean
  conversations: Conversation[]
  activeId: string | null
  providers: ProviderProfile[]
  activeProvider: ProviderProfile | null
  workspaceName: string
  onRenameWorkspace: (name: string) => Promise<void>
  onHome: () => void
  onNewConversation: () => void
  onSelectConversation: (conversation: Conversation) => void
  onDeleteConversation: (conversation: Conversation) => void
  onNavigate: (page: AppPage) => void
  onToggleCollapsed: () => void
  onClose: () => void
}

export default function Sidebar({
  page,
  sidebarOpen,
  sidebarCollapsed,
  loading,
  conversations,
  activeId,
  providers,
  activeProvider,
  workspaceName,
  onRenameWorkspace,
  onHome,
  onNewConversation,
  onSelectConversation,
  onDeleteConversation,
  onNavigate,
  onToggleCollapsed,
  onClose,
}: SidebarProps) {
  return (
    <>
      <aside
        id="primary-sidebar"
        className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}
        aria-label="Main navigation"
      >
        <div className="brand-row">
          <button className="brand-home" aria-label="Go to chat home" title="Home" onClick={onHome}>
            <span className="brand-mark" aria-hidden="true">
              <span />
            </span>
            <span className="brand-name">
              chat<span>ui</span>
            </span>
          </button>
          <button
            className="icon-button sidebar-collapse"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={onToggleCollapsed}
          >
            {sidebarCollapsed ? '›' : '‹'}
          </button>
          <button
            className="icon-button sidebar-close"
            aria-label="Close sidebar"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <button className="new-chat-button" title="New conversation" onClick={onNewConversation}>
          <span className="plus-icon">＋</span>
          <span className="new-chat-label">New conversation</span>
          <span className="shortcut">⌘ K</span>
        </button>

        <div className="sidebar-section-head">
          <span>RECENT</span>
          <span className="count-pill">{conversations.length}</span>
        </div>
        <div className="conversation-list">
          {loading ? (
            <div className="sidebar-loading" role="status" aria-label="Loading conversations">
              <Spinner />
            </div>
          ) : conversations.length === 0 ? (
            <p className="sidebar-hint">Your saved chats will show up here.</p>
          ) : (
            conversations.map((conversation) => (
              <div
                className={`conversation-row ${conversation.id === activeId && page === 'chat' ? 'selected' : ''}`}
                key={conversation.id}
              >
                <button
                  className="conversation-link"
                  onClick={() => onSelectConversation(conversation)}
                  title={conversation.title}
                >
                  <span className="conversation-dot" />
                  <span className="conversation-title">{conversation.title}</span>
                  <span className="conversation-date">{shortDate(conversation.updatedAt)}</span>
                </button>
                <button
                  className="row-delete"
                  title="Delete conversation"
                  aria-label={`Delete ${conversation.title}`}
                  onClick={() => onDeleteConversation(conversation)}
                >
                  ···
                </button>
              </div>
            ))
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="connection-card">
            <span className={`connection-light ${providers.length ? 'connected' : ''}`} />
            <div>
              <strong>
                {providers.length
                  ? `${providers.length} model${providers.length === 1 ? '' : 's'} ready`
                  : 'No model yet'}
              </strong>
              <small>{activeProvider?.name ?? 'Connect a model'}</small>
            </div>
            <button
              className="icon-button tiny"
              aria-label="Open models"
              title="Open models"
              onClick={() => onNavigate('models')}
            >
              ↗
            </button>
          </div>
          <button
            className={`nav-link ${page === 'models' ? 'active' : ''}`}
            title="Models and endpoints"
            onClick={() => onNavigate('models')}
          >
            <span aria-hidden="true">◈</span>
            <span className="nav-label">Models</span>
          </button>
          <button
            className={`nav-link ${page === 'settings' ? 'active' : ''}`}
            title="Settings"
            onClick={() => onNavigate('settings')}
          >
            <span aria-hidden="true">⚙</span>
            <span className="nav-label">Settings</span>
            <span className="nav-tail">⌘ ,</span>
          </button>
          <WorkspaceMenu
            name={workspaceName}
            onRename={onRenameWorkspace}
            onNavigate={onNavigate}
          />
        </div>
      </aside>
      <button type="button" className="mobile-shade" aria-label="Close sidebar" onClick={onClose} />
    </>
  )
}
