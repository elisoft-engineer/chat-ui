import { useCallback, useLayoutEffect, useRef, useState, type UIEvent } from 'react'
import type { ChatMessage } from '../types'

export function useChatScroll(
  conversationId: string | undefined,
  messages: ChatMessage[] | undefined,
) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  const [showJump, setShowJump] = useState(false)
  const hasMessages = Boolean(messages?.length)

  const followLatest = useCallback(() => {
    following.current = true
    setShowJump(false)
    const element = scrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [])

  function onScroll(event: UIEvent<HTMLDivElement>) {
    const element = event.currentTarget
    const atBottom = element.scrollHeight - element.clientHeight - element.scrollTop <= 64
    following.current = atBottom
    setShowJump(!atBottom)
  }

  useLayoutEffect(() => {
    followLatest()
    const element = scrollRef.current
    const content = contentRef.current
    if (!element || !content) return
    const observer = new ResizeObserver(() => {
      if (following.current) element.scrollTop = element.scrollHeight
    })
    observer.observe(element)
    observer.observe(content)
    return () => observer.disconnect()
  }, [conversationId, hasMessages, followLatest])

  useLayoutEffect(() => {
    if (following.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  return { scrollRef, contentRef, showJump, onScroll, followLatest }
}
