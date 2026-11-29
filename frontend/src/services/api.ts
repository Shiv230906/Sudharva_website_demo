import { DashboardOverviewData, LeaderboardResponse, AchievementsResponse } from '../types';
import { mockOverviewData, mockLeaderboardData, mockAchievementsData } from '../mock/marathonData';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/gaming';

export const marathonApi = {
  async getDashboardOverview(bib = 'SUD-2027-01'): Promise<DashboardOverviewData> {
    try {
      const res = await fetch(`${API_BASE_URL}/dashboard/?bib=${bib}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Network response not ok');
      return await res.json();
    } catch {
      // Fallback seamlessly to realistic mock data
      return mockOverviewData;
    }
  },

  async getLeaderboard(category = 'all', search = '', page = 1): Promise<LeaderboardResponse> {
    try {
      const url = `${API_BASE_URL}/leaderboard/?category=${category}&search=${encodeURIComponent(search)}&page=${page}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('Network response not ok');
      return await res.json();
    } catch {
      // Filter mock data locally
      let filtered = [...mockLeaderboardData.leaderboard];
      if (category && category !== 'all') {
        filtered = filtered.filter(p => p.category_name.toLowerCase() === category.toLowerCase());
      }
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter(p => p.name.toLowerCase().includes(q) || p.bib_number.toLowerCase().includes(q) || p.city.toLowerCase().includes(q));
      }
      return {
        ...mockLeaderboardData,
        podium: filtered.slice(0, 3),
        leaderboard: filtered,
        pagination: {
          page: 1,
          page_size: 10,
          total_count: filtered.length,
          total_pages: 1
        }
      };
    }
  },

  async getAchievements(bib = 'SUD-2027-01'): Promise<AchievementsResponse> {
    try {
      const res = await fetch(`${API_BASE_URL}/achievements/?bib=${bib}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Network response not ok');
      return await res.json();
    } catch {
      return mockAchievementsData;
    }
  },

  async recordContribution(bibNumber: string, amount: number, supporterName: string, message: string) {
    try {
      const res = await fetch(`${API_BASE_URL}/contributions/create/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bib_number: bibNumber,
          amount,
          supporter_name: supporterName,
          supporter_message: message,
          contribution_type: 'SUPPORTER',
          status: 'VERIFIED'
        })
      });
      return await res.json();
    } catch (err) {
      console.warn("Backend unavailable, simulating local contribution update", err);
      return {
        message: "Contribution recorded (mock mode)",
        steps_earned: Math.floor(amount / 5),
      };
    }
  }
};
