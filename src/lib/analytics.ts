// Yandex Metrica is loaded only after explicit analytics consent in PomodoroPage.
// Configure the numeric counter ID through VITE_YANDEX_METRIKA_ID at build time.
const YANDEX_METRIKA_COUNTER_ID = import.meta.env.VITE_YANDEX_METRIKA_ID?.trim();

declare global {
  interface Window {
    ym?: (...args: unknown[]) => void;
  }
}

export type AnalyticsParams = Record<string, string | number | boolean | null | undefined>;

let metrikaLoaded = false;
const RETENTION_FIRST_SEEN_KEY = 'pomodoro-analytics:first-seen-at';
const ATTRIBUTION_SESSION_KEY = 'pomodoro-analytics:session-attribution';
const RETENTION_DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ATTRIBUTION_VALUE_LENGTH = 120;

type StoredAttribution = {
  landing_page: string;
  acquisition_source: string;
  acquisition_medium?: string;
  acquisition_campaign?: string;
  acquisition_content?: string;
  acquisition_term?: string;
  ref_code?: string;
  referrer_domain?: string;
};

const getCounterId = () => {
  if (!YANDEX_METRIKA_COUNTER_ID || !/^\d+$/.test(YANDEX_METRIKA_COUNTER_ID)) return null;
  return Number(YANDEX_METRIKA_COUNTER_ID);
};

function normalizeAttributionValue(value: string | null) {
  const normalized = value?.trim().slice(0, MAX_ATTRIBUTION_VALUE_LENGTH);
  return normalized || undefined;
}

function getReferrerDomain() {
  if (typeof document === 'undefined' || !document.referrer) return undefined;

  try {
    const referrer = new URL(document.referrer);
    if (typeof window !== 'undefined' && referrer.hostname === window.location.hostname) return undefined;
    return normalizeAttributionValue(referrer.hostname);
  } catch {
    return undefined;
  }
}

/**
 * Captures only a small, allowlisted attribution set after analytics consent.
 * It deliberately excludes task text, full referrer URLs, and arbitrary query
 * parameters that could contain personal data.
 */
function createAttribution(): StoredAttribution {
  const search = new URLSearchParams(window.location.search);
  const refCode = normalizeAttributionValue(search.get('ref'));
  const utmSource = normalizeAttributionValue(search.get('utm_source'));
  const referrerDomain = getReferrerDomain();

  return {
    landing_page: window.location.pathname || '/',
    acquisition_source: utmSource ?? refCode ?? referrerDomain ?? 'direct',
    acquisition_medium: normalizeAttributionValue(search.get('utm_medium')),
    acquisition_campaign: normalizeAttributionValue(search.get('utm_campaign')),
    acquisition_content: normalizeAttributionValue(search.get('utm_content')),
    acquisition_term: normalizeAttributionValue(search.get('utm_term')),
    ref_code: refCode,
    referrer_domain: referrerDomain,
  };
}

function getAttributionParams(): AnalyticsParams {
  if (typeof window === 'undefined') return {};

  try {
    const stored = window.sessionStorage.getItem(ATTRIBUTION_SESSION_KEY);
    const attribution = stored ? (JSON.parse(stored) as StoredAttribution) : createAttribution();

    if (!stored) window.sessionStorage.setItem(ATTRIBUTION_SESSION_KEY, JSON.stringify(attribution));

    return {
      ...attribution,
      current_page: window.location.pathname || '/',
    };
  } catch {
    const attribution = createAttribution();
    return {
      ...attribution,
      current_page: window.location.pathname || '/',
    };
  }
}

/**
 * Injects and initializes Yandex Metrica once.
 * Returns false until a real counter ID is configured.
 */
export function loadYandexMetrika() {
  const counterId = getCounterId();
  if (!counterId || typeof window === 'undefined') return false;
  if (metrikaLoaded) return true;
  metrikaLoaded = true;

  (function (m: Window, e: Document, t: string, r: string, i: string) {
    m[i as 'ym'] =
      m[i as 'ym'] ||
      function (...args: unknown[]) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ((m[i as 'ym'] as any).a = (m[i as 'ym'] as any).a || []).push(args);
      };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (m[i as 'ym'] as any).l = Date.now();
    const script = e.createElement(t) as HTMLScriptElement;
    const firstScript = e.getElementsByTagName(t)[0];
    script.async = true;
    script.src = r;
    firstScript.parentNode?.insertBefore(script, firstScript);
  })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');

  window.ym?.(counterId, 'init', {
    clickmap: true,
    trackLinks: true,
    accurateTrackBounce: true,
    webvisor: false,
  });
  return true;
}

export function trackMetrikaGoal(goal: string, params?: AnalyticsParams) {
  const counterId = getCounterId();
  if (!counterId || !metrikaLoaded || !window.ym) return false;
  window.ym(counterId, 'reachGoal', goal, {
    ...getAttributionParams(),
    ...params,
  });
  return true;
}

/** Sends a goal once per browser and marks it only after it was actually queued for Metrica. */
export function trackFirstMetrikaGoal(goal: string, params?: AnalyticsParams) {
  if (typeof window === 'undefined') return false;
  const marker = `pomodoro-analytics:${goal}`;
  try {
    if (window.localStorage.getItem(marker) === 'sent') return false;
    if (!trackMetrikaGoal(goal, params)) return false;
    window.localStorage.setItem(marker, 'sent');
    return true;
  } catch {
    return trackMetrikaGoal(goal, params);
  }
}

/**
 * Marks a return in the standard D7 and D30 windows.
 *
 * The first-seen timestamp stays only in this browser's local storage. It is
 * never transmitted to Metrica; only the anonymous goal and its day window
 * are sent after the visitor has consented to analytics.
 */
export function trackMetrikaRetention() {
  if (typeof window === 'undefined') return;

  try {
    const now = Date.now();
    const storedFirstSeenAt = Number(window.localStorage.getItem(RETENTION_FIRST_SEEN_KEY));

    if (!Number.isFinite(storedFirstSeenAt) || storedFirstSeenAt <= 0 || storedFirstSeenAt > now) {
      window.localStorage.setItem(RETENTION_FIRST_SEEN_KEY, String(now));
      return;
    }

    const daysSinceFirstVisit = Math.floor((now - storedFirstSeenAt) / RETENTION_DAY_MS);
    if (daysSinceFirstVisit >= 7 && daysSinceFirstVisit < 14) {
      trackFirstMetrikaGoal('return_7d', { days_since_first_visit: daysSinceFirstVisit });
    }
    if (daysSinceFirstVisit >= 30 && daysSinceFirstVisit < 37) {
      trackFirstMetrikaGoal('return_30d', { days_since_first_visit: daysSinceFirstVisit });
    }
  } catch {
    // Analytics must never affect the timer if browser storage is unavailable.
  }
}
