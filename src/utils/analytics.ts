export type AnalyticsEventType =
  | 'chapter_completed'
  | 'scroll_depth'
  | 'like'
  | 'comment'
  | 'quote_shared'
  | 'chapter_reported';

export interface AnalyticsEvent {
  type: AnalyticsEventType;
  novelId: string;
  chapterId?: string;
  value?: number;
  timestamp: number;
}

export interface AnalyticsSummary {
  chaptersCompleted: number;
  averageScrollDepth: number;
  totalLikes: number;
  totalComments: number;
  totalQuotesShared: number;
  totalReports: number;
}

const ANALYTICS_STORAGE_KEY = 'limenatoon_analytics_events';
const MAX_EVENTS = 250;

export function getAnalyticsEvents(): AnalyticsEvent[] {
  try {
    const raw = localStorage.getItem(ANALYTICS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnalyticsEvent[]) : [];
  } catch {
    return [];
  }
}

export function trackAnalyticsEvent(
  event: Omit<AnalyticsEvent, 'timestamp'>
): void {
  try {
    const list = getAnalyticsEvents();
    const entry: AnalyticsEvent = {
      ...event,
      timestamp: Date.now(),
    };
    const next = [entry, ...list].slice(0, MAX_EVENTS);
    localStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
}

export function summarizeAnalytics(events: AnalyticsEvent[]): AnalyticsSummary {
  let chaptersCompleted = 0;
  let scrollSum = 0;
  let scrollCount = 0;
  let totalLikes = 0;
  let totalComments = 0;
  let totalQuotesShared = 0;
  let totalReports = 0;

  for (const ev of events) {
    switch (ev.type) {
      case 'chapter_completed':
        chaptersCompleted += 1;
        break;
      case 'scroll_depth':
        if (typeof ev.value === 'number' && Number.isFinite(ev.value)) {
          scrollSum += Math.min(100, Math.max(0, ev.value));
          scrollCount += 1;
        }
        break;
      case 'like':
        totalLikes += 1;
        break;
      case 'comment':
        totalComments += 1;
        break;
      case 'quote_shared':
        totalQuotesShared += 1;
        break;
      case 'chapter_reported':
        totalReports += 1;
        break;
    }
  }

  return {
    chaptersCompleted,
    averageScrollDepth: scrollCount > 0 ? Math.round(scrollSum / scrollCount) : 0,
    totalLikes,
    totalComments,
    totalQuotesShared,
    totalReports,
  };
}

export function getAnalyticsSummary(): AnalyticsSummary {
  return summarizeAnalytics(getAnalyticsEvents());
}
