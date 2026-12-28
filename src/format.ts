export function shortDate(timestamp: number): string {
  const date = new Date(timestamp)
  const today = new Date()
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export function conversationTitle(prompt: string, response: string): string {
  const clean = (text: string) =>
    text
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[`*_#>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  const question = clean(prompt)
  const source = /^(continue|go on|tell me more|explain this)[.!?]*$/i.test(question)
    ? clean(response)
    : question
  const sentence = source.split(/(?<=[.!?])\s/)[0] || source
  const title = sentence.replace(/[.!?]+$/, '').trim() || 'New chat'
  if (title.length <= 52) return title
  const shortened = title.slice(0, 52)
  const wordBoundary = shortened.lastIndexOf(' ')
  return (wordBoundary >= 30 ? shortened.slice(0, wordBoundary) : shortened).trimEnd() + '…'
}
