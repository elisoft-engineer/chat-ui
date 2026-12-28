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
  const recommendation = question.match(
    /^(?:give me |provide )?(?:the |some )?(?:best )?recommendations? (?:on|for|about) (?:the |best )*(.+?)(?: out there)?[.!?]*$/i,
  )
  const source = recommendation
    ? `Recommendations for ${recommendation[1]}`
    : /^(continue|go on|tell me more|explain this)[.!?]*$/i.test(question)
      ? clean(response)
      : question
          .replace(
            /^(?:please\s+)?(?:tell me about|explain|describe|what is|what are|who is|how do I|how to)\s+/i,
            '',
          )
          .replace(/^(?:please\s+)?(?:give me|provide|show me)\s+(?:a |an |the |some )?/i, '')
  const sentence = source.split(/(?<=[.!?])\s/)[0] || source
  const title = sentence.replace(/[.!?]+$/, '').trim() || 'New chat'
  const capitalized = title.charAt(0).toUpperCase() + title.slice(1)
  if (capitalized.length <= 52) return capitalized
  const shortened = capitalized.slice(0, 52)
  const wordBoundary = shortened.lastIndexOf(' ')
  return (wordBoundary >= 30 ? shortened.slice(0, wordBoundary) : shortened).trimEnd() + '…'
}
