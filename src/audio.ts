type Cue = 'footstep' | 'tick' | 'countdownStart' | 'timeout' | 'correct' | 'incorrect'

let context: AudioContext | undefined

export function playCue(cue: Cue, muted: boolean) {
  if (muted) return
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
    const now = context.currentTime
    const notes = cue === 'correct' ? [520, 780]
      : cue === 'incorrect' ? [240, 160]
        : cue === 'timeout' ? [240, 160]
          : [cue === 'tick' ? 660 : cue === 'countdownStart' ? 880 : 110]
    const duration = cue === 'countdownStart' ? 0.45 : cue === 'timeout' ? 0.38 : 0.14
    const spacing = cue === 'timeout' ? 0.16 : 0.12
    notes.forEach((frequency, index) => {
      const start = now + index * spacing
      const oscillator = context!.createOscillator()
      const gain = context!.createGain()
      oscillator.type = cue === 'footstep' ? 'triangle' : 'sine'
      oscillator.frequency.setValueAtTime(frequency, start)
      if (cue === 'footstep') oscillator.frequency.exponentialRampToValueAtTime(55, start + 0.1)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.5, start + (cue === 'countdownStart' || cue === 'timeout' ? 0.025 : 0.01))
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      oscillator.connect(gain).connect(context!.destination)
      oscillator.start(start)
      oscillator.stop(start + duration + 0.01)
    })
  } catch {
    // Audio is optional when the browser does not support Web Audio.
  }
}