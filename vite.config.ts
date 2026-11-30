import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

const normalizeSiteUrl = (value: string | undefined, command: 'build' | 'serve') => {
  const fallback = command === 'serve' ? 'http://localhost:5173' : 'https://pomodoro.lifekpi.ru'
  return (value?.trim() || fallback).replace(/\/$/, '')
}

const seoPlugin = (siteUrl: string, googleVerification?: string, yandexVerification?: string): Plugin => ({
  name: 'lifekpi-pomodoro-seo',
  transformIndexHtml(html) {
    const verificationTags = [
      googleVerification ? `<meta name="google-site-verification" content="${googleVerification}" />` : '',
      yandexVerification ? `<meta name="yandex-verification" content="${yandexVerification}" />` : '',
    ]
      .filter(Boolean)
      .join('\n    ')

    const transformedHtml = html
      .replaceAll('__SITE_URL__', siteUrl)
      .replace(
        '    <!-- Verification tags are injected at build time when the corresponding VITE_* values are set. -->',
        verificationTags ? `    ${verificationTags}` : '',
      )

    return transformedHtml
  },
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'robots.txt',
      source: `# Search and answer-engine crawlers may access the public site.\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: ChatGPT-User\nAllow: /\n\nUser-agent: Claude-SearchBot\nAllow: /\n\nUser-agent: Claude-User\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nUser-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
    })
    this.emitFile({
      type: 'asset',
      fileName: 'sitemap.xml',
      source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${siteUrl}/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/" />
  </url>
  <url>
    <loc>${siteUrl}/en/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/" />
  </url>
  <url>
    <loc>${siteUrl}/about/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/about/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/about/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/about/" />
  </url>
  <url>
    <loc>${siteUrl}/en/about/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/about/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/about/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/about/" />
  </url>
  <url>
    <loc>${siteUrl}/method/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/method/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/method/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/method/" />
  </url>
  <url>
    <loc>${siteUrl}/en/method/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/method/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/method/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/method/" />
  </url>
  <url>
    <loc>${siteUrl}/pomodoro-s-zadachami/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/pomodoro-s-zadachami/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/pomodoro-with-tasks/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/pomodoro-s-zadachami/" />
  </url>
  <url>
    <loc>${siteUrl}/en/pomodoro-with-tasks/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/pomodoro-s-zadachami/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/pomodoro-with-tasks/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/pomodoro-s-zadachami/" />
  </url>
  <url>
    <loc>${siteUrl}/pomodoro-statistika/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/pomodoro-statistika/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/pomodoro-statistics/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/pomodoro-statistika/" />
  </url>
  <url>
    <loc>${siteUrl}/en/pomodoro-statistics/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/pomodoro-statistika/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/pomodoro-statistics/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/pomodoro-statistika/" />
  </url>
  <url>
    <loc>${siteUrl}/timer-dlya-raboty-i-ucheby/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/timer-dlya-raboty-i-ucheby/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/timer-for-work-and-study/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/timer-dlya-raboty-i-ucheby/" />
  </url>
  <url>
    <loc>${siteUrl}/en/timer-for-work-and-study/</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="${siteUrl}/timer-dlya-raboty-i-ucheby/" />
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/en/timer-for-work-and-study/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/timer-dlya-raboty-i-ucheby/" />
  </url>
</urlset>
`,
    })

  },
})

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL, command)

  return {
    plugins: [react(), seoPlugin(siteUrl, env.VITE_GOOGLE_SITE_VERIFICATION, env.VITE_YANDEX_SITE_VERIFICATION)],
    build: {
      // Production assets stay compact and source maps are never published.
      // Static HTML used by search/answer engines is generated separately and remains readable.
      sourcemap: false,
      minify: 'esbuild',
      cssMinify: 'esbuild',
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          notFound: resolve(__dirname, '404.html'),
          app: resolve(__dirname, 'app/index.html'),
          englishMain: resolve(__dirname, 'en/index.html'),
          englishApp: resolve(__dirname, 'en/app/index.html'),
          about: resolve(__dirname, 'about/index.html'),
          method: resolve(__dirname, 'method/index.html'),
          englishAbout: resolve(__dirname, 'en/about/index.html'),
          englishMethod: resolve(__dirname, 'en/method/index.html'),
          pomodoroWithTasks: resolve(__dirname, 'pomodoro-s-zadachami/index.html'),
          englishPomodoroWithTasks: resolve(__dirname, 'en/pomodoro-with-tasks/index.html'),
          pomodoroStatistics: resolve(__dirname, 'pomodoro-statistika/index.html'),
          englishPomodoroStatistics: resolve(__dirname, 'en/pomodoro-statistics/index.html'),
          timerForWorkAndStudy: resolve(__dirname, 'timer-dlya-raboty-i-ucheby/index.html'),
          englishTimerForWorkAndStudy: resolve(__dirname, 'en/timer-for-work-and-study/index.html'),
          privacy: resolve(__dirname, 'privacy/index.html'),
          terms: resolve(__dirname, 'terms/index.html'),
          englishPrivacy: resolve(__dirname, 'en/privacy/index.html'),
          englishTerms: resolve(__dirname, 'en/terms/index.html'),
        },
      },
    },
    esbuild: {
      legalComments: 'none',
    },
  }
})
