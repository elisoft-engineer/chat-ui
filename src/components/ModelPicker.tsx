import { useState } from 'react'
import type { ModelOption } from '../types'
import Spinner from './Spinner'

interface ModelPickerProps {
  options: ModelOption[]
  selected: string
  loading: boolean
  error: string
  emptyMessage: string
  canRefresh: boolean
  manual: boolean
  onSelect: (option: ModelOption) => void
  onRefresh: () => void
  onManualMode: (manual: boolean) => void
  onManualChange: (value: string) => void
}

export default function ModelPicker({
  options,
  selected,
  loading,
  error,
  emptyMessage,
  canRefresh,
  manual,
  onSelect,
  onRefresh,
  onManualMode,
  onManualChange,
}: ModelPickerProps) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 4
  const filtered = options.filter((option) =>
    `${option.label} ${option.id}`.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const labelCounts = new Map<string, number>()
  for (const option of options)
    labelCounts.set(option.label, (labelCounts.get(option.label) ?? 0) + 1)
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pages - 1)

  return (
    <div className="model-browser">
      <div className="model-browser-heading">
        <div>
          <strong>Model</strong>
          {!manual && options.length > 0 && <span>{options.length} models</span>}
        </div>
        <div className="model-picker-actions">
          <button type="button" className="manual-toggle" onClick={() => onManualMode(!manual)}>
            {manual ? 'Show list' : 'Enter ID'}
          </button>
          <button
            type="button"
            className="model-refresh"
            onClick={onRefresh}
            disabled={!canRefresh || loading}
            aria-busy={loading}
            aria-label="Refresh model list"
            title="Refresh model list"
          >
            {loading ? <Spinner /> : '↻'}
          </button>
        </div>
      </div>
      {manual && (
        <input
          className="model-search"
          aria-label="Model ID"
          placeholder="Model ID"
          value={selected}
          onChange={(event) => onManualChange(event.target.value)}
        />
      )}
      {!manual && options.length > pageSize && (
        <input
          className="model-search"
          aria-label="Search models"
          placeholder="Search models"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setPage(0)
          }}
        />
      )}
      {!manual && filtered.length > 0 && (
        <div className="model-options" role="group" aria-label="Models">
          {filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((option) => (
            <button
              key={option.id}
              type="button"
              className={`model-option ${selected === option.id ? 'selected' : ''}`}
              aria-pressed={selected === option.id}
              onClick={() => onSelect(option)}
            >
              <span>
                {option.label}
                {(labelCounts.get(option.label) ?? 0) > 1 && <small>{option.id}</small>}
              </span>
              <i aria-hidden="true">{selected === option.id ? '✓' : ''}</i>
            </button>
          ))}
        </div>
      )}
      {!manual && query && !filtered.length && <p className="model-empty">No matching models</p>}
      {!manual && pages > 1 && (
        <div className="model-pages">
          <button
            type="button"
            disabled={!currentPage}
            onClick={() => setPage(currentPage - 1)}
            aria-label="Previous models"
          >
            ‹
          </button>
          <span>
            {currentPage + 1} / {pages}
          </span>
          <button
            type="button"
            disabled={currentPage === pages - 1}
            onClick={() => setPage(currentPage + 1)}
            aria-label="Next models"
          >
            ›
          </button>
        </div>
      )}
      {!manual && error && (
        <p className="model-empty is-error" role="alert">
          {error}
        </p>
      )}
      {!manual &&
        !options.length &&
        !error &&
        (loading || !emptyMessage ? (
          <div className="model-loading" role="status" aria-label="Loading models">
            <span />
            <span />
          </div>
        ) : (
          <p className="model-empty" role="status">
            {emptyMessage}
          </p>
        ))}
    </div>
  )
}
