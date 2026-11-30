export type Language = 'en' | 'jp'

type UrlLanguageTarget = Pick<Window, 'location' | 'addEventListener' | 'removeEventListener'>

function parseUrl(url: string | URL) {
  return new URL(url, 'http://localhost')
}

export function getLanguageFromUrl(url: string | URL): Language {
  const parsedUrl = parseUrl(url)
  const hashLanguage = parsedUrl.hash.slice(1).toLowerCase()
  if (hashLanguage === 'jp' || hashLanguage === 'en') return hashLanguage

  return parsedUrl.searchParams.get('lang')?.toLowerCase() === 'jp' ? 'jp' : 'en'
}

export function createLanguageHashUrl(currentUrl: string | URL, language: Language): string {
  const parsedUrl = parseUrl(currentUrl)
  parsedUrl.hash = language
  return `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`
}

export function subscribeToUrlLanguageChanges(target: UrlLanguageTarget, onChange: (language: Language) => void) {
  const syncLanguage = () => onChange(getLanguageFromUrl(target.location.href))
  target.addEventListener('hashchange', syncLanguage)
  target.addEventListener('popstate', syncLanguage)

  return () => {
    target.removeEventListener('hashchange', syncLanguage)
    target.removeEventListener('popstate', syncLanguage)
  }
}