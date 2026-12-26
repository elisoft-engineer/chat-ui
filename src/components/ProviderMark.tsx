import type { ProviderKind } from '../types'
import openai from '../assets/provider-marks/openai.svg?inline'
import openrouter from '../assets/provider-marks/openrouter.svg?inline'
import anthropic from '../assets/provider-marks/anthropic.svg?inline'
import gemini from '../assets/provider-marks/googlegemini.svg?inline'
import mistral from '../assets/provider-marks/mistralai.svg?inline'
import deepseek from '../assets/provider-marks/deepseek.svg?inline'
import groq from '../assets/provider-marks/groq.svg?inline'

const marks: Partial<Record<ProviderKind, string>> = {
  openai,
  openrouter,
  anthropic,
  gemini,
  mistral,
  deepseek,
  groq,
}

export default function ProviderMark({ kind }: { kind: ProviderKind }) {
  const mark = marks[kind]
  return (
    <span className="provider-symbol" aria-hidden="true">
      {mark ? (
        <span
          className={`provider-mark provider-mark-${kind}`}
          style={{
            maskImage: `url("${mark}")`,
            WebkitMaskImage: `url("${mark}")`,
          }}
        />
      ) : (
        <svg
          viewBox="0 0 24 24"
          width="21"
          height="21"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="m8 8-4 4 4 4m8-8 4 4-4 4m-3-11-2 14" />
        </svg>
      )}
    </span>
  )
}
