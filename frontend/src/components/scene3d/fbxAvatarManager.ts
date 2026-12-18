import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { LeaderboardEntry } from '../../types';

/**
 * Excluded animation-only / Mixamo Beta dummy FBX kept on disk as an optional animation reference,
 * NEVER used as a visible marathon participant avatar.
 */
export const EXCLUDED_ANIMATION_ONLY_FBX = 'Running.fbx';

/**
 * Authoritative 14 valid clothed humanoid Mixamo characters (runner_01 through runner_14).
 */
export const VALID_MIXAMO_AVATAR_FILES = [
  'Running (1).fbx',
  'Running (2).fbx',
  'Running (3).fbx',
  'Running (4).fbx',
  'Running (5).fbx',
  'Running (6).fbx',
  'Running (7).fbx',
  'Running (8).fbx',
  'Running (9).fbx',
  'Running (10).fbx',
  'Running (11).fbx',
  'Running (12).fbx',
  'Running (13).fbx',
  'Running (14).fbx',
] as const;

export const VALID_AVATAR_COUNT = VALID_MIXAMO_AVATAR_FILES.length; // 14

/**
 * Athletic color tint palette applied subtly to garment meshes ONLY when a base model
 * must be reused (e.g. runners 15–25) so adjacent runners look distinct.
 */
const REUSE_TINT_PALETTE = [
  '#38BDF8', // Sky
  '#F472B6', // Pink
  '#FACC15', // Amber/Yellow
  '#34D399', // Emerald
  '#A78BFA', // Lavender
  '#FB923C', // Orange
  '#60A5FA', // Cobalt
  '#2DD4BF', // Teal
];

const TARGET_AVATAR_HEIGHT = 2.30;
const MAX_DIFFUSE_TEXTURE_SIZE = 512;
const MAX_DETAIL_TEXTURE_SIZE = 256;
const MAX_CONCURRENT_LOADS = 2;

export interface CachedFbxModel {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  normalizedScale: number;
  groundOffset: THREE.Vector3;
}

export interface FbxRunnerInstance {
  instance: THREE.Group;
  mixer: THREE.AnimationMixer;
  action: THREE.AnimationAction | null;
  clonedMaterials: THREE.Material[];
}

export interface AssignedRunnerAvatar {
  validAvatarId: string;
  fbxFilename: string;
  variantIndex: number; // 0 = original model appearance, >=1 = subtle garment tint variation
}

const templateCache = new Map<string, Promise<CachedFbxModel>>();
const resolvedCache = new Map<string, CachedFbxModel>();

interface LoadQueueItem {
  url: string;
  priority: number;
  resolve: (model: CachedFbxModel) => void;
  reject: (err: unknown) => void;
}

const loadQueue: LoadQueueItem[] = [];
let activeLoads = 0;
let urgentLoadActive = false;

function deterministicHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Validates and normalizes an avatarId (`runner_01`..`runner_14`).
 * Reassigns invalid/legacy references (such as `runner_00` or `Running.fbx`) deterministically.
 */
export function resolveValidAvatarId(
  avatarId?: string,
  participantId?: string | number,
  avatarSeed?: string | number
): string {
  if (avatarId) {
    const clean = avatarId.trim().toLowerCase();
    if (clean !== 'running.fbx' && clean !== 'runner_00' && clean !== 'runner_0') {
      const match = clean.match(/^runner_0?(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num >= 1 && num <= VALID_AVATAR_COUNT) {
          return `runner_${String(num).padStart(2, '0')}`;
        }
      }
    }
  }

  const hash = deterministicHash(`${participantId ?? 'p'}:${avatarSeed ?? 's'}`);
  const idx = (hash % VALID_AVATAR_COUNT) + 1;
  return `runner_${String(idx).padStart(2, '0')}`;
}

/**
 * Resolves the exact valid FBX filename (`Running (1).fbx`..`Running (14).fbx`)
 * for a participant, never returning `Running.fbx`.
 */
export function getFbxAvatarFile(
  avatarId?: string,
  participantId?: string | number,
  avatarSeed?: string | number
): string {
  const validId = resolveValidAvatarId(avatarId, participantId, avatarSeed);
  const num = parseInt(validId.replace(/\D/g, ''), 10);
  const index = Math.min(VALID_AVATAR_COUNT - 1, Math.max(0, num - 1));
  return VALID_MIXAMO_AVATAR_FILES[index];
}

