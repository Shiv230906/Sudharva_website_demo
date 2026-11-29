import { DashboardOverviewData, LeaderboardResponse, AchievementsResponse, LeaderboardEntry } from '../types';

export const mockParticipants: LeaderboardEntry[] = [
  {
    id: 2,
    name: "Arjun",
    bib_number: "SUD-2027-02",
    category_name: "10K",
    target_steps: 10000,
    steps_earned: 9800,
    completion_percentage: 98.0,
    rank: 1,
    rank_change: 1,
    avatar_color: "#8B5CF6",
    city: "Mumbai",
    is_logged_in_user: false
  },
  {
    id: 3,
    name: "Neha",
    bib_number: "SUD-2027-03",
    category_name: "10K",
    target_steps: 10000,
    steps_earned: 9400,
    completion_percentage: 94.0,
    rank: 2,
    rank_change: -1,
    avatar_color: "#3B82F6",
    city: "Delhi",
    is_logged_in_user: false
  },
  {
    id: 1,
    name: "Rahul",
    bib_number: "SUD-2027-01",
    category_name: "10K",
    target_steps: 10000,
    steps_earned: 9000,
    completion_percentage: 90.0,
    rank: 3,
    rank_change: 2,
    avatar_color: "#EC4899",
    city: "Bengaluru",
    is_logged_in_user: true
  },
  {
    id: 4,
    name: "Kavya",
    bib_number: "SUD-2027-04",
    category_name: "10K",
    target_steps: 10000,
    steps_earned: 8000,
    completion_percentage: 80.0,
    rank: 4,
    rank_change: 0,
    avatar_color: "#10B981",
    city: "Chennai",
    is_logged_in_user: false
  },
  {
    id: 6,
    name: "Dev",
    bib_number: "SUD-2027-06",
    category_name: "10K",
    target_steps: 10000,
    steps_earned: 6600,
    completion_percentage: 66.0,
    rank: 5,
    rank_change: 1,
    avatar_color: "#6366F1",
    city: "Hyderabad",
    is_logged_in_user: false
  },
  {
    id: 9,
    name: "Ananya",
    bib_number: "SUD-2027-09",
    category_name: "10K",
    target_steps: 10000,
    steps_earned: 6400,
    completion_percentage: 64.0,
    rank: 6,
    rank_change: -1,
    avatar_color: "#14B8A6",
    city: "Ahmedabad",
    is_logged_in_user: false
  },
  {
    id: 8,
    name: "Rohan",
    bib_number: "SUD-2027-08",
    category_name: "5K",
    target_steps: 5000,
    steps_earned: 5000,
    completion_percentage: 100.0,
    rank: 7,
    rank_change: 0,
    avatar_color: "#A855F7",
    city: "Jaipur",
    is_logged_in_user: false
  },
  {
    id: 5,
    name: "Meera",
    bib_number: "SUD-2027-05",
    category_name: "5K",
    target_steps: 5000,
    steps_earned: 4000,
    completion_percentage: 80.0,
    rank: 8,
    rank_change: -1,
    avatar_color: "#F43F5E",
    city: "Pune",
    is_logged_in_user: false
  },
  {
    id: 7,
    name: "Isha",
    bib_number: "SUD-2027-07",
    category_name: "21K",
    target_steps: 21000,
    steps_earned: 15000,
    completion_percentage: 71.43,
    rank: 9,
    rank_change: 1,
    avatar_color: "#06B6D4",
    city: "Kolkata",
    is_logged_in_user: false
  },
  {
    id: 10,
    name: "Vikram",
    bib_number: "SUD-2027-10",
    category_name: "21K",
    target_steps: 21000,
    steps_earned: 15000,
    completion_percentage: 71.43,
    rank: 10,
    rank_change: 0,
    avatar_color: "#F59E0B",
    city: "Chandigarh",
    is_logged_in_user: false
  }
];

