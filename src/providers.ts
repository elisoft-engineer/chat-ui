import type { ChatMessage, ModelOption, ProviderProfile } from './types'

type TextDelta = (text: string) => void

function parseJsonObject(source: string, label: string): Record<string, unknown> {
  if (!source.trim()) return {}
  let value: unknown
  try {
    value = JSON.parse(source)
  } catch {
    throw new Error(`${label} must be valid JSON.`)
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object.`)
  }
  return value as Record<string, unknown>
}

function baseUrl(value: string): string {
  return value.trim().replace(/\/+$/, '')
}

export function usesOpenAiCompatibleApi(kind: ProviderProfile['kind']): boolean {
  return kind !== 'gemini' && kind !== 'anthropic'
}

export function hasPublicModelCatalog(provider: ProviderProfile): boolean {
  return (
    provider.kind === 'openrouter' && baseUrl(provider.baseUrl) === 'https://openrouter.ai/api/v1'
  )
}

function anthropicUrl(provider: ProviderProfile, path: 'models' | 'messages'): string {
  const base = baseUrl(provider.baseUrl)
  if (!base) throw new Error('Add an Anthropic API base URL.')
  const versionedBase = /\/v1$/i.test(base) ? base : `${base}/v1`
  return `${versionedBase}/${path}`
}

function openAiUrl(provider: ProviderProfile): string {
  const base = baseUrl(provider.baseUrl)
  if (!base) throw new Error('Add a base URL for this endpoint.')
  if (/\/chat\/completions$/i.test(base)) return base
  return `${base}/chat/completions`
}

function geminiUrl(provider: ProviderProfile): string {
  const base = baseUrl(provider.baseUrl)
  const model = provider.model.trim().replace(/^models\//, '')
  if (!base) throw new Error('Add a Gemini API base URL.')
  if (!model) throw new Error('Add a Gemini model name.')
  return `${base}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`
}

function geminiTestUrl(provider: ProviderProfile): string {
  const base = baseUrl(provider.baseUrl)
  const model = provider.model.trim().replace(/^models\//, '')
  if (!base) throw new Error('Add a Gemini API base URL.')
  if (!model) throw new Error('Add a Gemini model name.')
  return `${base}/models/${encodeURIComponent(model)}:generateContent`
}

function modelListUrl(provider: ProviderProfile): string {
  const base = baseUrl(provider.baseUrl)
  if (!base) throw new Error('Add a base URL before finding models.')
  if (provider.kind === 'gemini') return /\/models$/i.test(base) ? base : `${base}/models`
  if (provider.kind === 'anthropic') return anthropicUrl(provider, 'models')
  if (/\/models$/i.test(base)) return base
  if (/\/chat\/completions$/i.test(base)) return base.replace(/\/chat\/completions$/i, '/models')
  return `${base}/models`
}

async function getModelPayload(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(url, { method: 'GET', headers, signal })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error(
      'Could not reach the model list. Check the URL, API key, network, and whether the endpoint allows browser requests (CORS).',
    )
  }
  if (!response.ok) throw responseError(response.status, await response.text())
  try {
    return await response.json()
  } catch {
    throw new Error('The endpoint replied, but its model list was not valid JSON.')
  }
}

export async function discoverModels(
  provider: ProviderProfile,
  signal: AbortSignal,
): Promise<ModelOption[]> {
  const headers: Record<string, string> = {}
  if (provider.kind === 'gemini') {
    if (provider.apiKey.trim()) headers['x-goog-api-key'] = provider.apiKey.trim()
  } else if (provider.kind === 'anthropic') {
    if (provider.apiKey.trim()) headers['x-api-key'] = provider.apiKey.trim()
    headers['anthropic-version'] = '2023-06-01'
    headers['anthropic-dangerous-direct-browser-access'] = 'true'
  } else if (!hasPublicModelCatalog(provider)) {
    Object.assign(headers, parseJsonObject(provider.headersJson, 'Custom headers'))
    if (provider.apiKey.trim()) headers.Authorization = `Bearer ${provider.apiKey.trim()}`
  }

  let payload: unknown
  if (provider.kind === 'gemini') {
    const url = modelListUrl(provider)
    const models: unknown[] = []
    let pageToken = ''
    for (let page = 0; page < 20; page += 1) {
      const separator = url.includes('?') ? '&' : '?'
      const pageUrl = `${url}${separator}pageSize=1000${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`
      const pagePayload = (await getModelPayload(pageUrl, headers, signal)) as {
        models?: unknown
        nextPageToken?: unknown
      }
      if (Array.isArray(pagePayload.models)) models.push(...pagePayload.models)
      if (typeof pagePayload.nextPageToken !== 'string' || !pagePayload.nextPageToken) break
      pageToken = pagePayload.nextPageToken
      if (page === 19)
        throw new Error('The provider returned too many model pages. Try again later.')
    }
    payload = { models }
  } else if (provider.kind === 'anthropic') {
    const url = modelListUrl(provider)
    const models: unknown[] = []
    let afterId = ''
    for (let page = 0; page < 10; page += 1) {
      const separator = url.includes('?') ? '&' : '?'
      const pageUrl = `${url}${separator}limit=1000${afterId ? `&after_id=${encodeURIComponent(afterId)}` : ''}`
      const pagePayload = (await getModelPayload(pageUrl, headers, signal)) as {
        data?: unknown
        has_more?: unknown
        last_id?: unknown
      }
      if (Array.isArray(pagePayload.data)) models.push(...pagePayload.data)
      if (
        pagePayload.has_more !== true ||
        typeof pagePayload.last_id !== 'string' ||
        !pagePayload.last_id
      )
        break
      afterId = pagePayload.last_id
      if (page === 9) throw new Error('The model list has too many pages to load at once.')
    }
    payload = { data: models }
  } else {
    payload = await getModelPayload(modelListUrl(provider), headers, signal)
  }

  if (provider.kind === 'gemini') {
    const models =
      (
        payload as {
          models?: Array<{
            name?: unknown
            baseModelId?: unknown
            displayName?: unknown
            supportedGenerationMethods?: unknown
          }>
        }
      ).models ?? []
    const usable = models.filter((model) => {
      const methods = model.supportedGenerationMethods
      return !Array.isArray(methods) || methods.includes('generateContent')
    })
    const unique = new Map<string, ModelOption>()
    for (const model of usable) {
      const id =
        typeof model.baseModelId === 'string' && model.baseModelId
          ? model.baseModelId
          : typeof model.name === 'string'
            ? model.name.replace(/^models\//, '')
            : ''
      if (!id || unique.has(id)) continue
      unique.set(id, {
        id,
        label:
          typeof model.displayName === 'string' && model.displayName.trim()
            ? model.displayName
            : id,
      })
    }
    return [...unique.values()]
  }

  const list = Array.isArray(payload) ? payload : (payload as { data?: unknown }).data
  if (!Array.isArray(list)) throw new Error('This endpoint returned an unfamiliar model list.')
  return list.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []
    const model = entry as {
      id?: unknown
      name?: unknown
      display_name?: unknown
      displayName?: unknown
    }
    const id =
      typeof model.id === 'string' ? model.id : typeof model.name === 'string' ? model.name : ''
    if (!id) return []
    const label =
      typeof model.display_name === 'string'
        ? model.display_name
        : typeof model.displayName === 'string'
          ? model.displayName
          : typeof model.name === 'string' && model.name !== id
            ? model.name
            : id
    return [{ id, label }]
  })
}

function responseError(status: number, body: string): Error {
  let detail = body.trim()
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string }; message?: string }
    detail = parsed.error?.message ?? parsed.message ?? body
  } catch {
    // Keep a plain text response as the useful error detail.
  }
  const suffix = detail ? ` ${detail.slice(0, 700)}` : ''
  return new Error(`Endpoint returned HTTP ${status}.${suffix}`)
}

async function* serverSentEvents(response: Response): AsyncGenerator<string> {
  if (!response.body) throw new Error('The endpoint returned no response stream.')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, '\n')
      let splitAt = buffer.indexOf('\n\n')
      while (splitAt !== -1) {
        const event = buffer.slice(0, splitAt)
        buffer = buffer.slice(splitAt + 2)
        const data = event
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart())
          .join('\n')
        if (data) yield data
        splitAt = buffer.indexOf('\n\n')
      }
      if (done) break
    }
    if (buffer.trim()) {
      const data = buffer
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart())
        .join('\n')
      if (data) yield data
    }
  } finally {
    reader.releaseLock()
  }
}

export async function testConnection(
  provider: ProviderProfile,
  signal: AbortSignal,
): Promise<void> {
  const options = parseJsonObject(provider.optionsJson, 'Request options')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  let url: string
  let body: Record<string, unknown>

  if (provider.kind === 'gemini') {
    if (provider.apiKey.trim()) headers['x-goog-api-key'] = provider.apiKey.trim()
    const generationConfig =
      options.generationConfig &&
      typeof options.generationConfig === 'object' &&
      !Array.isArray(options.generationConfig)
        ? (options.generationConfig as Record<string, unknown>)
        : {}
    url = geminiTestUrl(provider)
    body = {
      ...options,
      contents: [{ role: 'user', parts: [{ text: 'Reply with one word: ready.' }] }],
      generationConfig: { ...generationConfig, maxOutputTokens: 8 },
    }
  } else if (provider.kind === 'anthropic') {
    if (provider.apiKey.trim()) headers['x-api-key'] = provider.apiKey.trim()
    headers['anthropic-version'] = '2023-06-01'
    headers['anthropic-dangerous-direct-browser-access'] = 'true'
    url = anthropicUrl(provider, 'messages')
    body = {
      ...options,
      model: provider.model.trim(),
      max_tokens: 8,
      messages: [{ role: 'user', content: 'Reply with one word: ready.' }],
    }
  } else {
    Object.assign(headers, parseJsonObject(provider.headersJson, 'Custom headers'))
    if (provider.apiKey.trim()) headers.Authorization = `Bearer ${provider.apiKey.trim()}`
    url = openAiUrl(provider)
    body = {
      ...options,
      model: provider.model.trim(),
      messages: [{ role: 'user', content: 'Reply with one word: ready.' }],
      stream: false,
      ...(provider.kind === 'openai' ? { max_completion_tokens: 16 } : { max_tokens: 8 }),
    }
  }

  let response: Response
  try {
    response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error(
      'Could not reach this endpoint. Check the URL, network, and whether it allows browser requests (CORS).',
    )
  }
  if (!response.ok) throw responseError(response.status, await response.text())
  try {
    await response.json()
  } catch {
    throw new Error('The endpoint replied, but its response was not valid JSON.')
  }
}

function getGeminiText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const candidates = (
    payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }> }
  ).candidates
  return (candidates?.[0]?.content?.parts ?? [])
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('')
}

export async function streamReply(
  provider: ProviderProfile,
  messages: ChatMessage[],
  signal: AbortSignal,
  onText: TextDelta,
): Promise<void> {
  const options = parseJsonObject(provider.optionsJson, 'Request options')
  let url = ''
  let headers: Record<string, string> = { 'Content-Type': 'application/json' }
  let body: Record<string, unknown>

  if (provider.kind === 'gemini') {
    const systemText = messages
      .filter((message) => message.role === 'system' && message.content.trim())
      .map((message) => message.content)
      .join('\n\n')
    const contents = messages
      .filter((message) => message.role !== 'system')
      .map((message) => ({
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: message.content }],
      }))
    url = geminiUrl(provider)
    if (provider.apiKey.trim()) headers['x-goog-api-key'] = provider.apiKey.trim()
    body = {
      ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
      contents,
      ...options,
    }
  } else if (provider.kind === 'anthropic') {
    const systemText = messages
      .filter((message) => message.role === 'system' && message.content.trim())
      .map((message) => message.content)
      .join('\n\n')
    headers['x-api-key'] = provider.apiKey.trim()
    headers['anthropic-version'] = '2023-06-01'
    headers['anthropic-dangerous-direct-browser-access'] = 'true'
    url = anthropicUrl(provider, 'messages')
    body = {
      ...options,
      model: provider.model.trim(),
      max_tokens: typeof options.max_tokens === 'number' ? options.max_tokens : 1024,
      ...(systemText ? { system: systemText } : {}),
      messages: messages
        .filter((message) => message.role !== 'system')
        .map(({ role, content }) => ({ role, content })),
      stream: true,
    }
  } else {
    headers = {
      ...headers,
      ...(parseJsonObject(provider.headersJson, 'Custom headers') as Record<string, string>),
    }
    if (provider.apiKey.trim()) headers.Authorization = `Bearer ${provider.apiKey.trim()}`
    url = openAiUrl(provider)
    body = {
      model: provider.model.trim(),
      messages: messages.map(({ role, content }) => ({ role, content })),
      stream: true,
      ...options,
    }
  }

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error(
      'Could not reach this endpoint. Check the URL, network, and whether the provider allows browser requests (CORS).',
    )
  }

  if (!response.ok) throw responseError(response.status, await response.text())
  for await (const data of serverSentEvents(response)) {
    if (data === '[DONE]') break
    let payload: unknown
    try {
      payload = JSON.parse(data)
    } catch {
      continue
    }
    if (provider.kind === 'gemini') {
      const delta = getGeminiText(payload)
      if (delta) onText(delta)
    } else if (provider.kind === 'anthropic') {
      const event = payload as {
        type?: string
        delta?: { type?: string; text?: unknown }
        error?: { message?: unknown }
      }
      if (event.type === 'error')
        throw new Error(
          typeof event.error?.message === 'string'
            ? event.error.message
            : 'Anthropic returned a streaming error.',
        )
      if (
        event.type === 'content_block_delta' &&
        event.delta?.type === 'text_delta' &&
        typeof event.delta.text === 'string'
      )
        onText(event.delta.text)
      if (event.type === 'message_stop') break
    } else {
      const choices = (payload as { choices?: Array<{ delta?: { content?: unknown } }> }).choices
      for (const choice of choices ?? []) {
        if (typeof choice.delta?.content === 'string') onText(choice.delta.content)
      }
    }
  }
}

export const providerDefaults = {
  openai: {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: '',
  },
  'openai-compatible': {
    name: 'Custom OpenAI-compatible',
    baseUrl: '',
    model: '',
  },
  openrouter: {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: '',
  },
  anthropic: {
    name: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    model: '',
  },
  gemini: {
    name: 'Google AI Studio',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: '',
  },
  groq: {
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: '',
  },
  mistral: {
    name: 'Mistral',
    baseUrl: 'https://api.mistral.ai/v1',
    model: '',
  },
  deepseek: {
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: '',
  },
} as const
