import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const MIXAMO_AVATAR_FILES = [
  'Running.fbx',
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

/**
 * Target human height in meters across all avatars regardless of FBX authoring scale.
 * Running (3).fbx is ~378 raw units while others are ~176 raw units; bounding-box
 * normalization guarantees every runner renders at a consistent ~1.95 m athletic height.
 */
const TARGET_AVATAR_HEIGHT = 1.95;
const MAX_TEXTURE_SIZE = 1024;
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
}

// Shared in-memory cache so each unique FBX is fetched & parsed at most once
const templateCache = new Map<string, Promise<CachedFbxModel>>();
const resolvedCache = new Map<string, CachedFbxModel>();

// Priority-aware download/parse queue to prevent main-thread freezes & WebGL OOM
interface LoadQueueItem {
  url: string;
  priority: number;
  resolve: (model: CachedFbxModel) => void;
  reject: (err: unknown) => void;
}

const loadQueue: LoadQueueItem[] = [];
let activeLoads = 0;

/**
 * Downscale oversized embedded textures on the template once so GPU VRAM stays
 * well within desktop & mobile WebGL limits (prevents blackouts / context loss).
 */
function optimizeTexture(tex: THREE.Texture | null | undefined, isColorMap: boolean): void {
  if (!tex) return;
  if (isColorMap) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 2;

  const downscale = (img: HTMLImageElement | HTMLCanvasElement) => {
    if (typeof document === 'undefined') return;
    const w = 'naturalWidth' in img ? img.naturalWidth : img.width;
    const h = 'naturalHeight' in img ? img.naturalHeight : img.height;
    if (!w || !h || (w <= MAX_TEXTURE_SIZE && h <= MAX_TEXTURE_SIZE)) return;

    const ratio = Math.min(MAX_TEXTURE_SIZE / w, MAX_TEXTURE_SIZE / h);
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

/**
 * Normalizes material shading & optimizes textures on a loaded FBX template.
 */
function prepareTemplateMaterials(fbx: THREE.Group): void {
  const seenTextures = new Set<THREE.Texture>();
  const seenMaterials = new Set<THREE.Material>();

  fbx.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;

    // Skinned 150k-vertex shadow casting causes severe GPU stalls; use ground contact discs instead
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

      // Lift pure-black Mixamo specular/diffuse edge shading subtly so dark clothes separate from asphalt
      if ('shininess' in phong && typeof phong.shininess === 'number') {
        phong.shininess = Math.min(phong.shininess, 28);
      }
      mat.needsUpdate = true;
    });
  });
}

/**
 * Computes exact bounding-box scale & origin grounding so every avatar matches TARGET_AVATAR_HEIGHT
 * and stands cleanly on Y = 0 regardless of authoring units.
 */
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
      : 0.0105;

  const groundOffset = new THREE.Vector3(
    -center.x * normalizedScale,
    -box.min.y * normalizedScale,
    -center.z * normalizedScale
  );

  return { normalizedScale, groundOffset };
}

function processQueue(): void {
  while (activeLoads < MAX_CONCURRENT_LOADS && loadQueue.length > 0) {
    loadQueue.sort((a, b) => b.priority - a.priority);
    const job = loadQueue.shift();
    if (!job) break;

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
          // Yield a frame before resolving so animations & UI remain smooth
          setTimeout(() => {
            activeLoads--;
            job.resolve(model);
            processQueue();
          }, 16);
        } catch (parseErr) {
          activeLoads--;
          templateCache.delete(job.url);
          job.reject(parseErr);
          processQueue();
        }
      },
      undefined,
      (err) => {
        console.error(`[FbxAvatarManager] Failed to load FBX model from ${job.url}:`, err);
        activeLoads--;
        templateCache.delete(job.url);
        job.reject(err);
        processQueue();
      }
    );
  }
}

/**
 * Resolves the deterministic FBX filename for a given participant.
 */
export function getFbxAvatarFile(avatarId?: string, participantId?: string | number): string {
  if (avatarId) {
    const num = parseInt(avatarId.replace(/\D/g, ''), 10);
    if (!isNaN(num) && num >= 0 && num < MIXAMO_AVATAR_FILES.length) {
      return MIXAMO_AVATAR_FILES[num];
    }
  }

  const idNum =
    typeof participantId === 'number'
      ? participantId
      : typeof participantId === 'string'
        ? participantId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
        : 0;

  const index = Math.abs(idNum) % MIXAMO_AVATAR_FILES.length;
  return MIXAMO_AVATAR_FILES[index];
}

export function isFbxTemplateCached(filename: string): boolean {
  const url = `/models/marathon/avatars/${encodeURIComponent(filename)}`;
  return resolvedCache.has(url);
}

/**
 * Loads and caches an FBX template by filename using the priority concurrency queue.
 */
export function loadFbxTemplate(filename: string, priority = 0): Promise<CachedFbxModel> {
  const url = `/models/marathon/avatars/${encodeURIComponent(filename)}`;

  const resolved = resolvedCache.get(url);
  if (resolved) {
    return Promise.resolve(resolved);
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

/**
 * Clones a cached FBX template using SkeletonUtils.clone, applies bounding-box
 * scale & origin normalization, and advances frame 0 so the character never pops in T-pose.
 */
export function instantiateFbxRunner(
  template: CachedFbxModel,
  playbackSpeed = 1.0,
  phaseOffset = 0
): FbxRunnerInstance {
  const wrapper = new THREE.Group();
  const cloned = SkeletonUtils.clone(template.scene) as THREE.Group;

  cloned.scale.setScalar(template.normalizedScale);
  cloned.position.copy(template.groundOffset);
  cloned.rotation.set(0, 0, 0);
  wrapper.add(cloned);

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
    // Advance immediately so first rendered frame is already in running pose
    mixer.update(0);
    wrapper.updateMatrixWorld(true);
  }

  return {
    instance: wrapper,
    mixer,
    action,
  };
}

/**
 * Cleanly stops and uncaches an FBX runner's AnimationMixer on unmount.
 */
export function disposeFbxRunner(runner: FbxRunnerInstance | null): void {
  if (!runner) return;
  try {
    runner.mixer.stopAllAction();
    runner.mixer.uncacheRoot(runner.instance);
  } catch {
    // Ignore disposal edge cases during teardown
  }
}
