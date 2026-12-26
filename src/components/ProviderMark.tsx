import type { ProviderKind } from '../types'

const marks: Partial<Record<ProviderKind, string>> = {
  openai: 'openai',
  openrouter: 'openrouter',
  anthropic: 'anthropic',
  gemini: 'googlegemini',
  mistral: 'mistralai',
  deepseek: 'deepseek',
}

export default function ProviderMark({ kind }: { kind: ProviderKind }) {
  const mark = marks[kind]
  return (
    <span className="provider-symbol" aria-hidden="true">
      {mark ? <span className="provider-mark" style={{ maskImage: `url(/provider-marks/${mark}.svg)`, WebkitMaskImage: `url(/provider-marks/${mark}.svg)` }} /> : kind === 'groq' ? 'G' : '◇'}
    </span>
  )
}
