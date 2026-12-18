import type { RewardId } from '../lib/rewards';

// The 3D reward pictures, made for this app in Google Flow (src/assets/rewards/<id>.webp).
export const REWARD_ART = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/rewards/*.webp', { eager: true, import: 'default' }))
    .map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.webp'.length), url]),
) as Record<RewardId, string>;
