import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const read = (path: string): string =>
  readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

const SITE = 'https://niniexambuddy.vercel.app'
const VERIFICATION = 'EHeEYOaNCqfxAgkbBnStHbARxWeRCPbBlP1v8qzHavc'

describe('SEO and AI discovery metadata', () => {
  const html = read('index.html')

  it('keeps crawl, canonical and social metadata complete and concise', () => {
    assert.match(html, /<html lang="hi-Latn" dir="ltr">/)
    assert.match(html, new RegExp(`<title>NiNiExamBuddy: Hinglish AI Study Buddy &amp; Exam Prep</title>`))
    const title = html.match(/<title>(.*?)<\/title>/s)?.[1] ?? ''
    assert.ok(title.length >= 30 && title.length <= 60, `title length ${title.length}`)
    assert.match(html, new RegExp(`<meta name="google-site-verification" content="${VERIFICATION}" />`))
    assert.match(html, new RegExp(`<link rel="canonical" href="${SITE}/" />`))
    assert.match(html, /<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" \/>/)
    assert.match(html, /<link rel="alternate" type="text\/markdown" href="https:\/\/niniexambuddy\.vercel\.app\/index\.md" \/>/)
    assert.match(html, /<link rel="describedby" href="https:\/\/niniexambuddy\.vercel\.app\/llms\.txt" \/>/)
    assert.match(html, /<link rel="sitemap" type="application\/xml" href="https:\/\/niniexambuddy\.vercel\.app\/sitemap\.xml" \/>/)

    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? ''
    assert.ok(description.length >= 120 && description.length <= 160, `description length ${description.length}`)
    assert.match(description, /Hinglish AI study buddy/)
    assert.match(description, /Free, local-first/)

    const ogTitle = html.match(/property="og:title" content="([^"]+)"/)?.[1] ?? ''
    assert.equal(ogTitle, 'NiNiExamBuddy: Hinglish AI Study Buddy &amp; Exam Prep')
    const ogDescription = html.match(/property="og:description" content="([^"]+)"/)?.[1] ?? ''
    assert.ok(ogDescription.length >= 100 && ogDescription.length <= 200, `og description length ${ogDescription.length}`)
    assert.match(html, /property="og:locale" content="hi_IN"/)
    assert.match(html, /property="og:locale:alternate" content="en_IN"/)
    assert.match(html, new RegExp(`property="og:url" content="${SITE}/"`))
    assert.match(html, new RegExp(`property="og:image" content="${SITE}/assets/og.png"`))
    assert.match(html, /property="og:image:width" content="1280"/)
    assert.match(html, /property="og:image:height" content="640"/)

    const twitterDescription = html.match(/name="twitter:description" content="([^"]+)"/)?.[1] ?? ''
    assert.ok(twitterDescription.length >= 100 && twitterDescription.length <= 160, `twitter description length ${twitterDescription.length}`)
    assert.match(html, /name="twitter:card" content="summary_large_image"/)
    assert.match(html, new RegExp(`name="twitter:image" content="${SITE}/assets/og.png"`))
  })

  it('ships valid structured data with the expected entity graph', () => {
    const raw = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1] ?? ''
    const data = JSON.parse(raw) as { '@graph': Array<Record<string, unknown>> }
    const types = data['@graph'].map((node) => node['@type'])
    for (const expected of [
      'WebSite',
      'WebPage',
      'WebApplication',
      'BreadcrumbList',
      'ItemList',
      'HowTo',
      'Person',
      'FAQPage',
    ]) {
      assert.ok(types.includes(expected), `missing ${expected}`)
    }
    const website = data['@graph'].find((node) => node['@type'] === 'WebSite')
    assert.deepEqual(website?.sameAs, ['https://github.com/GautamVhavle/NiNiExamBuddy'])
    const app = data['@graph'].find((node) => node['@type'] === 'WebApplication')
    assert.equal(app?.applicationCategory, 'EducationalApplication')
    assert.equal(app?.isAccessibleForFree, true)
    const offers = app?.offers as { price?: string } | undefined
    assert.equal(offers?.price, '0')
    const faq = data['@graph'].find((node) => node['@type'] === 'FAQPage') as
      | { mainEntity?: unknown }
      | undefined
    const faqEntities = faq?.mainEntity
    assert.ok(Array.isArray(faqEntities) && faqEntities.length >= 8)
  })

  it('keeps robots, sitemap and llms text in sync', () => {
    const robots = read('public/robots.txt')
    assert.match(robots, /^User-agent: \*/m)
    assert.match(robots, /^Allow: \/$/m)
    assert.match(robots, new RegExp(`^Sitemap: ${SITE}/sitemap.xml$`, 'm'))
    for (const route of ['/chat', '/c/', '/welcome', '/library', '/characters', '/api/', '/_vercel/']) {
      assert.match(robots, new RegExp(`^Disallow: ${route.replace('/', '\\/')}$`, 'm'))
    }
    assert.doesNotMatch(robots, /^Disallow: \/login$/m)
    assert.doesNotMatch(robots, /^Disallow: \/callback$/m)

    const sitemap = read('public/sitemap.xml')
    assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/)
    assert.match(sitemap, new RegExp(`<loc>${SITE}/</loc>`))
    assert.match(sitemap, /<lastmod>2026-12-25<\/lastmod>/)
    assert.match(sitemap, /<image:loc>https:\/\/niniexambuddy\.vercel\.app\/assets\/og\.png<\/image:loc>/)

    const llms = read('public/llms.txt')
    assert.match(llms, /^# NiNiExamBuddy$/m)
    assert.match(llms, /^> .+/m)
    assert.match(llms, new RegExp(`^Base URL: ${SITE}/$`, 'm'))
    assert.match(llms, /## Pages/)
    assert.match(llms, new RegExp(`\\[Homepage\\]\\(${SITE}/\\)`))
    assert.match(llms, new RegExp(`\\[Homepage markdown\\]\\(${SITE}/index\\.md\\)`))
    assert.match(llms, new RegExp(`\\[Full product guide\\]\\(${SITE}/llms-full\\.txt\\)`))
    assert.match(llms, /## Project documents/)
    assert.match(llms, /https:\/\/github\.com\/GautamVhavle\/NiNiExamBuddy/)

    const llmsFull = read('public/llms-full.txt')
    assert.match(llmsFull, /^# NiNiExamBuddy/m)
    assert.match(llmsFull, /## Frequently asked questions/)
    assert.match(llmsFull, /local-first/i)

    const markdown = read('public/index.md')
    assert.match(markdown, /^# NiNiExamBuddy$/m)
    assert.match(markdown, /Hinglish AI study buddy/i)
  })

  it('marks utility routes noindex and links the markdown/LLM alternates', () => {
    const vercel = JSON.parse(read('vercel.json')) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
    }
    const root = vercel.headers.find((entry) => entry.source === '/')
    assert.ok(root)
    assert.match(root.headers.find((header) => header.key === 'Link')?.value ?? '', /index\.md/)
    assert.match(root.headers.find((header) => header.key === 'Link')?.value ?? '', /rel="describedby"/)
    for (const source of ['/login', '/callback', '/welcome']) {
      const entry = vercel.headers.find((item) => item.source === source)
      assert.ok(entry, `missing headers for ${source}`)
      assert.equal(entry.headers.find((header) => header.key === 'X-Robots-Tag')?.value, 'noindex, nofollow')
    }
  })
})
