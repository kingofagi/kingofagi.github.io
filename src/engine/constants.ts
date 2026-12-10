/**
 * กฎและสูตรของเกม The Portal — ไฟล์เดียวที่อนุญาตให้ใส่ค่าคงที่ของเกมในโค้ด (สเปก 0.1)
 * ตรวจจากวิกิ ธ.ค. 2026 (หน้า Derived Stats, Upgrade, Identify, Transmute, Weapon Rules, Elements and Races)
 * `npm run check:rules` เทียบค่าเหล่านี้กับวิกิทุกครั้งที่ดึงข้อมูลใหม่
 */

export const STAT_KEYS = ['STR', 'VIT', 'AGI', 'DEX', 'INT', 'WIS'] as const;
export type StatKey = (typeof STAT_KEYS)[number];

/** 3.1 ผลต่อ 1 แต้ม — *PctOfBase = % ของค่าตั้งต้น */
export const PER_POINT = {
  STR: { pAtk: 3 },
  VIT: { def: 2, hpRegen: 0.05, maxHp: 10 },
  AGI: { atkSpdPctOfBase: 0.8, critRate: 0.5, moveSpdPctOfBase: 0.5, pierce: 0.15 },
  DEX: { castSpdPctOfBase: 2, critDmg: 0.5, critRate: 0.25 },
  INT: { mAtk: 2, mpRegen: 0.01, maxMp: 5 },
  WIS: { mAtk: 1, mdef: 1, mpRegen: 0.05 },
} as const;

export const POINTS_PER_LEVEL = 3;
/** สเตตัสจากแต้มสูงสุด (ไม่รวมของใส่) */
export const BASE_STAT_CAP = 99;
export const MAX_CHARACTER_LEVEL = 100; // ใช้จำกัดช่องกรอกเท่านั้น

/** 3.2 ค่าเริ่มต้น */
export const BASE = {
  maxHp: 120, maxMp: 60, hpRegen: 2, mpRegen: 1, tickSec: 1,
  atkSpd: 1.5, castSpd: 1, critRate: 5, critDmg: 120, moveSpd: 16,
} as const;
export const REGEN = { pctOfMaxPerTick: 0.2, inCombatMult: 0.5, fullAfterCombatSec: 10, sittingMult: 1.5 } as const;

/** 3.3 Caps (หน่วยเดียวกับค่าที่แสดงในเกม: % เป็นตัวเลขเปอร์เซ็นต์) */
export const CAPS = {
  atkSpd: 3, castSpd: 4, critRate: 85, critDmg: 300, dmgUp: 150, ignDef: 70, moveSpd: 32,
  block: 50, pBlock: 60, pierce: 60, ccReduction: 50, ccResist: 50, buffDmgReduction: 90,
  physDmgTaken: 50, magicDmgTaken: 50, rangedDmgTaken: 50,
  pveDmg: 50, pveResist: 50, pvpDmg: 50, pvpResist: 50, raceResist: 50, foodSizeDmg: 50,
} as const;
export type CapKey = keyof typeof CAPS;
/** ค่าที่มีทั้ง +/− (Damage Taken) cap เป็น ±50 */
export const SYMMETRIC_CAPS: CapKey[] = ['physDmgTaken', 'magicDmgTaken', 'rangedDmgTaken'];

/** 3.4 การป้องกัน */
export const DEFENCE = { constant: 120, maxShareRemoved: 0.9, magicDefMultiplier: 2 } as const;
export const DAMAGE = {
  rollMin: 0.9, rollMax: 1.1, dualWieldMult: 0.8, playerTargetDivisor: 10, minDamage: 1,
  /** % ที่ Block ลด: [ต่ำสุด, สูงสุด] */
  blockReduction: { physical: [40, 50], true: [40, 50], magic: [30, 40] },
} as const;

/** 3.5 ธาตุ */
export const ELEMENTS = ['Neutral', 'Water', 'Earth', 'Fire', 'Wind', 'Poison', 'Holy', 'Shadow', 'Ghost', 'Undead'] as const;
export type Element = (typeof ELEMENTS)[number];
/** ELEMENT_TABLE[attack][defence] เป็น % */
export const ELEMENT_TABLE: Record<Element, readonly number[]> = {
  Neutral: [100, 100, 100, 100, 100, 100, 100, 100, 70, 100],
  Water: [100, 25, 100, 150, 90, 100, 75, 100, 100, 100],
  Earth: [100, 100, 25, 90, 150, 100, 75, 100, 100, 100],
  Fire: [100, 90, 150, 25, 100, 100, 75, 100, 100, 125],
  Wind: [100, 175, 90, 100, 25, 100, 75, 100, 100, 100],
  Poison: [100, 100, 125, 125, 125, 0, 75, 50, 100, -25],
  Holy: [100, 100, 100, 100, 100, 100, 0, 125, 100, 150],
  Shadow: [100, 100, 100, 100, 100, 50, 125, 0, 100, -25],
  Ghost: [70, 100, 100, 100, 100, 100, 75, 75, 125, 100],
  Undead: [100, 100, 100, 100, 100, 50, 100, 0, 100, 0],
};

