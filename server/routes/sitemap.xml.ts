import { loadProducts } from '../utils/store'

const STATIC_PAGES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/shop', changefreq: 'daily', priority: '0.9' },
  { path: '/zpass', changefreq: 'monthly', priority: '0.8' },
  { path: '/story', changefreq: 'monthly', priority: '0.6' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
]

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function isoDay(value: string | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10)
}

export default defineEventHandler(async (event) => {
  // Absolute URLs must live on the host that actually serves this app, otherwise
  // Search Console rejects the sitemap with "URL not allowed".
  const requestUrl = getRequestURL(event)
  const origin = requestUrl.origin

  let products: { id: string; createdAt?: string }[] = []
  try {
    products = await loadProducts()
  } catch (error) {
    console.error('[aaroh/sitemap] Could not load products, serving static pages only.', error)
  }

  const urls: string[] = []

  for (const page of STATIC_PAGES) {
    urls.push(
      [
        '  <url>',
        `    <loc>${escapeXml(origin + page.path)}</loc>`,
        `    <changefreq>${page.changefreq}</changefreq>`,
        `    <priority>${page.priority}</priority>`,
        '  </url>',
      ].join('\n'),
    )
  }

  const seen = new Set<string>()
  for (const product of products) {
    if (!product?.id || seen.has(product.id)) continue
    seen.add(product.id)
    const lastmod = isoDay(product.createdAt)
    urls.push(
      [
        '  <url>',
        `    <loc>${escapeXml(`${origin}/product/${encodeURIComponent(product.id)}`)}</loc>`,
        ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
        '    <changefreq>weekly</changefreq>',
        '    <priority>0.8</priority>',
        '  </url>',
      ].join('\n'),
    )
  }

  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=0, s-maxage=3600')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
})
