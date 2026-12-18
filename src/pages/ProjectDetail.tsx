import { SkyTile } from '@/components/sky/SkyTile'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useTranslatedProjects } from '@/hooks/useTranslatedProjects'
import { useLocalePath } from '@/hooks/useLocalePath'
import { useLocale } from '@/hooks/useLocale'
import { Button } from '@/components/ui/Button'
import { Tag } from '@/components/ui/Tag'
import { ImageLightbox } from '@/components/ui/ImageLightbox'
import { useSEO } from '@/hooks/useSEO'
import { useStructuredData } from '@/hooks/useStructuredData'
import { useImageLightbox } from '@/hooks/useImageLightbox'
import { BASE_URL } from '@/lib/constants'

export function ProjectDetail() {
  const { slug } = useParams<{ slug: string }>()
  const { t } = useTranslation()
  const projects = useTranslatedProjects()
  const localePath = useLocalePath()
  const locale = useLocale()
  const project = projects.find((p) => p.slug === slug)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [imageError, setImageError] = useState(false)

  const allImages = project
    ? [project.thumbnail, ...(project.images || [])]
    : []

  const lightbox = useImageLightbox(allImages)

  useSEO(
    project
      ? {
          title: `${project.title} | Miles Zeilstra`,
          description: project.metaDescription,
          url: `${BASE_URL}/${locale}/projects/${project.slug}`,
          image: `${BASE_URL}${project.thumbnail}`,
          type: 'article',
          locale,
        }
      : {
          title: t('seo.notFound.title'),
          description: t('seo.notFound.description'),
          locale,
        }
  )

  useStructuredData(
    project
      ? {
          '@type': 'CreativeWork',
          name: project.title,
          description: project.metaDescription,
          url: `${BASE_URL}/${locale}/projects/${project.slug}`,
          image: `${BASE_URL}${project.thumbnail}`,
          keywords: project.tags,
          inLanguage: locale,
          author: {
            '@type': 'Person',
            name: 'Miles Zeilstra',
          },
        }
      : {
          '@type': 'WebSite',
          name: 'Miles Zeilstra Portfolio',
          url: `${BASE_URL}/${locale}`,
          inLanguage: locale,
        }
  )

  if (!project) {
    return (
      <SkyTile
        variant="horizon"
        className="flex min-h-dvh items-center justify-center px-6"
      >
        <div className="text-center">
          <h1 className="text-ink text-4xl font-semibold tracking-tight">
            {t('projectDetail.notFound')}
          </h1>
          <p className="text-ink-muted mt-4">
            {t('projectDetail.notFoundDescription')}
          </p>
          <Button to={localePath('/')} className="mt-8">
            {t('projectDetail.backToHome')}
          </Button>
        </div>
      </SkyTile>
    )
  }

  return (
    <SkyTile variant="horizon">
      <article className="min-h-dvh px-6 pt-24 pb-24">
        <div className="mx-auto max-w-4xl">
          <header>
            <h1 className="text-ink text-4xl font-semibold tracking-tight md:text-5xl lg:text-6xl">
              {project.title}
            </h1>
            <div className="mt-4 flex flex-wrap gap-2">
              {project.tags.map((tag) => (
                <Tag key={tag} glass>
                  {tag}
                </Tag>
              ))}
            </div>
          </header>

          {/* Hero image, in a glass frame */}
          <div className="glass-frost mt-10 rounded-[1.75rem] p-2 sm:p-3">
            <div
              className="bg-subtle relative aspect-video cursor-zoom-in overflow-hidden rounded-2xl"
              role="button"
              tabIndex={0}
              aria-label={t('projectDetail.viewAllImages', {
                count: allImages.length,
              })}
              onClick={() => !imageError && lightbox.open(0)}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !imageError) {
                  e.preventDefault()
                  lightbox.open(0)
                }
              }}
            >
              {!imageLoaded && !imageError && (
                <div className="bg-soft absolute inset-0 animate-pulse" />
              )}
              {imageError ? (
                <div className="flex h-full items-center justify-center">
                  <span className="text-ink-muted">
                    {t('projectDetail.imageUnavailable')}
                  </span>
                </div>
              ) : (
                <img
                  src={project.thumbnail}
                  alt={t('projectDetail.screenshotAlt', {
                    title: project.title,
                  })}
                  className={`h-full w-full object-cover transition-opacity duration-200 ${
                    imageLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                  fetchPriority="high"
                  decoding="async"
                  onLoad={() => setImageLoaded(true)}
                  onError={() => setImageError(true)}
                />
              )}
            </div>
          </div>

          <ImageLightbox
            images={allImages}
            index={lightbox.lightboxIndex}
            title={project.title}
            onClose={lightbox.close}
            onNext={lightbox.next}
            onPrev={lightbox.prev}
            hasNext={lightbox.hasNext}
            hasPrev={lightbox.hasPrev}
          />

          <div className="mt-6 space-y-8">
            {/* View all images button */}
            {project.images && project.images.length > 0 && (
              <button
                onClick={() => lightbox.open(0)}
                className="text-ink-muted hover:text-ink flex cursor-pointer items-center gap-2 rounded-md text-sm transition-colors"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                {t('projectDetail.viewAllImages', { count: allImages.length })}
              </button>
            )}

            <div className="glass-haze space-y-10 rounded-3xl p-6 md:p-10">
              <section>
                <h2 className="text-ink text-2xl font-semibold">
                  {t('projectDetail.context')}
                </h2>
                <p className="text-ink mt-4 leading-relaxed">
                  {project.context}
                </p>
              </section>

              <section>
                <h2 className="text-ink text-2xl font-semibold">
                  {t('projectDetail.role')}
                </h2>
                <p className="text-ink mt-4 leading-relaxed">{project.role}</p>
              </section>

              <section>
                <h2 className="text-ink text-2xl font-semibold">
                  {t('projectDetail.process')}
                </h2>
                <ul className="mt-4 space-y-3">
                  {project.process.map((step, index) => (
                    <li key={`step-${index}`} className="text-ink flex gap-4">
                      <span className="text-ink-muted font-medium">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      {step}
                    </li>
                  ))}
                </ul>
              </section>

              <section>
                <h2 className="text-ink text-2xl font-semibold">
                  {t('projectDetail.result')}
                </h2>
                <p className="text-ink mt-4 leading-relaxed">
                  {project.result}
                </p>
              </section>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <Button
                to={localePath('/')}
                state={{ scrollTo: 'projects' }}
                variant="secondary"
              >
                <span className="mr-2">←</span>
                {t('projectDetail.backToProjects')}
              </Button>
              <div className="flex flex-wrap items-center gap-4">
                {project.liveUrl && (
                  <Button href={project.liveUrl} variant="secondary">
                    {t('projectDetail.viewLive')}
                  </Button>
                )}
                {project.githubUrl && (
                  <a
                    href={project.githubUrl}
                    className="border-control bg-surface text-ink hover:bg-soft inline-flex items-center justify-center rounded-lg border p-3 transition-colors"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t('projectDetail.viewOnGitHub')}
                  >
                    <svg
                      className="h-5 w-5"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                    </svg>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </article>
    </SkyTile>
  )
}