/** 3.6 ขนาด */
export const SIZES = ['Small', 'Medium', 'Large'] as const;
export type Size = (typeof SIZES)[number];
export const DEFAULT_TARGET_SIZE: Size = 'Medium';
// '2H Shooter' ไม่มีในสเปก แต่มีในหน้า Weapon Rules (ตรวจ ธ.ค. 2026) จึงเพิ่มตามวิกิ
export const WEAPON_TYPES = ['1H Blunt', '1H Dagger', '1H Staff', '1H Sword', '2H Blunt', '2H Staff', '2H Sword', '2H Shooter', '2H Bow', 'Fist'] as const;
export type WeaponType = (typeof WEAPON_TYPES)[number];
export const SIZE_TABLE: Record<WeaponType, readonly [number, number, number]> = {
  '1H Blunt': [75, 100, 75], '1H Dagger': [100, 100, 75], '1H Staff': [100, 100, 100], '1H Sword': [75, 100, 75],
  '2H Blunt': [75, 75, 100], '2H Staff': [100, 100, 100], '2H Sword': [75, 75, 100], '2H Shooter': [100, 100, 75], '2H Bow': [100, 100, 75], Fist: [100, 100, 100],
};
// สเปกระบุแค่ Dagger/Sword แต่หน้า Weapon Rules (ธ.ค. 2026) อนุญาต Blunt, Dagger, Staff, Sword มือเดียว → ใช้ตามวิกิ
export const DUAL_WIELD_TYPES: WeaponType[] = ['1H Blunt', '1H Dagger', '1H Staff', '1H Sword'];

/** 3.8 สกิล */
export const SKILL = {
  maxLevel: 24, levelsPerTier: 6, statRequiredPerLevel: 3,
  tiers: ['I', 'II', 'III', 'IV'] as const,
  heightAngleLimitDeg: 40, heightAngleMinDistance: 15,
} as const;

/**
 * แต้มสกิล — วิกิ (ธ.ค. 2026): หนังสือสกิล 1 เล่ม = ใช้ 1 แต้ม เพิ่ม 1 เลเวล · Skill Point Runestone เพิ่มถาวรได้สูงสุด 40 แต้ม
 * · สกิลติดตัวอาชีพ (innate) และสกิลจากปีกไม่ใช้แต้ม
 * ⚠️ วิกิยังไม่บอกว่าได้แต้มสกิลกี่แต้มต่อเลเวล → perLevel เป็นค่าเดา (ผู้ใช้แก้ได้ในหน้าจัดชุดตัวละคร)
 */
/** แต้มสกิล: ได้ 2 แต้มทุกครั้งที่เลเวลอัป (Lv.1 = 0) — ยืนยันจากในเกม: Lv.15 ไม่มี Runestone = 28 แต้ม (วิกิยังไม่ระบุ)
 *  + Skill Point Runestone ได้สูงสุด 40 · สกิลปีกไม่ใช้แต้ม */
export const SKILL_POINTS = { perLevel: 2, runestoneMax: 40, freeGroups: ['Wing'] } as const;

