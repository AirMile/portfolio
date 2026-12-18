import { useEffect, useLayoutEffect, useRef } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useParams,
  Navigate,
  Outlet,
} from 'react-router-dom'
import { MotionConfig, LazyMotion, domAnimation } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { LenisProvider, useLenis } from '@/components/providers/LenisProvider'
import { ScrollToTop } from '@/components/ui/ScrollToTop'
import { LanguageSwitch } from '@/components/ui/LanguageSwitch'
import { EdgeHaze } from '@/components/sky/EdgeHaze'
import { ScrollState } from '@/components/sky/ScrollState'
import { PageTransition } from '@/components/animation/PageTransition'
import { LanguageRedirect } from '@/components/routing/LanguageRedirect'
import { Home } from '@/pages/Home'
import { ProjectDetail } from '@/pages/ProjectDetail'
import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from '@/lib/constants'

function LocaleLayout() {
  const { locale } = useParams<{ locale: string }>()
  const { i18n } = useTranslation()

  const isValid =
    locale && (SUPPORTED_LOCALES as readonly string[]).includes(locale)

  useEffect(() => {
    if (isValid && i18n.language !== locale) {
      i18n.changeLanguage(locale)
    }
    if (isValid) {
      document.documentElement.lang = locale!
    }
  }, [locale, i18n, isValid])

  if (!isValid) {
    return <Navigate to={`/${DEFAULT_LOCALE}`} replace />
  }

  return <Outlet />
}

function stripLocale(path: string): string {
  const segments = path.split('/')
  if (
    segments[1] &&
    (SUPPORTED_LOCALES as readonly string[]).includes(segments[1])
  ) {
    return '/' + segments.slice(2).join('/')
  }
  return path
}

function PageRoutes() {
  const location = useLocation()
  const { lenis } = useLenis()

  // Locale-only changes keep the same page, so they share one key.
  const strippedPath = stripLocale(location.pathname)
  const initialPathRef = useRef(strippedPath)
  const handledPathRef = useRef(strippedPath)
  const isInitialLoad = initialPathRef.current === strippedPath

  // Start a new page at the top, before the browser paints it.
  useLayoutEffect(() => {
    if (handledPathRef.current === strippedPath) return
    handledPathRef.current = strippedPath
    initialPathRef.current = ''

    const scrollTo = (location.state as { scrollTo?: string } | null)?.scrollTo
    // Skip when the target page handles scrolling itself
    if (scrollTo || location.hash) return
    if (lenis) {
      lenis.scrollTo(0, { immediate: true })
    } else {
      window.scrollTo(0, 0)
    }
  }, [strippedPath, location.state, location.hash, lenis])

  return (
    <Routes location={location} key={strippedPath}>
      <Route path="/" element={<LanguageRedirect />} />
      <Route path="/:locale" element={<LocaleLayout />}>
        <Route
          index
          element={
            <PageTransition skipInitial={isInitialLoad}>
              <Home />
            </PageTransition>
          }
        />
        <Route
          path="projects/:slug"
          element={
            <PageTransition skipInitial={isInitialLoad}>
              <ProjectDetail />
            </PageTransition>
          }
        />
      </Route>
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={domAnimation}>
          <LenisProvider>
            <div className="bg-paper text-ink min-h-screen">
              <ScrollState />
              <EdgeHaze />
              <LanguageSwitch />
              <main className="relative min-h-screen">
                <PageRoutes />
              </main>
              <ScrollToTop />
            </div>
          </LenisProvider>
        </LazyMotion>
      </MotionConfig>
      <Analytics />
      <SpeedInsights />
    </BrowserRouter>
  )
}

export default App
