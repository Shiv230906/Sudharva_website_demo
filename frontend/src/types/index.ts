export interface Category {
  id: number;
  name: string;
  target_distance_km: string | number;
  target_steps: number;
  description: string;
}

export interface StepProgress {
  id: number;
  eligible_net_contributions_paise?: number;
  remaining_paise?: number;
  conversion_rate_paise?: number;
  total_eligible_contributions: string | number;
  steps_earned: number;
  completion_percentage: string | number;
  current_rank: number;
  rank_change: number;
  last_updated?: string;
}

export interface AchievementBadge {
  id: number;
  code: string;
  title: string;
  description: string;
  required_percentage: number;
  badge_color: string;
  icon_name: string;
  is_unlocked: boolean;
}

export interface CertificateInfo {
  id: number;
  certificate_code: string;
  issue_date: string;
  is_issued: boolean;
  download_url: string;
}

export interface GiftTrackerInfo {
  id: number;
  item_name: string;
  tracking_number: string;
  courier_partner: string;
  status: 'PROCESSING' | 'DISPATCHED' | 'IN_TRANSIT' | 'DELIVERED';
  shipping_address: string;
  estimated_delivery: string | null;
}

export interface Participant {
  id: number;
  name: string;
  bib_number: string;
  email: string;
  category: Category;
  avatar_color: string;
  avatar_id?: string;
  avatar_seed?: string | number;
  appearance_configuration?: Record<string, string | boolean>;
  gender: string;
  city: string;
  bio?: string;
  is_logged_in_user: boolean;
  step_progress: StepProgress;
  badges?: AchievementBadge[];
  certificate?: CertificateInfo;
  gift_tracking?: GiftTrackerInfo;
}

export interface LeaderboardEntry {
  id: number;
  name: string;
  bib_number: string;
  category_name: string;
  target_steps: number;
  steps_earned: number;
  completion_percentage: string | number;
  rank: number;
  rank_change: number;
  avatar_color: string;
  avatar_id?: string;
  avatar_seed?: string | number;
  appearance_configuration?: Record<string, string | boolean>;
  city: string;
  is_logged_in_user: boolean;
}

export interface DashboardOverviewData {
  participant: Participant;
  nearby_runners: LeaderboardEntry[];
  runners_ahead_count?: number;
  runners_behind_count?: number;
  pending_contributions_rupees?: number;
  next_achievement: {
    title: string;
    required_percentage: number;
    description: string;
  };
  community_stats: {
    total_steps: number;
    total_funds_raised: number;
    total_participants: number;
    active_cities: number;
  };
}

export interface LeaderboardResponse {
  podium: LeaderboardEntry[];
  leaderboard: LeaderboardEntry[];
  current_user_summary: LeaderboardEntry | null;
  pagination: {
    page: number;
    page_size: number;
    total_count: number;
    total_pages: number;
  };
}

export interface AchievementsResponse {
  participant: Participant;
  milestone_progression: {
    starter_25: boolean;
    halfway_50: boolean;
    final_stretch_75: boolean;
    finisher_100: boolean;
    current_percentage: number;
  };
  badges: AchievementBadge[];
  certificate: CertificateInfo | null;
  gift_tracking: GiftTrackerInfo | null;
  recent_activity: {
    type: string;
    title: string;
    description: string;
    timestamp: string;
  }[];
}
