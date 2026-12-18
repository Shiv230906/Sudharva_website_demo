import { DashboardOverviewData, LeaderboardResponse, AchievementsResponse } from '../types';
import { mockOverviewData, mockLeaderboardData, mockAchievementsData } from '../mock/marathonData';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/gaming';
const DATA_MODE = process.env.NEXT_PUBLIC_DATA_MODE || 'auto'; // 'mock' | 'api' | 'auto'
const FETCH_TIMEOUT_MS = 2500;
const CACHE_TTL_MS = 60_000;

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const overviewCache = new Map<string, CacheEntry<DashboardOverviewData>>();
const leaderboardCache = new Map<string, CacheEntry<LeaderboardResponse>>();
const achievementsCache = new Map<string, CacheEntry<AchievementsResponse>>();

async function fetchJsonWithTimeout<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    map.delete(key);
    return null;
  }
  return entry.data;
}

export const marathonApi = {
  isMockMode(): boolean {
    return DATA_MODE === 'mock';
  },

  getCachedOverviewSync(bib = 'SUD-2027-01'): DashboardOverviewData | null {
    return getCached(overviewCache, bib);
  },

  getCachedLeaderboardSync(category = 'all', search = '', page = 1): LeaderboardResponse | null {
    return getCached(leaderboardCache, `${category}|${search}|${page}`);
  },

  getCachedAchievementsSync(bib = 'SUD-2027-01'): AchievementsResponse | null {
    return getCached(achievementsCache, bib);
  },

  invalidateCache() {
    overviewCache.clear();
    leaderboardCache.clear();
    achievementsCache.clear();
  },

  async getDashboardOverview(bib = 'SUD-2027-01', forceRefresh = false): Promise<DashboardOverviewData> {
    if (!forceRefresh) {
      const cached = getCached(overviewCache, bib);
      if (cached) return cached;
    }

    if (DATA_MODE === 'mock') {
      return mockOverviewData;
    }

    try {
      const data = await fetchJsonWithTimeout<DashboardOverviewData>(
        `${API_BASE_URL}/dashboard/?bib=${encodeURIComponent(bib)}&ahead=12&behind=12`
      );
      overviewCache.set(bib, { data, timestamp: Date.now() });
      return data;
    } catch {
      return mockOverviewData;
    }
  },

  async getLeaderboard(category = 'all', search = '', page = 1): Promise<LeaderboardResponse> {
    const cacheKey = `${category}|${search}|${page}`;
    const cached = getCached(leaderboardCache, cacheKey);
    if (cached) return cached;

    if (DATA_MODE !== 'mock') {
      try {
        const url = `${API_BASE_URL}/leaderboard/?category=${encodeURIComponent(category)}&search=${encodeURIComponent(search)}&page=${page}`;
        const data = await fetchJsonWithTimeout<LeaderboardResponse>(url);
        leaderboardCache.set(cacheKey, { data, timestamp: Date.now() });
        return data;
      } catch {
        // Fall through seamlessly to mock filtering
      }
    }

    let filtered = [...mockLeaderboardData.leaderboard];
    if (category && category !== 'all') {
      filtered = filtered.filter((p) => p.category_name.toLowerCase() === category.toLowerCase());
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.bib_number.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q)
      );
    }

    return {
      ...mockLeaderboardData,
      podium: filtered.slice(0, 3),
      leaderboard: filtered,
      pagination: {
        page: 1,
        page_size: 10,
        total_count: filtered.length,
        total_pages: Math.max(1, Math.ceil(filtered.length / 10)),
      },
    };
  },

  async getAchievements(bib = 'SUD-2027-01', forceRefresh = false): Promise<AchievementsResponse> {
    if (!forceRefresh) {
      const cached = getCached(achievementsCache, bib);
      if (cached) return cached;
    }

    if (DATA_MODE === 'mock') {
      return mockAchievementsData;
    }

    try {
      const data = await fetchJsonWithTimeout<AchievementsResponse>(
        `${API_BASE_URL}/achievements/?bib=${encodeURIComponent(bib)}`
      );
      achievementsCache.set(bib, { data, timestamp: Date.now() });
      return data;
    } catch {
      return mockAchievementsData;
    }
  },

  async recordContribution(bibNumber: string, amount: number, supporterName: string, message: string) {
    marathonApi.invalidateCache();

    if (DATA_MODE === 'mock') {
      return {
        status: 'MOCK',
        message: `Mock preview: ₹${amount.toLocaleString()} simulated (enable backend API + webhook for real credits).`,
        steps_earned: Math.floor(amount / 5),
      };
    }

    try {
      return await fetchJsonWithTimeout<{
        message: string;
        status?: string;
        transaction_id?: string;
        gateway_order_id?: string;
        steps_earned: number;
        completion_percentage?: number;
      }>(`${API_BASE_URL}/contributions/initiate/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bib_number: bibNumber,
          amount,
          supporter_name: supporterName,
          supporter_message: message,
          contribution_type: 'SUPPORTER',
        }),
      });
    } catch (err) {
      console.warn('Backend unavailable, operating in offline mock mode', err);
      return {
        status: 'MOCK',
        message: `Offline mock mode: ₹${amount.toLocaleString()} simulated locally (backend offline).`,
        steps_earned: Math.floor(amount / 5),
      };
    }
  },
};