/**
 * Distributes up to 25+ visible runners cleanly across all 14 valid models:
 * 1. Preserves valid participant assignments where unused models are available or non-adjacent.
 * 2. Ensures all 14 distinct humanoid models are utilized before reusing any model.
 * 3. Avoids placing identical models on consecutive rank/track neighbors.
 * 4. Assigns deterministic `variantIndex` (`>= 1`) when a model is reused so clothing tints differ.
 */
export function assignDistributedAvatars(
  runners: LeaderboardEntry[]
): Map<string | number, AssignedRunnerAvatar> {
  const result = new Map<string | number, AssignedRunnerAvatar>();
  const usedCounts = new Map<string, number>();

  // Process logged-in user first so their assigned character is guaranteed first
  const ordered = [...runners].sort((a, b) => {
    if (a.is_logged_in_user !== b.is_logged_in_user) return a.is_logged_in_user ? -1 : 1;
    return b.steps_earned - a.steps_earned || a.rank - b.rank;
  });

  // Pass 1: Allocate unique unused models first (using existing valid avatar_id when still unused)
  const deferred: LeaderboardEntry[] = [];
  for (const runner of ordered) {
    const preferredId = resolveValidAvatarId(runner.avatar_id, runner.id, runner.avatar_seed);
    if ((usedCounts.get(preferredId) ?? 0) === 0) {
      usedCounts.set(preferredId, 1);
      result.set(runner.id, {
        validAvatarId: preferredId,
        fbxFilename: getFbxAvatarFile(preferredId, runner.id, runner.avatar_seed),
        variantIndex: 0,
      });
    } else {
      deferred.push(runner);
    }
  }

  const allValidIds = Array.from({ length: VALID_AVATAR_COUNT }, (_, i) =>
    `runner_${String(i + 1).padStart(2, '0')}`
  );

  // Track longitudinal neighbors (sorted by progress) to avoid consecutive identical avatars
  const byTrackOrder = [...runners].sort((a, b) => b.steps_earned - a.steps_earned || a.rank - b.rank);
  const trackIndexById = new Map<string | number, number>();
  byTrackOrder.forEach((r, idx) => trackIndexById.set(r.id, idx));

  const getNeighborIds = (runnerId: string | number): Set<string> => {
    const idx = trackIndexById.get(runnerId) ?? -1;
    const neighborModels = new Set<string>();
    for (const delta of [-2, -1, 1, 2]) {
      const nb = byTrackOrder[idx + delta];
      if (nb) {
        const assigned = result.get(nb.id);
        if (assigned) neighborModels.add(assigned.validAvatarId);
      }
    }
    return neighborModels;
  };

  // Pass 2: For remaining runners, exhaust any still-unused models first, then reuse least-used non-adjacent models
  for (const runner of deferred) {
    const preferredId = resolveValidAvatarId(runner.avatar_id, runner.id, runner.avatar_seed);
    const neighborIds = getNeighborIds(runner.id);
    const unused = allValidIds.filter((id) => (usedCounts.get(id) ?? 0) === 0);

    let chosenId: string;
    if (unused.length > 0) {
      const nonAdjacentUnused = unused.filter((id) => !neighborIds.has(id));
      const pool = nonAdjacentUnused.length > 0 ? nonAdjacentUnused : unused;
      const hash = deterministicHash(`${runner.id}:${runner.avatar_seed ?? ''}`);
      chosenId = pool[hash % pool.length];
    } else {
      // All 14 models are already active; reuse preferred if non-adjacent, else pick least-used non-adjacent
      if (!neighborIds.has(preferredId) && (usedCounts.get(preferredId) ?? 0) <= 1) {
        chosenId = preferredId;
      } else {
        const minUse = Math.min(...allValidIds.map((id) => usedCounts.get(id) ?? 0));
        const candidates = allValidIds.filter(
          (id) => (usedCounts.get(id) ?? 0) === minUse && !neighborIds.has(id)
        );
        const fallbackPool = candidates.length > 0
          ? candidates
          : allValidIds.filter((id) => !neighborIds.has(id));
        const finalPool = fallbackPool.length > 0 ? fallbackPool : allValidIds;
        const hash = deterministicHash(`${runner.id}:${runner.avatar_seed ?? ''}`);
        chosenId = finalPool[hash % finalPool.length];
      }
    }

    const prevCount = usedCounts.get(chosenId) ?? 0;
    usedCounts.set(chosenId, prevCount + 1);
    result.set(runner.id, {
      validAvatarId: chosenId,
      fbxFilename: getFbxAvatarFile(chosenId, runner.id, runner.avatar_seed),
      variantIndex: prevCount,
    });
  }

  return result;
}

