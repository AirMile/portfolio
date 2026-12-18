import { useTranslation } from 'react-i18next'
import { FadeIn, StaggerContainer, StaggerItem } from '@/components/animation'

const SKILL_KEYS = ['ux', 'frontend', 'ideaToProduct', 'fullstack'] as const

export function Skills() {
  const { t } = useTranslation()

  return (
    <section
      id="skills"
      className="flex items-center justify-center px-6 py-24 md:py-32"
    >
      <div className="w-full max-w-4xl">
        <FadeIn>
          <h2 className="text-ink text-3xl font-semibold tracking-tight md:text-4xl">
            {t('skills.heading')}
          </h2>
        </FadeIn>
        <StaggerContainer
          className="mt-12 grid gap-5 md:grid-cols-2"
          staggerDelay={0.1}
          delayChildren={0.15}
        >
          {SKILL_KEYS.map((key) => (
            <StaggerItem
              key={key}
              className="glass-frost rounded-2xl p-6 md:p-8"
            >
              <h3 className="text-ink-muted mb-3 text-sm font-medium tracking-wider uppercase">
                {t(`skills.${key}.title`)}
              </h3>
              <p className="text-ink text-base leading-relaxed">
                {t(`skills.${key}.description`)}
              </p>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>
    </section>
  )
}
