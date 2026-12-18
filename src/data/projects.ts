interface ProjectBase {
  slug: string
  title: string
  thumbnail: string
  images?: string[]
  tags: string[]
  liveUrl?: string
  githubUrl?: string
}

export interface Project extends ProjectBase {
  description: string
  metaDescription: string
  context: string
  role: string
  process: string[]
  result: string
}

export const projectsBase: ProjectBase[] = [
  {
    slug: 'firepro',
    title: 'FirePro Benelux',
    thumbnail: '/images/firepro.webp',
    images: [
      '/images/firepro-2.webp',
      '/images/firepro-3.webp',
      '/images/firepro-4.webp',
    ],
    tags: [
      'Next.js',
      'TypeScript',
      'Tailwind CSS',
      'Payload CMS',
      'Client Project',
    ],
    liveUrl: 'https://firepro.nl',
  },
  {
    slug: 'evers-vgo',
    title: 'Evers & Evers',
    thumbnail: '/images/evers-vgo.webp',
    images: [
      '/images/evers-vgo-2.webp',
      '/images/evers-vgo-3.webp',
      '/images/evers-vgo-4.webp',
      '/images/evers-vgo-5.webp',
      '/images/evers-vgo-6.webp',
    ],
    tags: [
      'Next.js',
      'TypeScript',
      'Tailwind CSS',
      'Sanity CMS',
      'Client Project',
    ],
    liveUrl: 'https://evers-vgo.nl',
  },
  {
    slug: 'draftgap',
    title: 'DraftGap',
    thumbnail: '/images/draftgap.webp',
    images: [
      '/images/draftgap-2.webp',
      '/images/draftgap-3.webp',
      '/images/draftgap-4.webp',
      '/images/draftgap-5.webp',
    ],
    tags: ['Next.js', 'TypeScript', 'Tailwind CSS', 'React'],
    liveUrl: 'https://www.draftgap.gg/',
    githubUrl: 'https://github.com/AirMile/lol-pool-optimizer',
  },
  {
    slug: 'impakt',
    title: 'Impakt',
    thumbnail: '/images/impakt.webp',
    images: [
      '/images/impakt-2.webp',
      '/images/impakt-3.webp',
      '/images/impakt-4.webp',
      '/images/impakt-5.webp',
    ],
    tags: ['React Native', 'Expo', 'JavaScript', 'Laravel', 'Team Project'],
    githubUrl: 'https://github.com/AirMile/impakt',
  },
  {
    slug: 'natuurmoment',
    title: 'NatuurMoment',
    thumbnail: '/images/natuurmoment.webp',
    images: [
      '/images/natuurmoment-2.webp',
      '/images/natuurmoment-3.webp',
      '/images/natuurmoment-5.webp',
      '/images/natuurmoment-6.webp',
      '/images/natuurmoment-7.webp',
      '/images/natuurmoment-8.webp',
    ],
    tags: ['Laravel', 'Tailwind CSS', 'Figma', 'Team Project'],
    githubUrl: 'https://github.com/HenkHR/NatuurMoment',
  },
  {
    slug: 'sonarpoppy',
    title: 'SonarPoppy',
    thumbnail: '/images/sonarpoppy.webp',
    images: ['/images/sonarpoppy-2.webp'],
    tags: ['Node.js', 'Express', 'MongoDB', 'REST API', 'Algorithm'],
    githubUrl: 'https://github.com/Shav0nne/sonarpoppy',
  },
  {
    slug: 'getcooked',
    title: 'GetCooked',
    thumbnail: '/images/getcooked.webp',
    images: [
      '/images/getcooked-2.webp',
      '/images/getcooked-3.webp',
      '/images/getcooked-4.webp',
    ],
    tags: ['Laravel', 'PHP', 'Full Stack'],
    githubUrl: 'https://github.com/AirMile/getcooked',
  },
]
