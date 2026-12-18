import { useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { Hero } from '@/components/sections/Hero'
import { About } from '@/components/sections/About'
import { Projects } from '@/components/sections/Projects'
import { Skills } from '@/components/sections/Skills'
import { Contact } from '@/components/sections/Contact'
import { SkyTile } from '@/components/sky/SkyTile'
import { useSEO } from '@/hooks/useSEO'
import { useStructuredData } from '@/hooks/useStructuredData'
import { useLenis } from '@/components/providers/LenisProvider'
import { useLocale } from '@/hooks/useLocale'
import { BASE_URL } from '@/lib/constants'

export function Home() {
  const { t } = useTranslation()
  const locale = useLocale()
  const location = useLocation()
  const { lenis } = useLenis()

  useLayoutEffect(() => {
    const scrollTo = (location.state as { scrollTo?: string } | null)?.scrollTo
    if (scrollTo) {
      const el = document.getElementById(scrollTo)
      if (!el) return
      if (lenis) {
        // Through Lenis, so a scroll that is still easing out cannot undo it.
        // Measure first: Lenis still holds the previous page's height.
        lenis.resize()
        lenis.scrollTo(el, { immediate: true, force: true })
      } else {
        el.scrollIntoView({ behavior: 'instant' })
      }
    }
  }, [location.state, lenis])

  useSEO({
    title: t('seo.home.title'),
    description: t('seo.home.description'),
    url: `${BASE_URL}/${locale}`,
    locale,
  })

  useStructuredData([
    {
      '@type': 'Person',
      name: 'Miles Zeilstra',
      jobTitle: 'Creative Developer',
      url: `${BASE_URL}/${locale}`,
    },
    {
      '@type': 'WebSite',
      name: 'Miles Zeilstra Portfolio',
      url: `${BASE_URL}/${locale}`,
      inLanguage: locale,
    },
  ])

  return (
    // Tiles with a narrow paper seam, as on AERTX: the sky under the work, a
    // flat pale tile for the about text, sky again, and the dark closing tile.
    <div className="bg-paper flex flex-col gap-3">
      <SkyTile variant="day">
        <Hero />
        <Projects />
      </SkyTile>
      <About />
      <SkyTile variant="day">
        <Skills />
      </SkyTile>
      <Contact />
    </div>
  )
}
