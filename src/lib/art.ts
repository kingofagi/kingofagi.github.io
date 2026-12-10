/** ภาพประกอบชุดเดียวของเว็บ (public/art/brand — ตัดจากภาพที่ผู้ใช้สร้าง ด้วย scripts/assets/brand-art.py) */
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
const p = (f: string) => `${BASE}/art/brand/${f}`;

/** ตัวละคร 6 ตัว — ใช้เป็นภาพหลักหน้าแรก/การ์ดเครื่องมือ/ฉากหน้าจัดชุด/รูปส่งออก */
export const CHARACTERS = [
  { id: 'healer', th: 'นักเยียวยาแห่งป่า', en: 'Forest Healer' },
  { id: 'knight', th: 'อัศวินใบไม้', en: 'Leaf Knight' },
  { id: 'archer', th: 'นักธนูซากุระ', en: 'Blossom Archer' },
  { id: 'mage', th: 'จอมเวทเห็ด', en: 'Mushroom Mage' },
  { id: 'tinker', th: 'ช่างกลภูต', en: 'Fairy Tinker' },
  { id: 'deer', th: 'กวางคริสตัล', en: 'Crystal Deer' },
] as const;
export type CharId = (typeof CHARACTERS)[number]['id'];
export const isChar = (v: unknown): v is CharId => CHARACTERS.some((c) => c.id === v);
/** ภาพตัวละคร: 800px (ค่าเริ่มต้น) / 400px (การ์ดเล็ก) / healer มีขนาดเต็ม 1254px */
export const charArt = (id: CharId, size: 400 | 800 | 'full' = 800) =>
  p(size === 'full' && id === 'healer' ? 'char-healer-1254.webp' : size === 400 ? `char-${id}-400.webp` : `char-${id}.webp`);

export type SceneId = 'portal' | 'camp' | 'harbor' | 'castle' | 'treasure' | 'grove';
export const sceneArt = (id: SceneId) => p(`scene-${id}.webp`);

/** ตราวงกลม THE PORTAL (พื้นโปร่งใส) */
export const emblem = (size: 96 | 256 | 400 = 96) => p(`emblem-${size}.webp`);

export type ArtIcon =
  | 'home' | 'news' | 'guide' | 'download' | 'signup' | 'login' | 'profile' | 'settings'
  | 'character' | 'class' | 'bag' | 'gear' | 'skill' | 'quest' | 'map' | 'guild'
  | 'party' | 'friend' | 'mail' | 'trophy' | 'ranking' | 'monster' | 'dungeon' | 'pvp'
  | 'craft' | 'market' | 'shop' | 'gems' | 'cart' | 'gift' | 'vip' | 'schedule';
/** ไอคอนภาพวาด (ไม่มีตัวหนังสือในภาพ) */
export const artIcon = (n: ArtIcon) => p(`icon-${n}.webp`);

/** ภาพของแต่ละเครื่องมือ (ตามเส้นทางหน้า) */
export const TOOL_ART: Record<string, { char?: CharId; scene?: SceneId; icon: ArtIcon }> = {
  '/build/': { char: 'knight', icon: 'character' },
  '/compare/': { char: 'archer', icon: 'ranking' },
  '/gear/': { char: 'tinker', icon: 'gear' },
  '/farm/': { char: 'deer', icon: 'map' },
  '/boss/': { scene: 'castle', icon: 'monster' },
  '/tools/': { scene: 'treasure', icon: 'craft' },
  '/guild/': { scene: 'camp', icon: 'guild' },
};
