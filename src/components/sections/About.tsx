import { useTranslation } from 'react-i18next'
import { FadeIn } from '@/components/animation'

// A flat, pale tile between the two skies, as the "why" section on AERTX:
// a large heading over a split of photo and text.
export function About() {
  const { t } = useTranslation()

  return (
    <section id="about" className="bg-mist px-6 py-24 md:py-32">
      <div className="mx-auto max-w-5xl">
        <FadeIn>
          <h2 className="text-ink text-3xl font-semibold tracking-tight sm:text-5xl">
            {t('about.heading')}
          </h2>
        </FadeIn>
        <div className="mt-12 grid gap-10 md:mt-16 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16">
          <FadeIn delay={0.1}>
            <img
              src="/images/profile.webp"
              alt={t('about.profileAlt')}
              loading="lazy"
              width={1000}
              height={1000}
              className="aspect-[4/5] w-full max-w-xs rounded-3xl object-cover object-top md:max-w-none"
            />
          </FadeIn>
          <FadeIn delay={0.2}>
            <p className="text-ink text-lg text-pretty sm:text-xl">
              {t('about.paragraph1')}
            </p>
            <p className="text-ink-muted mt-6 text-pretty">
              {t('about.paragraph2')}
            </p>
            <p className="text-ink-muted mt-4 text-pretty">
              {t('about.paragraph3')}
            </p>
          </FadeIn>
        </div>
      </div>
    </section>
  )
}