/** 3.9 ไอเท็ม */
export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'] as const;
export type Rarity = (typeof RARITIES)[number];
/** ขอบบนของ rollPct (%) แต่ละระดับ */
export const RARITY_BANDS: readonly [Rarity, number][] = [['Common', 20], ['Uncommon', 40], ['Rare', 60], ['Epic', 80], ['Legendary', 100]];
export const UPGRADE = {
  maxLevel: 10, multiplierPerLevel: 0.1, bonusSlotAt: [5, 10], maxStoneSlots: 4,
  /** โอกาสได้ช่องหินตอนดรอป/คราฟต์ */
  dropSlotChance: [{ slots: 2, pct: 1 }, { slots: 1, pct: 10 }],
  forgeBonus: { erennaPct: 10, erennaTriaMult: 2, northernLightsPct: 10, maxSuccessPct: 100 },
} as const;
/** สเตตัสที่ตีบวกไม่คูณ — 'P.Block' ไม่มีในสเปก แต่หน้า Upgrade ระบุไว้ (ตรวจ ธ.ค. 2026) */
export const NOT_MULTIPLIED_BY_UPGRADE = [
  'Atk Spd', 'Cast Spd', 'Crop Speed', 'EXP Bonus', 'Mineral Chance', 'Mining Speed', 'Move Spd', 'P.Block', 'Process Speed', 'Produce Speed',
] as const;
/** ชื่อเรียกอื่นของสเตตัสเดียวกัน (วิกิใช้หลายแบบ) */
export const STAT_ALIASES: Record<string, string> = {
  'Attack Speed': 'Atk Spd', 'Cast Speed': 'Cast Spd', 'Move Speed': 'Move Spd', 'Movement Speed': 'Move Spd',
  'Physical Damage': 'P.ATK', 'Magic Damage': 'M.ATK', 'Physical Defence': 'DEF', 'Magic Defence': 'MDEF',
  'Crit DMG': 'Crit Dmg', 'Critical Damage': 'Crit Dmg', 'Damage Bonus': 'Dmg Up', 'Critical Rate': 'Crit Rate', 'Damage Up': 'Dmg Up', 'DMG Up': 'Dmg Up',
  'Ignore DEF': 'Ign DEF', 'Ignore Defence': 'Ign DEF', 'HP Regen': 'HP/s', 'MP Regen': 'MP/s',
};
export const TRANSMUTE_FORMS = {
  Azrael: { heart: 'Wraith Heart', weapon: { 'Crit Dmg': 30, 'Crit Rate': 15 }, shield: { 'Max HP%': 10 } },
  Behemoth: { heart: 'Warblood Heart', weapon: { 'PvE Dmg': 20 }, shield: { 'PvE Resist': 10 } },
  Leviathan: { heart: 'Tidal Heart', weapon: { 'Ign DEF': 10 }, shield: { 'DEF%': 10 } },
  Seraph: { heart: 'Sunrune Heart', weapon: { 'PvP Dmg': 20 }, shield: { 'PvP Resist': 10 } },
} as const;
export type TransmuteForm = keyof typeof TRANSMUTE_FORMS;
export const IDENTIFY_SLOTS = ['Bracelet', 'Necklace', 'Gloves', 'Shoes', 'Upper Headgear', 'Middle Headgear', 'Lower Headgear'] as const;

/** 3.10 เวลา (ชั่วโมงจริง) */
export const TIME = {
  realHoursPerGameHour: 0.5, // ยังไม่ยืนยัน — ตั้งค่าได้ (UNCONFIRMED.gameTimeRatio)
  weatherChangeHours: 2, seasonHours: 48, dayHours: 12, daysPerSeason: 4,
  petExpPerSec: 1, petExpLv1To20: 144_000,
} as const;
export const ABYSS = { gateMinutes: 30, fracturedTimeGateMinutes: 22.5, gates: 100 } as const;

/** 11. ข้อมูลที่ยังไม่ยืนยัน — UI ต้องแสดงป้าย "ยังไม่ยืนยัน" และเปิด/ปิดได้ */
export const UNCONFIRMED = {
  pierceReducesPerfectBlock: { default: true, label: 'Pierce ลดโอกาส Perfect Block ของเป้า' },
  elementStoneChangesSkillElement: { default: true, label: 'หินที่ให้ธาตุ เปลี่ยนธาตุของสกิลด้วย' },
  sameStonePassivesStack: { default: true, label: 'หินชนิดเดียวกันหลายก้อน passive บวกครบ (proc ติดคูลดาวน์)' },
  mountIgnoresMoveSpdCap: { default: true, label: 'Mount ไม่โดน cap Move Spd 32' },
  gameTimeRatio: { default: 0.5, label: 'ชั่วโมงจริงต่อ 1 ชั่วโมงเกม' },
  samePetFarmSkillStacks: { default: true, label: 'สัตว์เลี้ยงฟาร์มชนิดเดียวกันหลายตัว บวกกัน' },
  skillDamageIsPerHit: { default: true, label: 'ค่า Damage ในตารางสกิล = % ของ ATK ต่อ 1 ครั้งที่โดน (ลูก/ฟัน)' },
  perfectBlockIgnoresMinDamage: { default: true, label: 'Perfect Block ทำให้ดาเมจเป็น 0 (ไม่ใช้ขั้นต่ำ 1)' },
} as const;
export type UnconfirmedKey = keyof typeof UNCONFIRMED;