export const mockOverviewData: DashboardOverviewData = {
  participant: {
    id: 1,
    name: "Rahul",
    bib_number: "SUD-2027-01",
    email: "rahul@example.com",
    category: {
      id: 2,
      name: "10K",
      target_distance_km: "10.00",
      target_steps: 10000,
      description: "Half challenge for rural healthcare"
    },
    avatar_color: "#EC4899",
    gender: "male",
    city: "Bengaluru",
    is_logged_in_user: true,
    step_progress: {
      id: 1,
      total_eligible_contributions: "45000.00",
      steps_earned: 9000,
      completion_percentage: "90.00",
      current_rank: 3,
      rank_change: 2
    }
  },
  nearby_runners: [
    mockParticipants[0], // Arjun #1
    mockParticipants[1], // Neha #2
    mockParticipants[3], // Kavya #4
    mockParticipants[4], // Dev #5
  ],
  next_achievement: {
    title: "100% Finisher",
    required_percentage: 100,
    description: "Just 1,000 more steps (₹5,000 in supporter donations) to conquer the 10K finish line!"
  },
  community_stats: {
    total_steps: 79200,
    total_funds_raised: 396000,
    total_participants: 10,
    active_cities: 8
  }
};

export const mockLeaderboardData: LeaderboardResponse = {
  podium: [
    mockParticipants[0], // 1st
    mockParticipants[1], // 2nd
    mockParticipants[2], // 3rd
  ],
  leaderboard: mockParticipants,
  current_user_summary: mockParticipants[2], // Rahul
  pagination: {
    page: 1,
    page_size: 10,
    total_count: 10,
    total_pages: 1
  }
};

export const mockAchievementsData: AchievementsResponse = {
  participant: mockOverviewData.participant,
  milestone_progression: {
    starter_25: true,
    halfway_50: true,
    final_stretch_75: true,
    finisher_100: false,
    current_percentage: 90.0
  },
  badges: [
    {
      id: 1,
      code: "STARTER",
      title: "25% Starter",
      description: "Completed your first quarter of the marathon journey!",
      required_percentage: 25.0,
      badge_color: "#3B82F6",
      icon_name: "starter",
      is_unlocked: true
    },
    {
      id: 2,
      code: "HALFWAY",
      title: "50% Halfway Hero",
      description: "Crossed the midpoint! More than halfway to the finish line.",
      required_percentage: 50.0,
      badge_color: "#8B5CF6",
      icon_name: "halfway",
      is_unlocked: true
    },
    {
      id: 3,
      code: "FINAL_STRETCH",
      title: "75% Final Stretch",
      description: "Into the final phase! Eyes firmly set on victory.",
      required_percentage: 75.0,
      badge_color: "#EC4899",
      icon_name: "stretch",
      is_unlocked: true
    },
    {
      id: 4,
      code: "FINISHER",
      title: "100% Finisher",
      description: "Celebrated champion! You finished the Sudharva Marathon.",
      required_percentage: 100.0,
      badge_color: "#10B981",
      icon_name: "finisher",
      is_unlocked: false
    },
    {
      id: 5,
      code: "COMMUNITY_HERO",
      title: "Community Trailblazer",
      description: "Inspired over 15 unique donors to back your run.",
      required_percentage: 40.0,
      badge_color: "#6366F1",
      icon_name: "community",
      is_unlocked: true
    },
    {
      id: 6,
      code: "IMPACT_DYNAMO",
      title: "Impact Dynamo",
      description: "Pledged maximum community engagement and continuous pace.",
      required_percentage: 60.0,
      badge_color: "#F43F5E",
      icon_name: "dynamo",
      is_unlocked: true
    }
  ],
  certificate: {
    id: 1,
    certificate_code: "SUD-2027-SUD-2027-01",
    issue_date: "2027-02-15",
    is_issued: true,
    download_url: "#"
  },
  gift_tracking: {
    id: 1,
    item_name: "Official Sudharva Finisher Kit & Medal",
    tracking_number: "BD78492019",
    courier_partner: "Blue Dart Logistics",
    status: "DISPATCHED",
    shipping_address: "Brigade Road, Bengaluru, Karnataka, 560025",
    estimated_delivery: "2027-03-02"
  },
  recent_activity: [
    {
      type: "CONTRIBUTION",
      title: "₹15,000 contribution received from Kunal Shah",
      description: "Generated 3,000 steps for your marathon run!",
      timestamp: "2 hours ago"
    },
    {
      type: "CONTRIBUTION",
      title: "₹12,500 contribution received from Aditi Rao",
      description: "Generated 2,500 steps for your marathon run!",
      timestamp: "Yesterday"
    },
    {
      type: "MILESTONE",
      title: "Milestone Reached: 75% Final Stretch",
      description: "Unlocked the bronze and magenta Final Stretch milestone badge!",
      timestamp: "2 days ago"
    }
  ]
};
