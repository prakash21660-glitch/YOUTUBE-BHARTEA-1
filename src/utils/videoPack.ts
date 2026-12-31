import type { BharteaItem } from './bharteaStore';

export const VIDEO_PACK_CATEGORIES: readonly string[] = [];

export type VideoPackCategory = string;

export const LEGACY_ENGLISH_VIDEO_CATEGORIES = [
  'Study Tips',
  'Discipline',
  'Motivation',
  'Life Lessons',
  'Stories',
  'पढ़ाई टिप्स',
  'अनुशासन',
  'प्रेरणा',
  'जीवन सीख',
  'कहानियाँ',
] as const;

export const LEGACY_DEFAULT_VIDEO_IDS: readonly string[] = [
  'default-video-pw-1',
  'default-video-pw-2',
  ...Array.from({ length: 50 }, (_, i) => `vid-pack-${String(i + 1).padStart(2, '0')}`),
  ...Array.from({ length: 50 }, (_, i) => `vid-hi-${String(i + 1).padStart(2, '0')}`),
];

export function createVideoPackItems(): BharteaItem[] {
  return [];
}
