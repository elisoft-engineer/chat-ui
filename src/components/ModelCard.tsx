import type { ProviderProfile } from '../types'
import ProviderMark from './ProviderMark'
import Spinner from './Spinner'

interface ModelCardProps {
  provider: ProviderProfile
  selected: boolean
  isDefault: boolean
  using: boolean
  actionsDisabled: boolean
  onUse: () => void
  onEdit: () => void
}

export default function ModelCard({
  provider,
  selected,
  isDefault,
  using,
  actionsDisabled,
  onUse,
  onEdit,
}: ModelCardProps) {
  const model = provider.modelLabel || provider.model
  return (
    <article className={`provider-card ${selected ? 'provider-card-active' : ''}`}>
      <ProviderMark kind={provider.kind} />
      <div className="provider-main">
        <h2 className="model-card-title">{model}</h2>
        <div className="model-card-meta">
          <span>{provider.name}</span>
          {isDefault && (
            <span
              className="default-mark"
              role="img"
              aria-label="Default model"
              title="Default model"
            >
              ★
            </span>
          )}
        </div>
      </div>
      <div className="provider-actions">
        {selected ? (
          <span
            className="selected-mark"
            role="img"
            aria-label="Selected model"
            title="Selected model"
          >
            ✓
          </span>
        ) : (
          <button
            className="provider-use"
            disabled={actionsDisabled}
            aria-busy={using}
            onClick={onUse}
          >
            {using && <Spinner />}Use
          </button>
        )}
        <button
          className="icon-button model-edit"
          aria-label={`Edit ${provider.name}`}
          title="Edit connection"
          onClick={onEdit}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m14 5 5 5M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z" />
          </svg>
        </button>
      </div>
    </article>
  )
}
