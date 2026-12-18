import { useTranslation } from 'react-i18next'
import { useTranslatedProjects } from '@/hooks/useTranslatedProjects'
import { ProjectCard } from '@/components/ui/ProjectCard'
import { StaggerContainer, StaggerItem } from '@/components/animation'

// Sits straight under the hero heading, so it has no visible heading of its own.
// The two live client sites lead as a row of two; the rest follow in threes.
export function Projects() {
  const { t } = useTranslation()
  const projects = useTranslatedProjects()

  return (
    <section id="projects" className="px-6 pt-2 pb-24">
      <div className="mx-auto max-w-6xl">
        <h2 className="sr-only">{t('projects.heading')}</h2>
        <StaggerContainer
          className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-6"
          staggerDelay={0.15}
          delayChildren={0.2}
        >
          {projects.map((project, i) => (
            <StaggerItem
              key={project.slug}
              className={
                i < 2 ? 'h-full lg:col-span-3' : 'h-full lg:col-span-2'
              }
            >
              <ProjectCard project={project} lead={i < 2} />
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>
    </section>
  )
}
