import type { ProviderKind } from '../types'

const marks: Partial<Record<ProviderKind, string>> = {
  openai: 'openai',
  openrouter: 'openrouter',
  anthropic: 'anthropic',
  gemini: 'googlegemini',
  mistral: 'mistralai',
  deepseek: 'deepseek',
  groq: 'groq',
}

export default function ProviderMark({ kind }: { kind: ProviderKind }) {
  const mark = marks[kind]
  return (
    <span className="provider-symbol" aria-hidden="true">
      {mark ? <span className={`provider-mark provider-mark-${kind}`} style={{ maskImage: `url(/provider-marks/${mark}.svg)`, WebkitMaskImage: `url(/provider-marks/${mark}.svg)` }} /> :
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m8 8-4 4 4 4m8-8 4 4-4 4m-3-11-2 14" /></svg>}
    </span>
  )
}
