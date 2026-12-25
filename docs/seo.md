# SEO, Search Console and AI discovery

How the public marketing site is prepared for search engines, social previews, AI answer engines and Google Search Console. The product is a local-first SPA, so `/` is the only indexable content page; the app itself lives behind auth.

## Canonical site

- Production URL: `https://niniexambuddy.vercel.app/`
- Canonical URL: `https://niniexambuddy.vercel.app/`
- Public language: Hinglish (Roman-script Hindi + English), declared as `lang="hi-Latn"` with `og:locale:alternate` `en_IN`.
- Primary positioning: **Hinglish AI study buddy** for Class 6 to college, JEE, NEET, CAT, GATE, government exams and working professionals. Free, local-first, desi analogies, photo/PDF doubts, quizzes, flashcards, mini games, character voices and on-device mic dictation.

## Files that own SEO

| File | Purpose |
| --- | --- |
| `index.html` | Title, meta description, robots meta, canonical, Open Graph, Twitter card, Google site verification tag, markdown/LLM link relations, manifest, theme colour and the JSON-LD `@graph` (WebSite, WebPage, WebApplication, BreadcrumbList, ItemList, HowTo, Person, FAQPage). |
| `public/robots.txt` | Allows the public landing page and assets, disallows authenticated app routes, `/api/`, `/_vercel/` and dev routes, and points to the sitemap. AI crawlers are welcome on public content. |
| `public/sitemap.xml` | Single canonical landing URL with `lastmod`, `changefreq`, priority and the OG image via the Google image sitemap extension. |
| `public/llms.txt` | `llms.txt` v2.1 overview: H1, blockquote summary, `Base URL`, key facts and curated links for LLM agents. |
| `public/llms-full.txt` | Detailed plain-markdown product guide, feature list, privacy notes and FAQ for LLMs that want deeper context. |
| `public/index.md` | Clean markdown version of the landing page, linked as `rel="alternate" type="text/markdown"`. |
| `public/assets/og.png` | 1280x640 social card used by OG/Twitter and the image sitemap. |
| `vercel.json` | `Link` header advertising `index.md` and `llms.txt`; `X-Robots-Tag: noindex, nofollow` on `/login`, `/callback` and `/welcome`. |
| `shared/__tests__/seo.test.ts` | Regression checks for meta lengths, canonical/social tags, JSON-LD entities, robots/sitemap/llms sync, verification tag and noindex headers. |

## Google Search Console

The HTML-tag verification token is already in `index.html`:

```html
<meta name="google-site-verification" content="EHeEYOaNCqfxAgkbBnStHbARxWeRCPbBlP1v8qzHavc" />
```

Steps:

1. Deploy the latest `main` to production and confirm `https://niniexambuddy.vercel.app/` is the updated build.
2. In Search Console, add the URL-prefix property `https://niniexambuddy.vercel.app/` and choose **HTML tag** verification. The meta tag is already live after deploy.
3. Do **not** use the DNS TXT record method for `niniexambuddy.vercel.app`: `vercel.app` is a shared Vercel domain and its DNS zone is controlled by Vercel, not by this project. The HTML tag (or an HTML verification file in `public/`) is the supported path here.
4. After verification, open **Sitemaps** and submit `https://niniexambuddy.vercel.app/sitemap.xml`. Then use **URL Inspection** on `https://niniexambuddy.vercel.app/` and request indexing once.
5. Optional: import the property into Bing Webmaster Tools and submit the same sitemap. Check the `llms.txt` URL manually with `curl -s https://niniexambuddy.vercel.app/llms.txt`.
6. Recheck **Page indexing** and **Core Web Vitals** after Google has crawled the deployed build. Only `/` should be indexed; `/login`, `/callback`, `/welcome` are noindex and the app routes are disallowed.

## Audit snapshot (verified live 2026-12-25, deployment `dpl_6SitpL9VDcfwm8EoJPnHy857rEQQ`)

- Lighthouse mobile: **SEO 100**, **Accessibility 100**, **Best Practices 100**, **Performance 69** (baseline before this pass: SEO 100, Accessibility 100, Best Practices 96, Performance 71).
- Core Web Vitals lab: LCP 4.5 s, TBT 560 ms, CLS 0.001. CLS is excellent; mobile LCP/TBT are the remaining opportunity.
- Landing content: ~2,141 words, one `h1` with clean text `padhai, but make it a roast.`, 12 `h2` sections, 23 `h3` cards, 33 links, 0 raster images missing alt/dimensions (art is canvas/CSS; the OG image is metadata).
- Structured data: 8 linked JSON-LD entities, parse-valid, with matching canonical URL and OG image dimensions.
- Live crawl files: `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`, `/index.md` all 200; `/` sends `Link: </index.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"`; `/login`, `/callback`, `/welcome` send `X-Robots-Tag: noindex, nofollow`; `/index.md` is served as `text/markdown`.
- Best-practices findings fixed in this pass: CSP `eval` probe from a lazily split Zod chunk (client-side `jitless` config in `shared/schemas.ts`; live page logs zero CSP violations and zero page errors) and label-content-name mismatches on the landing header/footer/GitHub star/flip-card controls.
- Remaining gap: mobile performance. LCP was 4.5 s and TBT 560 ms under Lighthouse mobile throttling, mainly from the initial React landing bundle, the interactive dashboard demo and style/layout work. The page still renders meaningful content quickly, but a future pass should lazy-load below-the-fold landing sections/dashboard demos, split the large copy deck and re-run Core Web Vitals in Search Console.

## Will it stand out?

The positioning, visual identity and content depth are strong: a memorable mascot, a clear Hinglish hook, a live product demo, dense feature copy, FAQ schema and clean social cards give the one public page a strong chance to stand out for brand and long-tail Hinglish study queries. Technical SEO is now in the top tier for a single-page product launch.

The main limitation is structural, not a missing tag: there is only one indexable page. To compound organic traffic, the next marketing move should be 3 to 5 genuinely useful public resource pages (for example a Hinglish AI study buddy guide, JEE/NEET doubt-solving guide, or exam-revision tool pages) with their own title, description, canonical and FAQ schema, linked from the landing page and included in the sitemap. Do not add thin doorway pages or fake ratings. Keep the honest, local-first, free positioning that already makes the product different from generic AI tutor sites.

## Verification commands

```bash
npm test                 # includes shared/__tests__/seo.test.ts
npm run check:readme     # OG metadata and live URL facts
npm run build
npm run test:e2e
```

For live changes, verify headers with `curl -sI https://niniexambuddy.vercel.app/` (expect `Link:`), `curl -sI https://niniexambuddy.vercel.app/login` (expect `X-Robots-Tag: noindex, nofollow`) and `curl -sI https://niniexambuddy.vercel.app/llms.txt` (expect 200).
