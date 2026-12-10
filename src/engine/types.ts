/** ชนิดข้อมูล Build (สเปก 5) + zod schema สำหรับตรวจ share code ที่มาจากภายนอก */
import { z } from 'zod';
import { STAT_KEYS, SKILL, UPGRADE, MAX_CHARACTER_LEVEL } from './constants.ts';

// Head/Bag/Wing ไม่มีในสเปก แต่เป็นช่องจริงในวิกิ (Head armor, Bag, Wing) จึงเพิ่มไว้
export const SLOTS = ['MainHand', 'OffHand', 'UpperHead', 'MiddleHead', 'LowerHead', 'Head', 'Chest', 'Legs', 'Gloves', 'Shoes', 'Necklace', 'Bracelet', 'Bag', 'Wing', 'Pet'] as const;
export type Slot = (typeof SLOTS)[number];
export const JOBS = ['Enchanter', 'Cleric', 'Defender', 'Warrior', 'Archer'] as const;

const name = z.string().max(120);
const StatPoints = z.object(Object.fromEntries(STAT_KEYS.map((k) => [k, z.number().int().min(0).max(999)])) as Record<(typeof STAT_KEYS)[number], z.ZodNumber>);

export const GearPieceSchema = z.object({
  item: name,
  upgrade: z.number().int().min(0).max(UPGRADE.maxLevel),
  rolls: z.record(name, z.number().finite()),
  transmuteForm: z.enum(['Azrael', 'Behemoth', 'Leviathan', 'Seraph']).optional(),
  stones: z.array(name).max(UPGRADE.maxStoneSlots),
  identify: z.object({ stat: name, value: z.number().finite() }).optional(),
  starred: z.boolean().optional(),
  /** ช่องหินตอนได้มา (0–2) — ไม่มีในสเปก ใช้คำนวณช่องหินหลังตีบวก */
  slots: z.number().int().min(0).max(2).optional(),
});
export type GearPiece = z.infer<typeof GearPieceSchema>;

export const TargetSchema = z.object({
  kind: z.enum(['monster', 'custom', 'player']),
  monster: name.optional(),
  def: z.number().finite().optional(),
  mdef: z.number().finite().optional(),
  hp: z.number().finite().optional(),
  element: name.optional(),
  race: name.optional(),
  size: z.enum(['Small', 'Medium', 'Large']).optional(),
});

export const BuildSchema = z.object({
  version: z.number().int().min(1),
  name: name,
  race: name,
  job: z.enum(JOBS),
  level: z.number().int().min(1).max(MAX_CHARACTER_LEVEL),
  basePoints: StatPoints,
  skills: z.record(name, z.number().int().min(0).max(SKILL.maxLevel)),
  gear: z.object(Object.fromEntries(SLOTS.map((s) => [s, GearPieceSchema.optional()])) as Record<Slot, z.ZodOptional<typeof GearPieceSchema>>).partial(),
  pet: z.object({ name, level: z.number().int().min(1).max(20) }).optional(),
  mount: name.optional(),
  titles: z.array(name).max(50),
  buffs: z.array(name).max(50),
  weather: name.optional(),
  target: TargetSchema.optional(),
  overrides: z.record(name, z.number().finite()).optional(),
  /** Skill Point Runestone ที่ใช้ (0–40) + แต้มสกิลต่อเลเวลที่ผู้แชร์ตั้งไว้ — โค้ดเก่าไม่มี = 0 / ค่าเริ่มต้น */
  skillRunes: z.number().int().min(0).max(40).optional(),
  /** เลิกใช้ (สูตรแต้มสกิลตายตัวแล้ว) — เก็บไว้ให้ลิงก์เก่าเปิดได้ */
  skillPtsPerLevel: z.number().optional(),
});
export type Build = z.infer<typeof BuildSchema>;
export const BUILD_VERSION = 1;
