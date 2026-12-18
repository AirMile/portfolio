import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@/lib/constants'
import type { Locale } from '@/lib/constants'

// Shown in this order: Dutch on the left, English on the right
const SWITCH_ORDER: readonly Locale[] = ['nl', 'en']

function getLocaleFromPath(pathname: string): Locale | null {
  const segment = pathname.split('/')[1]
  if (segment && (SUPPORTED_LOCALES as readonly string[]).includes(segment)) {
    return segment as Locale
  }
  return null
}

// The only fixed control on the site: one page with five sections needs no
// menu. It sits outside the routes, so it reads the locale from the path.
export function LanguageSwitch() {
  const { t } = useTranslation()
  const location = useLocation()

  const locale = getLocaleFromPath(location.pathname) ?? DEFAULT_LOCALE

  return (
    <nav
      aria-label={t('nav.switchLanguage')}
      className="glass-haze text-ink fixed top-4 right-4 z-40 flex h-11 items-center gap-0.5 rounded-full p-1 text-xs font-semibold tracking-wide uppercase"
    >
      {/* Both languages, the current one marked: it shows where you are.
          No state on the links: a stale scrollTo would jump to that section */}
      {SWITCH_ORDER.map((l) => (
        <Link
          key={l}
          to={location.pathname.replace(`/${locale}`, `/${l}`)}
          replace
          lang={l}
          aria-current={l === locale ? 'true' : undefined}
          className={`flex h-full items-center rounded-full px-3 ${l === locale ? 'bg-primary text-primary-ink' : ''}`}
        >
          {l}
        </Link>
      ))}
    </nav>
  )
}
