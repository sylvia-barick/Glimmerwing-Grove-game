import Phaser from 'phaser';

export interface AnimManifest {
  origin: [number, number];
  textureSize: [number, number];
  contentBox: [number, number, number, number];
  cycleSeconds?: number;
  strideHeights?: number;
  durationSeconds?: number;
}

const DEFAULT_META: AnimManifest = {
  origin: [0.5, 0.92],
  textureSize: [128, 128],
  contentBox: [32, 24, 96, 118],
};

export const ANIM_KEYS = [
  'fairy_idle',
  'fairy_run',
  'fairy_jump',
  'fairy_double_jump',
  'fairy_cast',
  'fairy_hurt',
  'wisp_move',
  'wisp_pop',
] as const;

export type AnimKey = (typeof ANIM_KEYS)[number];

export function readAnimMeta(scene: Phaser.Scene, key: string): AnimManifest {
  const data = scene.cache.json.get(`${key}__anims`) as Record<string, unknown> | undefined;
  if (!data) return DEFAULT_META;
  const origin = Array.isArray(data.origin) && data.origin.length === 2
    ? [Number(data.origin[0]), Number(data.origin[1])] as [number, number]
    : DEFAULT_META.origin;
  const textureSize = Array.isArray(data.textureSize) && data.textureSize.length === 2
    ? [Number(data.textureSize[0]), Number(data.textureSize[1])] as [number, number]
    : DEFAULT_META.textureSize;
  const contentBox = Array.isArray(data.contentBox) && data.contentBox.length === 4
    ? [
        Number(data.contentBox[0]),
        Number(data.contentBox[1]),
        Number(data.contentBox[2]),
        Number(data.contentBox[3]),
      ] as [number, number, number, number]
    : DEFAULT_META.contentBox;
  return {
    origin,
    textureSize,
    contentBox,
    cycleSeconds: typeof data.cycleSeconds === 'number' ? data.cycleSeconds : undefined,
    strideHeights: typeof data.strideHeights === 'number' ? data.strideHeights : undefined,
    durationSeconds: typeof data.durationSeconds === 'number' ? data.durationSeconds : undefined,
  };
}

/**
 * Syncs a Phaser Arcade Sprite's origin and physics body offset for the active animation
 * so feet stay aligned to platforms across differently padded POT animation clips.
 */
export function syncAnimatedSpriteBody(
  scene: Phaser.Scene,
  sprite: Phaser.Physics.Arcade.Sprite,
  animKey: string,
  bodyW: number,
  bodyH: number
): void {
  const meta = readAnimMeta(scene, animKey);
  sprite.setOrigin(meta.origin[0], meta.origin[1]);
  const body = sprite.body as Phaser.Physics.Arcade.Body | null;
  if (!body) return;
  const frameW = sprite.frame?.realWidth || meta.textureSize[0];
  const frameH = sprite.frame?.realHeight || meta.textureSize[1];
  body.setSize(bodyW, bodyH, false);
  const offsetX = Math.round((frameW - bodyW) / 2);
  const offsetY = Math.round(meta.origin[1] * frameH - bodyH);
  body.setOffset(offsetX, offsetY);
}
