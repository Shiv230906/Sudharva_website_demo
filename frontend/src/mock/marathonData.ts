import { DashboardOverviewData, LeaderboardResponse, AchievementsResponse, LeaderboardEntry } from '../types';

export const mockParticipants: LeaderboardEntry[] = [
  {
    id: 101,
    name: "Pooja",
    bib_number: "SUD-2027-11",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 340,
    completion_percentage: 68.0,
    rank: 1,
    rank_change: 1,
    avatar_id: "runner_02",
    avatar_seed: "111",
    avatar_color: "#EC4899",
    city: "Mumbai",
    is_logged_in_user: false
  },
  {
    id: 102,
    name: "Suresh",
    bib_number: "SUD-2027-12",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 320,
    completion_percentage: 64.0,
    rank: 2,
    rank_change: 0,
    avatar_id: "runner_08",
    avatar_seed: "112",
    avatar_color: "#1D4ED8",
    city: "Pune",
    is_logged_in_user: false
  },
  {
    id: 103,
    name: "Ritu",
    bib_number: "SUD-2027-13",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 305,
    completion_percentage: 61.0,
    rank: 3,
    rank_change: -1,
    avatar_id: "runner_04",
    avatar_seed: "113",
    avatar_color: "#8B5CF6",
    city: "Delhi",
    is_logged_in_user: false
  },
  {
    id: 2,
    name: "Neha",
    bib_number: "SUD-2027-02",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 286,
    completion_percentage: 57.2,
    rank: 4,
    rank_change: 1,
    avatar_id: "runner_02",
    avatar_seed: "102",
    avatar_color: "#EC4899",
    city: "Delhi",
    is_logged_in_user: false
  },
  {
    id: 1,
    name: "Arjun",
    bib_number: "SUD-2027-01",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 268,
    completion_percentage: 53.6,
    rank: 5,
    rank_change: 0,
    avatar_id: "runner_01",
    avatar_seed: "101",
    avatar_color: "#2563EB",
    city: "Mumbai",
    is_logged_in_user: false
  },
  {
    id: 4,
    name: "Kavya",
    bib_number: "SUD-2027-04",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 259,
    completion_percentage: 51.8,
    rank: 6,
    rank_change: 2,
    avatar_id: "runner_04",
    avatar_seed: "104",
    avatar_color: "#8B5CF6",
    city: "Chennai",
    is_logged_in_user: false
  },
  {
    id: 99,
    name: "Rahul",
    bib_number: "SUD-2027-00",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 250,
    completion_percentage: 50.0,
    rank: 7,
    rank_change: 3,
    avatar_id: "runner_01",
    avatar_seed: "100",
    avatar_color: "#E11D48",
    city: "Bengaluru",
    is_logged_in_user: true
  },
  {
    id: 5,
    name: "Meena",
    bib_number: "SUD-2027-05",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 237,
    completion_percentage: 47.4,
    rank: 8,
    rank_change: -1,
    avatar_id: "runner_07",
    avatar_seed: "107",
    avatar_color: "#EA580C",
    city: "Pune",
    is_logged_in_user: false
  },
  {
    id: 3,
    name: "Dev",
    bib_number: "SUD-2027-03",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 221,
    completion_percentage: 44.2,
    rank: 9,
    rank_change: 0,
    avatar_id: "runner_03",
    avatar_seed: "103",
    avatar_color: "#EAB308",
    city: "Hyderabad",
    is_logged_in_user: false
  },
  {
    id: 7,
    name: "Isha",
    bib_number: "SUD-2027-07",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 214,
    completion_percentage: 42.8,
    rank: 10,
    rank_change: 1,
    avatar_id: "runner_05",
    avatar_seed: "105",
    avatar_color: "#0D9488",
    city: "Kolkata",
    is_logged_in_user: false
  },
  {
    id: 8,
    name: "Rohan",
    bib_number: "SUD-2027-08",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 203,
    completion_percentage: 40.6,
    rank: 11,
    rank_change: -1,
    avatar_id: "runner_08",
    avatar_seed: "108",
    avatar_color: "#1D4ED8",
    city: "Jaipur",
    is_logged_in_user: false
  },
  {
    id: 9,
    name: "Ananya",
    bib_number: "SUD-2027-09",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 190,
    completion_percentage: 38.0,
    rank: 12,
    rank_change: 2,
    avatar_id: "runner_09",
    avatar_seed: "109",
    avatar_color: "#A78BFA",
    city: "Ahmedabad",
    is_logged_in_user: false
  },
  {
    id: 6,
    name: "Vikram",
    bib_number: "SUD-2027-06",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 176,
    completion_percentage: 35.2,
    rank: 13,
    rank_change: -2,
    avatar_id: "runner_06",
    avatar_seed: "106",
    avatar_color: "#991B1B",
    city: "Chandigarh",
    is_logged_in_user: false
  },
  {
    id: 10,
    name: "Aditya",
    bib_number: "SUD-2027-10",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 165,
    completion_percentage: 33.0,
    rank: 14,
    rank_change: 0,
    avatar_id: "runner_10",
    avatar_seed: "110",
    avatar_color: "#65A30D",
    city: "Lucknow",
    is_logged_in_user: false
  },
  {
    id: 104,
    name: "Varun",
    bib_number: "SUD-2027-14",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 152,
    completion_percentage: 30.4,
    rank: 15,
    rank_change: 1,
    avatar_id: "runner_01",
    avatar_seed: "114",
    avatar_color: "#2563EB",
    city: "Bhopal",
    is_logged_in_user: false
  },
  {
    id: 105,
    name: "Sneha",
    bib_number: "SUD-2027-15",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 140,
    completion_percentage: 28.0,
    rank: 16,
    rank_change: 0,
    avatar_id: "runner_02",
    avatar_seed: "115",
    avatar_color: "#EC4899",
    city: "Surat",
    is_logged_in_user: false
  },
  {
    id: 106,
    name: "Karan",
    bib_number: "SUD-2027-16",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 125,
    completion_percentage: 25.0,
    rank: 17,
    rank_change: -1,
    avatar_id: "runner_03",
    avatar_seed: "116",
    avatar_color: "#EAB308",
    city: "Indore",
    is_logged_in_user: false
  },
  {
    id: 107,
    name: "Deepa",
    bib_number: "SUD-2027-17",
    category_name: "10K",
    target_steps: 500,
    steps_earned: 110,
    completion_percentage: 22.0,
    rank: 18,
    rank_change: 0,
    avatar_id: "runner_05",
    avatar_seed: "117",
    avatar_color: "#0D9488",
    city: "Kochi",
    is_logged_in_user: false
  }
];