function optimizeTexture(tex: THREE.Texture | null | undefined, isColorMap: boolean): void {
  if (!tex) return;
  if (isColorMap) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 1;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;

  const maxSize = isColorMap ? MAX_DIFFUSE_TEXTURE_SIZE : MAX_DETAIL_TEXTURE_SIZE;

  const downscale = (img: HTMLImageElement | HTMLCanvasElement) => {
    if (typeof document === 'undefined') return;
    const w = 'naturalWidth' in img ? img.naturalWidth : img.width;
    const h = 'naturalHeight' in img ? img.naturalHeight : img.height;
    if (!w || !h || (w <= maxSize && h <= maxSize)) return;

    const ratio = Math.min(maxSize / w, maxSize / h);
    const targetW = Math.max(64, Math.round(w * ratio));
    const targetH = Math.max(64, Math.round(h * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, targetW, targetH);
    tex.image = canvas;
    tex.needsUpdate = true;
  };

  const img = tex.image as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!img) return;
  if ('complete' in img) {
    if (img.complete && img.naturalWidth > 0) {
      downscale(img);
    } else {
      img.addEventListener('load', () => downscale(img), { once: true });
    }
  } else {
    downscale(img);
  }
}

function prepareTemplateMaterials(fbx: THREE.Group): void {
  const seenTextures = new Set<THREE.Texture>();
  const seenMaterials = new Set<THREE.Material>();

  fbx.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;

    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = true;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((mat) => {
      if (!mat || seenMaterials.has(mat)) return;
      seenMaterials.add(mat);

      const phong = mat as THREE.MeshPhongMaterial;
      if (phong.map && !seenTextures.has(phong.map)) {
        seenTextures.add(phong.map);
        optimizeTexture(phong.map, true);
      }
      if (phong.normalMap && !seenTextures.has(phong.normalMap)) {
        seenTextures.add(phong.normalMap);
        optimizeTexture(phong.normalMap, false);
      }
      if (phong.specularMap && !seenTextures.has(phong.specularMap)) {
        seenTextures.add(phong.specularMap);
        optimizeTexture(phong.specularMap, false);
      }

      if ('shininess' in phong && typeof phong.shininess === 'number') {
        phong.shininess = Math.min(phong.shininess, 28);
      }
      mat.needsUpdate = true;
    });
  });
}

function computeNormalizedTransform(fbx: THREE.Group): {
  normalizedScale: number;
  groundOffset: THREE.Vector3;
} {
  fbx.position.set(0, 0, 0);
  fbx.rotation.set(0, 0, 0);
  fbx.scale.set(1, 1, 1);
  fbx.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(fbx);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rawHeight = size.y;
  const normalizedScale =
    rawHeight > 0.01 && Number.isFinite(rawHeight)
      ? TARGET_AVATAR_HEIGHT / rawHeight
      : 0.0125;

  const groundOffset = new THREE.Vector3(
    -center.x * normalizedScale,
    -box.min.y * normalizedScale,
    -center.z * normalizedScale
  );

  return { normalizedScale, groundOffset };
}

function processQueue(): void {
  const limit = urgentLoadActive ? 1 : MAX_CONCURRENT_LOADS;
  while (activeLoads < limit && loadQueue.length > 0) {
    loadQueue.sort((a, b) => b.priority - a.priority);
    const job = loadQueue.shift();
    if (!job) break;

    const isUrgent = job.priority >= 90;
    if (isUrgent) urgentLoadActive = true;

    activeLoads++;
    const loader = new FBXLoader();

    loader.load(
      job.url,
      (fbx) => {
        try {
          prepareTemplateMaterials(fbx);
          const { normalizedScale, groundOffset } = computeNormalizedTransform(fbx);

          const model: CachedFbxModel = {
            scene: fbx,
            animations: fbx.animations || [],
            normalizedScale,
            groundOffset,
          };

          resolvedCache.set(job.url, model);
          setTimeout(() => {
            activeLoads--;
            if (isUrgent) urgentLoadActive = false;
            job.resolve(model);
            processQueue();
          }, 20);
        } catch (parseErr) {
          activeLoads--;
          if (isUrgent) urgentLoadActive = false;
          templateCache.delete(job.url);
          job.reject(parseErr);
          processQueue();
        }
      },
      undefined,
      (err) => {
        console.error(`[FbxAvatarManager] Failed to load FBX model from ${job.url}:`, err);
        activeLoads--;
        if (isUrgent) urgentLoadActive = false;
        templateCache.delete(job.url);
        job.reject(err);
        processQueue();
      }
    );
  }
}

