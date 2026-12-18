import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { m } from 'motion/react'
import type { Project } from '@/data/projects'
import { DURATION_FAST, EASE_DEFAULT, SPRING_SOFT } from '@/lib/animation'
import { useLocalePath } from '@/hooks/useLocalePath'
import { Tag } from './Tag'

interface ProjectCardProps {
  project: Project
  /** A lead card shows the whole 16:10 screenshot instead of a 16:9 crop */
  lead?: boolean
}

export function ProjectCard({ project, lead = false }: ProjectCardProps) {
  const { t } = useTranslation()
  const localePath = useLocalePath()

  return (
    <m.div className="h-full" whileHover={{ y: -8 }} transition={SPRING_SOFT}>
      <Link
        to={localePath(`/projects/${project.slug}`)}
        className="group border-line bg-surface shadow-card flex h-full flex-col overflow-hidden rounded-2xl border"
      >
        <div
          className={`bg-subtle overflow-hidden ${lead ? 'aspect-[16/10]' : 'aspect-video'}`}
        >
          <m.img
            src={project.thumbnail}
            alt={project.title}
            loading={lead ? 'eager' : 'lazy'}
            // Screenshots: keep the top (the site's own header) in view
            className="h-full w-full origin-top object-cover object-top"
            whileHover={{ scale: 1.05 }}
            transition={{ duration: DURATION_FAST, ease: EASE_DEFAULT }}
          />
        </div>
        <div className="flex flex-1 flex-col p-6">
          <h3 className="text-ink text-xl font-semibold">{project.title}</h3>
          <p className="text-ink-muted mt-2 flex-1">{project.description}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {project.tags.map((tag) => (
              <Tag key={tag}>{tag}</Tag>
            ))}
          </div>
          <span className="text-ink-muted mt-4 inline-flex items-center gap-1 text-sm md:hidden">
            {t('projects.viewProject')}
            <svg
              className="h-4 w-4 transition-transform group-hover:translate-x-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </span>
        </div>
      </Link>
    </m.div>
  )
}
