export type IdleResetController = {
  setEnabled: (enabled: boolean) => void
  stop: () => void
}

type IdleResetTarget = Pick<Window, 'addEventListener' | 'removeEventListener' | 'setInterval' | 'clearInterval'>

export function createIdleResetController(
  target: IdleResetTarget,
  timeoutMs: number,
  onExpire: () => void,
  onRemaining: (seconds: number | null) => void,
  now: () => number = Date.now,
): IdleResetController {
  let enabled = true
  let active = true
  let deadline = now() + timeoutMs
  let interval: number | null = null

  const removeListeners = () => {
    target.removeEventListener('mousemove', onActivity)
    target.removeEventListener('click', onActivity)
    target.removeEventListener('keydown', onActivity)
  }

  const stopInterval = () => {
    if (interval !== null) target.clearInterval(interval)
    interval = null
  }

  const finish = () => {
    if (!active) return
    active = false
    stopInterval()
    removeListeners()
    onRemaining(null)
    onExpire()
  }

  const tick = () => {
    if (!active || !enabled) return
    const milliseconds = Math.max(0, deadline - now())
    onRemaining(Math.ceil(milliseconds / 1000))
    if (milliseconds === 0) finish()
  }

  const resetDeadline = () => {
    deadline = now() + timeoutMs
    onRemaining(Math.ceil(timeoutMs / 1000))
  }

  function onActivity() {
    if (active && enabled) resetDeadline()
  }

  const startInterval = () => {
    if (interval === null) interval = target.setInterval(tick, 250)
  }

  target.addEventListener('mousemove', onActivity)
  target.addEventListener('click', onActivity)
  target.addEventListener('keydown', onActivity)
  onRemaining(Math.ceil(timeoutMs / 1000))
  startInterval()

  return {
    setEnabled(nextEnabled) {
      if (!active || enabled === nextEnabled) return
      enabled = nextEnabled
      if (enabled) {
        resetDeadline()
        startInterval()
      } else {
        stopInterval()
        onRemaining(null)
      }
    },
    stop() {
      if (!active) return
      active = false
      stopInterval()
      removeListeners()
      onRemaining(null)
    },
  }
}