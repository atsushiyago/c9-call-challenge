export type KeyboardScreen = 'start' | 'play' | 'results'

export type KeyboardAction =
  | { type: 'answer'; choice: number }
  | { type: 'replay' }
  | { type: 'next' }

export type KeyboardShortcutInput = {
  key: string
  code: string
  screen: KeyboardScreen
  hasAnswered: boolean
  repeat?: boolean
  altKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  targetTagName?: string
}

export function getKeyboardAction(input: KeyboardShortcutInput): KeyboardAction | null {
  if (
    input.repeat || input.altKey || input.ctrlKey || input.metaKey ||
    input.targetTagName?.toUpperCase() === 'INPUT' || input.targetTagName?.toUpperCase() === 'TEXTAREA' ||
    input.screen !== 'play'
  ) return null

  const codeDigit = /^(?:Digit|Numpad)([1-4])$/.exec(input.code)?.[1]
  const keyDigit = /^[1-4]$/.exec(input.key)?.[0]
  const digit = codeDigit ?? keyDigit
  if (digit && !input.hasAnswered) return { type: 'answer', choice: Number(digit) - 1 }

  if (input.code === 'KeyR' || input.key.toLowerCase() === 'r') return { type: 'replay' }
  if (input.hasAnswered && (input.code === 'Enter' || input.key === 'Enter' || input.code === 'Space' || input.key === ' ' || input.key === 'Spacebar')) {
    return { type: 'next' }
  }
  return null
}