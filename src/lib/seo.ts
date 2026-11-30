export type SeoLanguage = 'ru' | 'en';

const SEO_COPY: Record<SeoLanguage, { title: string; description: string; locale: string; siteName: string }> = {
  ru: {
    title: 'Помодоро-таймер с задачами и статистикой | LifeKPI',
    description: 'Бесплатный Помодоро-таймер LifeKPI для работы и учёбы: задачи, статистика, режим фокуса и фоновые звуки. Без регистрации, данные остаются в браузере.',
    locale: 'ru_RU',
    siteName: 'LifeKPI Pomodoro Timer',
  },
  en: {
    title: 'Pomodoro timer with tasks and statistics | LifeKPI',
    description: 'A free Pomodoro timer by LifeKPI for focused work and study, with tasks, statistics, focus mode, and ambient sounds. No account required.',
    locale: 'en_US',
    siteName: 'LifeKPI Pomodoro Timer',
  },
};

const APP_SEO_COPY: Record<SeoLanguage, { title: string; description: string }> = {
  ru: {
    title: 'Помодоро-таймер | LifeKPI',
    description: 'Бесплатный Помодоро-таймер LifeKPI для спокойной и сосредоточенной работы.',
  },
  en: {
    title: 'Pomodoro timer | LifeKPI',
    description: 'A free LifeKPI Pomodoro timer for calm, focused work.',
  },
};

const setMeta = (selector: string, value: string) => {
  document.querySelector<HTMLMetaElement>(selector)?.setAttribute('content', value);
};

export function applyLanguageSeo(language: SeoLanguage) {
  if (typeof window === 'undefined') return;

  const baseCopy = SEO_COPY[language];
  const pathWithoutLanguage = window.location.pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  const isAppPage = /^\/app(?:\/|\/index\.html)?$/.test(pathWithoutLanguage);
  const pageCopy = isAppPage ? APP_SEO_COPY[language] : baseCopy;
  const copy = { ...baseCopy, ...pageCopy };
  const imageAlt = language === 'en' ? 'LifeKPI Pomodoro — free focus timer' : 'LifeKPI Помодоро — бесплатный таймер фокуса';
  const cleanPath = pathWithoutLanguage === '/index.html' ? '/' : pathWithoutLanguage;
  const languagePath = language === 'en' ? `/en${cleanPath === '/' ? '/' : cleanPath}` : cleanPath;
  const canonicalPath = isAppPage ? (language === 'en' ? '/en/' : '/') : languagePath;
  const canonicalUrl = new URL(canonicalPath, window.location.origin).toString();

  document.documentElement.lang = language;
  document.title = copy.title;
  document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute('href', canonicalUrl);
  setMeta('meta[name="description"]', copy.description);
  setMeta('meta[name="robots"]', isAppPage ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
  setMeta('meta[name="application-name"]', copy.siteName);
  setMeta('meta[property="og:site_name"]', copy.siteName);
  setMeta('meta[property="og:title"]', copy.title);
  setMeta('meta[property="og:description"]', copy.description);
  setMeta('meta[property="og:url"]', canonicalUrl);
  setMeta('meta[property="og:locale"]', copy.locale);
  setMeta('meta[property="og:image:alt"]', imageAlt);
  setMeta('meta[name="twitter:title"]', copy.title);
  setMeta('meta[name="twitter:description"]', copy.description);
  setMeta('meta[name="twitter:image:alt"]', imageAlt);
  document.querySelector<HTMLElement>('main.seo-content')?.setAttribute('aria-label', copy.siteName);

  const structuredData = document.querySelector<HTMLScriptElement>('#software-application-ld');
  if (structuredData?.textContent) {
    try {
      const schema = JSON.parse(structuredData.textContent) as Record<string, unknown>;
      schema.name = 'LifeKPI Pomodoro Timer';
      schema.alternateName = language === 'en' ? 'Pomodoro Timer by LifeKPI' : 'LifeKPI Помодоро-таймер';
      schema.description = copy.description;
      schema.url = canonicalUrl;
      schema.inLanguage = language;
      structuredData.textContent = JSON.stringify(schema);
    } catch {
      // Keep the valid static fallback if a future schema edit cannot be parsed.
    }
  }

  window.history.replaceState(window.history.state, '', `${languagePath}${window.location.hash}`);
}
