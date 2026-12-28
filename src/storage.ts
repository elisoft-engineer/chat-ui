import { defaultSettings, type AppSettings, type Conversation, type ProviderProfile } from './types'

const DB_NAME = 'chat-ui-local'
const DB_VERSION = 1
const PROVIDERS = 'providers'
const CONVERSATIONS = 'conversations'
const SETTINGS = 'settings'

let databasePromise: Promise<IDBDatabase> | undefined

function database(): Promise<IDBDatabase> {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        db.createObjectStore(PROVIDERS, { keyPath: 'id' })
        const conversations = db.createObjectStore(CONVERSATIONS, { keyPath: 'id' })
        conversations.createIndex('updatedAt', 'updatedAt')
        db.createObjectStore(SETTINGS, { keyPath: 'key' })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () =>
        reject(request.error ?? new Error('Could not open local chat storage.'))
      request.onblocked = () =>
        reject(new Error('Close other Chat UI tabs to finish updating local storage.'))
    })
  }
  return databasePromise
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Local storage request failed.'))
  })
}

export async function listProviders(): Promise<ProviderProfile[]> {
  const db = await database()
  return requestResult(db.transaction(PROVIDERS, 'readonly').objectStore(PROVIDERS).getAll())
}

export async function saveProvider(provider: ProviderProfile): Promise<void> {
  const db = await database()
  await requestResult(db.transaction(PROVIDERS, 'readwrite').objectStore(PROVIDERS).put(provider))
}

export async function removeProvider(id: string): Promise<void> {
  const db = await database()
  await requestResult(db.transaction(PROVIDERS, 'readwrite').objectStore(PROVIDERS).delete(id))
}

export async function listConversations(): Promise<Conversation[]> {
  const db = await database()
  const rows = await requestResult<Conversation[]>(
    db.transaction(CONVERSATIONS, 'readonly').objectStore(CONVERSATIONS).getAll(),
  )
  return rows.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function saveConversation(conversation: Conversation): Promise<void> {
  const db = await database()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(CONVERSATIONS, 'readwrite')
    const store = transaction.objectStore(CONVERSATIONS)
    const existing = store.get(conversation.id) as IDBRequest<Conversation | undefined>
    existing.onsuccess = () => {
      const title = existing.result?.title
      store.put(
        conversation.title === 'New chat' && title && title !== 'New chat'
          ? { ...conversation, title, pendingTitle: undefined }
          : conversation,
      )
    }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('Could not save conversation.'))
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Conversation save was aborted.'))
  })
}

export async function setConversationTitle(id: string, title: string): Promise<boolean> {
  const db = await database()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(CONVERSATIONS, 'readwrite')
    const store = transaction.objectStore(CONVERSATIONS)
    const request = store.get(id) as IDBRequest<Conversation | undefined>
    let changed = false
    request.onsuccess = () => {
      if (!request.result || request.result.title !== 'New chat') return
      store.put({ ...request.result, title, pendingTitle: undefined })
      changed = true
    }
    transaction.oncomplete = () => resolve(changed)
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save title.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Title save was aborted.'))
  })
}

export async function removeConversation(id: string): Promise<void> {
  const db = await database()
  await requestResult(
    db.transaction(CONVERSATIONS, 'readwrite').objectStore(CONVERSATIONS).delete(id),
  )
}

export async function clearConversations(): Promise<void> {
  const db = await database()
  await requestResult(db.transaction(CONVERSATIONS, 'readwrite').objectStore(CONVERSATIONS).clear())
}

export async function loadSettings(): Promise<AppSettings> {
  const db = await database()
  const row = await requestResult<{ key: string; value: AppSettings } | undefined>(
    db.transaction(SETTINGS, 'readonly').objectStore(SETTINGS).get('app'),
  )
  return row?.value ? { ...defaultSettings, ...row.value } : defaultSettings
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await database()
  await requestResult(
    db
      .transaction(SETTINGS, 'readwrite')
      .objectStore(SETTINGS)
      .put({ key: 'app', value: settings }),
  )
}
