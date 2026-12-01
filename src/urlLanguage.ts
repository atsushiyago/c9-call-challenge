export type Language = 'en' | 'jp'
export type AppView = 'game' | 'leaderboard'
export type UrlAppState = { language: Language; view: AppView }

type UrlLanguageTarget = Pick<Window, 'location' | 'addEventListener' | 'removeEventListener'>

function parseUrl(url: string | URL) {
  return new URL(url, 'http://localhost')
}

function getQueryValue(parsedUrl: URL, name: string): string | undefined {
  for (const [key, value] of parsedUrl.searchParams) {
    if (key.toLowerCase() === name) return value.toLowerCase()
  }
  return undefined
}

function setQueryValue(parsedUrl: URL, name: string, value: string): void {
  for (const key of [...parsedUrl.searchParams.keys()]) {
    if (key.toLowerCase() === name) parsedUrl.searchParams.delete(key)
  }
  parsedUrl.searchParams.set(name, value)
}

export function getLanguageFromUrl(url: string | URL): Language {
  const parsedUrl = parseUrl(url)
  const hashLanguage = parsedUrl.hash.slice(1).toLowerCase()
  if (hashLanguage === 'jp' || hashLanguage === 'en') return hashLanguage

  return getQueryValue(parsedUrl, 'lang') === 'jp' ? 'jp' : 'en'
}

export function getViewFromUrl(url: string | URL): AppView {
  const parsedUrl = parseUrl(url)
  return parsedUrl.hash.slice(1).toLowerCase() === 'leaderboard' || getQueryValue(parsedUrl, 'view') === 'leaderboard'
    ? 'leaderboard'
    : 'game'
}

export function getAppStateFromUrl(url: string | URL): UrlAppState {
  return { language: getLanguageFromUrl(url), view: getViewFromUrl(url) }
}

export function createLanguageHashUrl(currentUrl: string | URL, language: Language): string {
  const parsedUrl = parseUrl(currentUrl)
  parsedUrl.hash = language
  return `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`
}

export function createLanguageUrl(currentUrl: string | URL, language: Language): string {
  const parsedUrl = parseUrl(currentUrl)
  if (getViewFromUrl(parsedUrl) === 'leaderboard' && parsedUrl.hash.slice(1).toLowerCase() === 'leaderboard') {
    setQueryValue(parsedUrl, 'lang', language)
    parsedUrl.hash = 'leaderboard'
    return `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`
  }
  return createLanguageHashUrl(parsedUrl, language)
}

export function createLeaderboardUrl(currentUrl: string | URL, language: Language): string {
  const parsedUrl = parseUrl(currentUrl)
  setQueryValue(parsedUrl, 'lang', language)
  parsedUrl.hash = 'leaderboard'
  return `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`
}

export function subscribeToUrlLanguageChanges(target: UrlLanguageTarget, onChange: (language: Language) => void) {
  return subscribeToUrlStateChanges(target, state => onChange(state.language))
}

export function subscribeToUrlStateChanges(target: UrlLanguageTarget, onChange: (state: UrlAppState) => void) {
  const syncState = () => onChange(getAppStateFromUrl(target.location.href))
  target.addEventListener('hashchange', syncState)
  target.addEventListener('popstate', syncState)

  return () => {
    target.removeEventListener('hashchange', syncState)
    target.removeEventListener('popstate', syncState)
  }
}