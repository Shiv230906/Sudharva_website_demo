/**
 * SUDHARVA MARATHON 2027 — BASE AVATAR ARCHETYPES (10 RUNNERS)
 * Matches the official reference library:
 * A1 Arjun, A2 Neha, A3 Dev, A4 Kavya, A5 Isha,
 * A6 Vikram, A7 Meera, A8 Rohan, A9 Ananya, A10 Aditya
 */

export interface AvatarAppearanceConfig {
  jerseyColor: string;
  shortsColor: string;
  shoeColor: string;
  skinColor: string;
  hairColor: string;
  bibNumber: string;
  bibColor: string;
  hasVisor?: boolean;
  hasHeadband?: boolean;
  hasHeadphones?: boolean;
  hasSunglasses?: boolean;
  hasArmband?: boolean;
  hasLeggings?: boolean;
}

export interface AvatarArchetype {
  id: string; // e.g. "runner_01"
  name: string;
  code: string; // e.g. "A1"
  gender: 'male' | 'female';
  defaults: AvatarAppearanceConfig;
}

export const AVATAR_ARCHETYPES: Record<string, AvatarArchetype> = {
  runner_01: {
    id: 'runner_01',
    name: 'Arjun',
    code: 'A1',
    gender: 'male',
    defaults: {
      jerseyColor: '#2563EB', // Blue
      shortsColor: '#1E293B', // Charcoal black
      shoeColor: '#3B82F6',
      skinColor: '#C68B59',
      hairColor: '#1C1917',
      bibNumber: '101',
      bibColor: '#FFFFFF',
    },
  },
  runner_02: {
    id: 'runner_02',
    name: 'Neha',
    code: 'A2',
    gender: 'female',
    defaults: {
      jerseyColor: '#EC4899', // Bright Pink
      shortsColor: '#1E293B',
      shoeColor: '#F43F5E',
      skinColor: '#E0A899',
      hairColor: '#292524',
      bibNumber: '102',
      bibColor: '#FFFFFF',
      hasVisor: true,
    },
  },
  runner_03: {
    id: 'runner_03',
    name: 'Dev',
    code: 'A3',
    gender: 'male',
    defaults: {
      jerseyColor: '#EAB308', // Athletic Yellow
      shortsColor: '#1E293B',
      shoeColor: '#FACC15',
      skinColor: '#BD8352',
      hairColor: '#1C1917',
      bibNumber: '103',
      bibColor: '#FFFFFF',
      hasHeadphones: true,
    },
  },
  runner_04: {
    id: 'runner_04',
    name: 'Kavya',
    code: 'A4',
    gender: 'female',
    defaults: {
      jerseyColor: '#8B5CF6', // Purple
      shortsColor: '#311042',
      shoeColor: '#A855F7',
      skinColor: '#D49B72',
      hairColor: '#1C1917',
      bibNumber: '104',
      bibColor: '#FFFFFF',
      hasLeggings: true,
      hasArmband: true,
    },
  },
  runner_05: {
    id: 'runner_05',
    name: 'Isha',
    code: 'A5',
    gender: 'female',
    defaults: {
      jerseyColor: '#0D9488', // Teal / Cyan
      shortsColor: '#1E293B',
      shoeColor: '#14B8A6',
      skinColor: '#E2AC98',
      hairColor: '#292524',
      bibNumber: '105',
      bibColor: '#FFFFFF',
      hasVisor: true,
    },
  },
  runner_06: {
    id: 'runner_06',
    name: 'Vikram',
    code: 'A6',
    gender: 'male',
    defaults: {
      jerseyColor: '#991B1B', // Maroon
      shortsColor: '#1E293B',
      shoeColor: '#B91C1C',
      skinColor: '#B47A48',
      hairColor: '#1C1917',
      bibNumber: '106',
      bibColor: '#FFFFFF',
      hasHeadband: true,
    },
  },
  runner_07: {
    id: 'runner_07',
    name: 'Meera',
    code: 'A7',
    gender: 'female',
    defaults: {
      jerseyColor: '#EA580C', // Orange
      shortsColor: '#334155',
      shoeColor: '#F97316',
      skinColor: '#CF9574',
      hairColor: '#3B271A',
      bibNumber: '107',
      bibColor: '#FFFFFF',
      hasLeggings: true,
      hasSunglasses: true,
    },
  },
  runner_08: {
    id: 'runner_08',
    name: 'Rohan',
    code: 'A8',
    gender: 'male',
    defaults: {
      jerseyColor: '#1D4ED8', // Navy Blue
      shortsColor: '#1E293B',
      shoeColor: '#60A5FA',
      skinColor: '#C68B59',
      hairColor: '#1C1917',
      bibNumber: '108',
      bibColor: '#FFFFFF',
      hasVisor: true, // running cap
    },
  },
  runner_09: {
    id: 'runner_09',
    name: 'Ananya',
    code: 'A9',
    gender: 'female',
    defaults: {
      jerseyColor: '#A78BFA', // Lavender
      shortsColor: '#1E1B4B',
      shoeColor: '#C4B5FD',
      skinColor: '#DEAA93',
      hairColor: '#292524',
      bibNumber: '109',
      bibColor: '#FFFFFF',
      hasLeggings: true,
      hasArmband: true,
    },
  },
  runner_10: {
    id: 'runner_10',
    name: 'Aditya',
    code: 'A10',
    gender: 'male',
    defaults: {
      jerseyColor: '#65A30D', // Lime Green
      shortsColor: '#1E293B',
      shoeColor: '#84CC16',
      skinColor: '#BA7F50',
      hairColor: '#1C1917',
      bibNumber: '110',
      bibColor: '#FFFFFF',
      hasSunglasses: true,
    },
  },
  runner_11: {
    id: 'runner_11',
    name: 'Kiran',
    code: 'A11',
    gender: 'male',
    defaults: {
      jerseyColor: '#0284C7', // Sky Blue
      shortsColor: '#0F172A',
      shoeColor: '#38BDF8',
      skinColor: '#C88D5E',
      hairColor: '#1C1917',
      bibNumber: '111',
      bibColor: '#FFFFFF',
    },
  },
  runner_12: {
    id: 'runner_12',
    name: 'Diya',
    code: 'A12',
    gender: 'female',
    defaults: {
      jerseyColor: '#DB2777', // Magenta
      shortsColor: '#1E293B',
      shoeColor: '#F472B6',
      skinColor: '#DCA38E',
      hairColor: '#292524',
      bibNumber: '112',
      bibColor: '#FFFFFF',
      hasLeggings: true,
    },
  },
  runner_13: {
    id: 'runner_13',
    name: 'Kabir',
    code: 'A13',
    gender: 'male',
    defaults: {
      jerseyColor: '#4F46E5', // Indigo
      shortsColor: '#1E293B',
      shoeColor: '#818CF8',
      skinColor: '#B87E52',
      hairColor: '#1C1917',
      bibNumber: '113',
      bibColor: '#FFFFFF',
      hasArmband: true,
    },
  },
  runner_14: {
    id: 'runner_14',
    name: 'Tara',
    code: 'A14',
    gender: 'female',
    defaults: {
      jerseyColor: '#059669', // Emerald
      shortsColor: '#1E293B',
      shoeColor: '#34D399',
      skinColor: '#DFAC96',
      hairColor: '#292524',
      bibNumber: '114',
      bibColor: '#FFFFFF',
      hasVisor: true,
    },
  },
};

export const VALID_AVATAR_IDS = Object.keys(AVATAR_ARCHETYPES);

/**
 * Deterministically resolves a valid base avatar archetype (runner_01..runner_14).
 * Invalid or legacy IDs (e.g. runner_00 / Running.fbx) are deterministically reassigned.
 */
export function getAvatarArchetype(
  avatarId?: string,
  participantId?: number | string,
  avatarSeed?: number | string
): AvatarArchetype {
  if (avatarId && AVATAR_ARCHETYPES[avatarId]) {
    return AVATAR_ARCHETYPES[avatarId];
  }
  const seedStr = `${participantId ?? 1}:${avatarSeed ?? 0}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const index = hash % VALID_AVATAR_IDS.length;
  return AVATAR_ARCHETYPES[VALID_AVATAR_IDS[index]];
}
