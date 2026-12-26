import { useSyncExternalStore } from 'react'
import type { ColorTheme } from './types'

const query = '(prefers-color-scheme: dark)'

function subscribe(callback: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

function getSnapshot() {
  return window.matchMedia(query).matches
}

export function useDarkTheme(theme: ColorTheme) {
  const systemDark = useSyncExternalStore(subscribe, getSnapshot, () => true)
  return theme === 'dark' || (theme === 'system' && systemDark)
}