export function isFbxTemplateCached(filename: string): boolean {
  const url = `/models/marathon/avatars/${encodeURIComponent(filename)}`;
  return resolvedCache.has(url);
}

export function loadFbxTemplate(filename: string, priority = 0): Promise<CachedFbxModel> {
  // Safety guard: never load excluded Beta robot FBX
  const safeFile = filename === EXCLUDED_ANIMATION_ONLY_FBX ? VALID_MIXAMO_AVATAR_FILES[0] : filename;
  const url = `/models/marathon/avatars/${encodeURIComponent(safeFile)}`;

  const resolved = resolvedCache.get(url);
  if (resolved) {
    return Promise.resolve(resolved);
  }

  const queued = loadQueue.find((item) => item.url === url);
  if (queued && priority > queued.priority) {
    queued.priority = priority;
  }

  if (!templateCache.has(url)) {
    const promise = new Promise<CachedFbxModel>((resolve, reject) => {
      loadQueue.push({ url, priority, resolve, reject });
      processQueue();
    });
    templateCache.set(url, promise);
  }

  return templateCache.get(url)!;
}

export function preloadFbxAvatar(
  avatarId?: string,
  participantId?: string | number,
  priority = 100
): void {
  if (typeof window === 'undefined') return;
  const filename = getFbxAvatarFile(avatarId, participantId);
  loadFbxTemplate(filename, priority).catch(() => {});
}

/**
 * Clones a cached FBX template using SkeletonUtils.clone, applies bounding-box
 * scale & origin normalization, applies optional subtle garment color tint when
 * a base model is reused (`variantIndex > 0`), and initializes frame 0.
 */
export function instantiateFbxRunner(
  template: CachedFbxModel,
  playbackSpeed = 1.0,
  phaseOffset = 0,
  variantIndex = 0,
  tintHex?: string
): FbxRunnerInstance {
  const wrapper = new THREE.Group();
  const cloned = SkeletonUtils.clone(template.scene) as THREE.Group;

  cloned.scale.setScalar(template.normalizedScale);
  cloned.position.copy(template.groundOffset);
  cloned.rotation.set(0, 0, 0);
  wrapper.add(cloned);

  const clonedMaterials: THREE.Material[] = [];

  if (variantIndex > 0) {
    const targetHex = tintHex || REUSE_TINT_PALETTE[(variantIndex - 1) % REUSE_TINT_PALETTE.length];
    const tintColor = new THREE.Color(targetHex);

    cloned.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const nameLower = mesh.name.toLowerCase();
      const isGarment =
        nameLower.includes('shirt') ||
        nameLower.includes('top') ||
        nameLower.includes('hood') ||
        nameLower.includes('sweater') ||
        nameLower.includes('suit') ||
        nameLower.includes('coat') ||
        nameLower.includes('cloth');

      if (isGarment && mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const cm = m.clone() as THREE.MeshPhongMaterial;
            if (cm.color) cm.color.lerp(tintColor, 0.42);
            clonedMaterials.push(cm);
            return cm;
          });
        } else {
          const cm = mesh.material.clone() as THREE.MeshPhongMaterial;
          if (cm.color) cm.color.lerp(tintColor, 0.42);
          clonedMaterials.push(cm);
          mesh.material = cm;
        }
      }
    });
  }

  const mixer = new THREE.AnimationMixer(cloned);

  let runClip = template.animations.find(
    (a) => a.name === 'mixamo.com' || a.name.toLowerCase().includes('run')
  );
  if (!runClip && template.animations.length > 0) {
    runClip = template.animations[0];
  }

  let action: THREE.AnimationAction | null = null;
  if (runClip) {
    action = mixer.clipAction(runClip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.timeScale = playbackSpeed;
    action.time = phaseOffset % Math.max(0.1, runClip.duration);
    action.play();
    mixer.update(0);
    wrapper.updateMatrixWorld(true);
  }

  return {
    instance: wrapper,
    mixer,
    action,
    clonedMaterials,
  };
}

export function disposeFbxRunner(runner: FbxRunnerInstance | null): void {
  if (!runner) return;
  try {
    runner.mixer.stopAllAction();
    runner.mixer.uncacheRoot(runner.instance);
    runner.clonedMaterials.forEach((m) => m.dispose());
  } catch {
    // Ignore disposal edge cases
  }
}
