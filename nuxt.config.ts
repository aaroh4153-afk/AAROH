// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from 'node:url'

const renderStaticSite = process.env.RENDER_STATIC_SITE === 'true'

export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  css: [
    '@astryxdesign/core/reset.css',
    '@astryxdesign/core/astryx.css',
    '~/assets/css/main.css',
    '~/assets/css/dashboard.css',
  ],
  devtools: { enabled: false },

  // Flat component names keep the studio primitives readable: <DashShell>, <StatCard>.
  components: [{ path: '~/components', pathPrefix: false }],
  vite: {
    resolve: {
      dedupe: ['@firebase/app', '@firebase/auth'],
    },
  },

  runtimeConfig: {
    // Private: only the Nitro server can read the database connection string.
    // Deliberately empty so the value is never baked into the build output; it is
    // read at runtime from the NUXT_DATABASE_URL / DATABASE_URL environment.
    databaseUrl: '',
    firebaseServiceAccountJson: '',
    firebaseAuthBaseUrl: '',
    studioAdminEmail: '',
    // Dashboard owner login (email + password). Supplied at runtime by
    // NUXT_STUDIO_EMAIL / NUXT_STUDIO_PASSWORD / NUXT_STUDIO_SESSION_SECRET.
    studioEmail: '',
    studioPassword: '',
    studioSessionSecret: '',
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPassword: '',
    smtpFrom: '',
    public: {
      // Set this to the live domain before launch. Used for canonical, Open Graph and structured data.
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://aaroh.in',
      firebaseApiKey: process.env.NUXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAC4rn9alNVXDFkbNGCM4vgBD_-aEuMae8',
      firebaseAuthDomain: process.env.NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'aaroh-d9cdb.firebaseapp.com',
      firebaseProjectId: process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID || 'aaroh-d9cdb',
      firebaseAppId:
        process.env.NUXT_PUBLIC_FIREBASE_APP_ID || '1:808175931485:web:b56a87cb212b1d8ecbbdb4',
      firebaseMessagingSenderId:
        process.env.NUXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '808175931485',
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#1E40FF' },
        {
          name: 'google-site-verification',
          content: 'AwZ-n6WcgjpeDOmSQeaEehVHLsgUTNGj8tVAdoCEYUM',
        },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Bricolage+Grotesque:opsz,wght@12..96,200..800&family=Outfit:wght@100..900&family=Playfair+Display:ital,wght@0,400..900;1,400..900&display=swap',
        },
      ],
      script: [
        {
          innerHTML: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`,
        },
        {
          src: 'https://www.googletagmanager.com/gtm.js?id=GTM-T2LRCJGW',
          async: true,
        },
        {
          src: 'https://cloud.umami.is/script.js',
          defer: true,
          'data-website-id': 'bfc7238c-04f8-4847-a4ac-52237d792eec',
        },
      ],
      noscript: [
        {
          innerHTML:
            '<iframe src="https://www.googletagmanager.com/ns.html?id=GTM-T2LRCJGW" height="0" width="0" style="display:none;visibility:hidden"></iframe>',
        },
      ],
    },
  },

  routeRules: {
    '/**': {
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      },
    },
  },

  // Pages read live catalogue and order data, so render them on the server
  // instead of baking a snapshot into the build.
  nitro: {
    // The Cloudflare build resolves `jimp` to its browser stub, which has no
    // exports. Point it at the real ESM build so image compression still works.
    alias: {
      jimp: fileURLToPath(new URL('./node_modules/jimp/dist/esm/index.js', import.meta.url)),
    },
    // `pg` optionally loads its native binding through a plain require(); the
    // Cloudflare build cannot resolve that module and refuses externals.
    // The native binding is never used on Workers, so stub it out.
    rollupConfig: {
      plugins: [
        {
          name: 'aaroh-stub-pg-native',
          resolveId(id: string) {
            return id === 'pg-native' ? '\0pg-native' : null
          },
          load(id: string) {
            return id === '\0pg-native' ? 'export default {}' : null
          },
        },
      ],
    },
    prerender: renderStaticSite
      ? {
          crawlLinks: true,
          routes: ['/'],
          ignore: ['/account', '/dashboard', '/api'],
        }
      : { crawlLinks: false, routes: [] },
  },
})
