# SUDHARVA MARATHON 2027 — 3D RUNNER AVATAR ASSETS

This directory holds the real 3D GLB/glTF character assets for the marathon runner avatar system.

## Expected Directory Structure

```
public/
  models/
    avatars/
      runner_01.glb  # A1 - Arjun (Blue jersey #101, black shorts, athletic build)
      runner_02.glb  # A2 - Neha (Pink jersey #102, black shorts, visor/ponytail)
      runner_03.glb  # A3 - Dev (Yellow jersey #103, black shorts, neck headphones)
      runner_04.glb  # A4 - Kavya (Purple jersey #104, athletic leggings, phone armband)
      runner_05.glb  # A5 - Isha (Teal/cyan jersey #105, black running shorts, visor cap)
      runner_06.glb  # A6 - Vikram (Maroon jersey #106, black shorts, running headband)
      runner_07.glb  # A7 - Meera (Orange jersey #107, leggings, sport sunglasses)
      runner_08.glb  # A8 - Rohan (Navy blue jersey #108, black shorts, running cap)
      runner_09.glb  # A9 - Ananya (Lavender jersey #109, dark leggings, braided hair)
      runner_10.glb  # A10 - Aditya (Lime green jersey #110, dark shorts, sport shades)
```

## Technical Specification for 3D Models

1. **File Format**: Binary glTF (`.glb`).
2. **Polycount**: 8,000 – 18,000 triangles per runner (optimized for WebGL/mobile 60fps).
3. **Rigging**: Humanoid skeleton with standard humanoid bone naming:
   - Root / Hips, Spine, Spine1, Chest, Neck, Head
   - LeftUpLeg, LeftLeg, LeftFoot, LeftToeBase
   - RightUpLeg, RightLeg, RightFoot, RightToeBase
   - LeftShoulder, LeftArm, LeftForeArm, LeftHand
   - RightShoulder, RightArm, RightForeArm, RightHand
4. **Animation**: At least one seamless looped running animation named `Run` or `Running` (60fps, in-place forward running cycle).
5. **Materials**: PBR Metallic-Roughness materials. Separate material slots for:
   - `Jersey` or `Shirt` (allows deterministic color tinting)
   - `Shorts` or `Pants`
   - `Shoes`
   - `Skin`
   - `Hair`
   - `Accessories` (glasses, headband, cap, headphones)
6. **Fallback Behavior**:
   When any `.glb` file is not present in this directory, the `RunnerAvatar` component automatically and seamlessly renders a high-fidelity stylized procedural 3D runner archetype matched to the exact identity, colors, bib number, and proportions of that runner from the reference sheet.