export const mockOverviewData: DashboardOverviewData = {
  participant: {
    id: 99,
    name: "Rahul",
    bib_number: "SUD-2027-00",
    email: "rahul@example.com",
    category: {
      id: 2,
      name: "10K",
      target_distance_km: "10.00",
      target_steps: 500,
      description: "Half challenge for rural healthcare"
    },
    avatar_color: "#E11D48",
    avatar_id: "runner_01",
    avatar_seed: "100",
    gender: "male",
    city: "Bengaluru",
    is_logged_in_user: true,
    step_progress: {
      id: 99,
      total_eligible_contributions: "1250.00",
      steps_earned: 250,
      completion_percentage: "50.00",
      current_rank: 7,
      rank_change: 3
    }
  },
  nearby_runners: mockParticipants.filter(p => !p.is_logged_in_user),
  runners_ahead_count: 34,
  runners_behind_count: 80,
  next_achievement: {
    title: "75% Final Stretch",
    required_percentage: 75,
    description: "Just 125 more steps (₹625 in supporter donations) to reach the 75% milestone!"
  },
  community_stats: {
    total_steps: 124800,
    total_funds_raised: 624000,
    total_participants: 115,
    active_cities: 12
  }
};

export const mockLeaderboardData: LeaderboardResponse = {
  podium: [
    mockParticipants[0], // 1st
    mockParticipants[1], // 2nd
    mockParticipants[2], // 3rd
  ],
  leaderboard: mockParticipants,
  current_user_summary: mockParticipants.find(p => p.is_logged_in_user) || mockParticipants[6],
  pagination: {
    page: 1,
    page_size: 10,
    total_count: mockParticipants.length,
    total_pages: Math.ceil(mockParticipants.length / 10)
  }
};

export const mockAchievementsData: AchievementsResponse = {
  participant: mockOverviewData.participant,
  milestone_progression: {
    starter_25: true,
    halfway_50: true,
    final_stretch_75: false,
    finisher_100: false,
    current_percentage: 50.0
  },
  badges: [
    {
      id: 1,
      code: "START_25",
      title: "First Mile Hero",
      description: "Crossed 25% of race target",
      required_percentage: 25,
      badge_color: "blue",
      icon_name: "compass",
      is_unlocked: true
    },
    {
      id: 2,
      code: "HALF_50",
      title: "Halfway Champion",
      description: "Reached 50% milestone",
      required_percentage: 50,
      badge_color: "emerald",
      icon_name: "award",
      is_unlocked: true
    },
    {
      id: 3,
      code: "STRETCH_75",
      title: "Endurance Master",
      description: "Reached 75% final stretch",
      required_percentage: 75,
      badge_color: "purple",
      icon_name: "flame",
      is_unlocked: false
    },
    {
      id: 4,
      code: "FINISHER_100",
      title: "Finish Line Victor",
      description: "Conquered 100% marathon distance",
      required_percentage: 100,
      badge_color: "amber",
      icon_name: "trophy",
      is_unlocked: false
    }
  ],
  certificate: {
    id: 1,
    certificate_code: "SUD-CERT-2027-00",
    issue_date: "2027-02-15",
    is_issued: false,
    download_url: ""
  },
  gift_tracking: {
    id: 1,
    item_name: "Official Sudharva Finisher Kit & Medal",
    tracking_number: "BD-9823412",
    courier_partner: "Blue Dart Logistics",
    status: "PROCESSING",
    shipping_address: "12/4 Koramangala 4th Block, Bengaluru, KA 560034",
    estimated_delivery: "2027-02-25"
  },
  recent_activity: [
    {
      type: "CONTRIBUTION",
      title: "Priya Sharma donated ₹500",
      description: "Propelled Rahul by +100 steps",
      timestamp: "10 mins ago"
    },
    {
      type: "MILESTONE",
      title: "Halfway Champion Unlocked",
      description: "Reached 50% of the 10K goal",
      timestamp: "2 hours ago"
    }
  ]
};
