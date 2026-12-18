import { useTranslation } from 'react-i18next'

// Only a compact heading: the projects follow straight below it and are
// the first screen.
export function Hero() {
  const { t } = useTranslation()

  return (
    <section id="hero" className="px-6 pt-28 pb-2 md:pt-36">
      <div className="motion-safe:animate-hero-in mx-auto max-w-6xl">
        <h1 className="text-ink text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
          Miles Zeilstra
        </h1>
        <p className="text-ink-muted mt-4 max-w-xl text-lg sm:text-2xl">
          {t('hero.intro')}
        </p>
      </div>
    </section>
  )
}
