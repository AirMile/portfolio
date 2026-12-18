// Site
export const BASE_URL = 'https://mileszeilstra.nl'
export const DEFAULT_OG_IMAGE = `${BASE_URL}/og-image.png`

// Contact
export const CONTACT_EMAIL = 'zeilstramiles@gmail.com'

// i18n
export const SUPPORTED_LOCALES = ['en', 'nl'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'en'
