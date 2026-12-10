/**
 * zod schema ของไฟล์ /data/*.json — ใช้ทั้งตอน scrape (ห้ามเขียนข้อมูลเสีย) และตอนเว็บโหลดข้อมูล
 * ค่าที่วิกิไม่มี = null (ห้ามเดา)
 */
import { z } from 'zod';

const n = z.number().finite();
const nn = n.nullable();
const s = z.string();

export const Source = z.object({ title: s.min(1), url: z.string().url(), fetchedAt: z.string().datetime() });
export type Source = z.infer<typeof Source>;
const Obtain = z.object({ source: s, details: s });
const Material = z.object({ item: s.min(1), qty: nn });
export const StatName = z.enum(['STR', 'VIT', 'AGI', 'DEX', 'INT', 'WIS']);
const StatBlock = z.object({ STR: nn, VIT: nn, AGI: nn, DEX: nn, INT: nn, WIS: nn });
const RawTable = z.object({ heading: s, headers: z.array(s), rows: z.array(z.record(s, s)) });

export const Monster = z.object({
  name: s.min(1),
  category: z.enum(['Normal', 'Elite', 'MiniBoss', 'Boss']),
  zone: s.nullable(),
  level: nn,
  maxHp: n.positive(),
  exp: nn,
  tria: nn,
  race: s.nullable(),
  size: z.enum(['Small', 'Medium', 'Large']).nullable(),
  attackElement: s.nullable(),
  defenceElement: s.nullable(),
  active: z.enum(['Day', 'Night', 'Always']),
  respawnSec: nn,
  stats: StatBlock,
  attackPattern: z.array(z.record(s, s)),
  drops: z.array(z.object({ item: s, rate: s, ratePct: nn })),
  dropSlots: z.array(z.object({ slots: nn, chancePct: nn })),
  everyKillRolls: z.array(z.object({ item: s, rate: s, ratePct: nn })),
  codex: z.array(z.object({ kills: nn, bonus: s })),
  /** all / race:X / size:X / stat:X — ข้อมูลเก่าไม่มีฟิลด์นี้ */
  codexEffect: s.nullable().optional(),
  source: Source,
});

export const SkillLevel = z.object({
  level: z.number().int().min(1).max(24),
  tier: s,
  statRequired: nn,
  cooldown: nn,
  damagePct: nn,
  mpCost: nn,
  projectiles: nn,
  extra: z.record(s, z.union([n, s])),
});
export const Skill = z.object({
  name: s.min(1),
  group: z.enum(['General', 'Mastery', 'Job', 'Wing']),
  job: s.nullable(),
  /** ข้อความ "Available to" จากวิกิ เช่น Any job */
  availableTo: s.nullable(),
  type: z.enum(['Active', 'Passive']),
  scalingStat: StatName.nullable(),
  damageType: s.nullable(),
  element: s.nullable(),
  castType: s.nullable(),
  range: nn,
  attack: s.nullable(),
  weaponRequired: s.nullable(),
  description: s,
  books: z.array(z.object({ book: s, tier: s, levels: s })),
  levels: z.array(SkillLevel),
  source: Source,
});

export const Job = z.object({
  name: z.enum(['Enchanter', 'Cleric', 'Defender', 'Warrior', 'Archer']),
  role: s.nullable(),
  primaryStat: StatName.nullable(),
  innateSkills: z.array(s),
  skills: z.array(z.object({ name: s, type: s, scales: s, description: s })),
  source: Source,
});

export const GearStat = z.object({
  stat: s.min(1),
  min: n,
  max: n,
  isPercent: z.boolean(),
  type: z.enum(['Primary', 'Secondary', 'Fixed']),
  chance: s,
});
export const Equipment = z.object({
  name: s.min(1),
  tier: s.nullable(),
  type: s.nullable(),
  slot: s.nullable(),
  weaponType: s.nullable(),
  handType: s.nullable(),
  statRequirement: z.object({ stat: StatName, value: n }).nullable(),
  stats: z.array(GearStat),
  /** ค่าที่ไม่ใช่ตัวเลข เช่น Armor Weight */
  attributes: z.record(s, s),
  transmute: z.array(z.object({ result: s, heart: s })),
  recipe: z.array(Material),
  sources: z.array(Obtain),
  categories: z.array(s),
  source: Source,
});

export const SpiritStone = z.object({
  name: s.min(1),
  tier: s.nullable(),
  rarity: s.nullable(),
  equipSlot: s.nullable(),
  passive: z.array(z.object({ stat: s, value: nn, text: s })),
  vsRace: z.object({ race: s, pct: n }).nullable(),
  vsSize: z.object({ size: s, pct: n }).nullable(),
  grantsElement: s.nullable(),
  proc: z.record(s, s).nullable(),
  sources: z.array(Obtain),
  source: Source,
});

export const Pet = z.object({
  name: s.min(1),
  rarity: s.nullable(),
  data: z.record(s, s),
  stats: z.array(z.record(s, s)),
  bonusStat: s.nullable(),
  bonusTable: z.array(z.object({ level: n, value: nn, text: s })),
  /** โบนัสทุกค่า (bonusStat/bonusTable = ค่าแรก เก็บไว้เพื่อความเข้ากันได้) */
  bonuses: z.array(z.object({ stat: s, table: z.array(z.object({ level: n, value: nn, text: s })) })).optional(),
  farmSkill: z.object({ name: s, info: z.record(s, s), table: z.array(z.record(s, s)) }).nullable(),
  sources: z.array(Obtain),
  source: Source,
});

export const Mount = z.object({
  name: s.min(1),
  rarity: s.nullable(),
  tier: s.nullable(),
  mountType: s.nullable(),
  moveSpeed: nn,
  canFly: z.boolean().nullable(),
  stats: z.array(z.record(s, s)),
  sources: z.array(Obtain),
  source: Source,
});

export const Recipe = z.object({ station: s, section: s, result: s.min(1), tier: s.nullable(), materials: z.array(Material), makes: nn, time: s.nullable(), source: Source });

export const Crop = z.object({
  name: s.min(1), harvestRange: z.object({ min: n, max: n }).nullable(), growthHours: nn, regrows: s, harvestExp: nn,
  seasons: z.array(s), sellPrice: nn, source: Source,
});

export const Ammo = z.object({ name: s.min(1), tier: s.nullable(), rarity: s.nullable(), physDmg: z.number(), weapon: s.nullable(), buyTria: z.number().nullable(), sources: z.array(Obtain), source: Source });
export const BuffFood = z.object({ name: s.min(1), tier: s.nullable(), rarity: s.nullable(), effect: s.nullable(), affects: z.array(s), durationSec: nn, recipe: z.array(Material), sources: z.array(Obtain), source: Source });
export const Title = z.object({ name: s.min(1), rarity: s.nullable(), condition: s, statBonus: s.nullable(), bonus: z.array(z.object({ stat: s, value: n })), source: Source });
export const Race = z.object({ name: s.min(1), family: s.nullable(), subrace: s.nullable(), rollChance: nn, rare: z.boolean(), stats: StatBlock, source: Source });

/** หน้ากฎ (ตารางเดียวหลายหัวข้อ) — เก็บตารางดิบ + ค่าที่แปลงแล้ว */
export const RulesPage = z.object({ source: Source, tables: z.array(RawTable) });

export const Weather = RulesPage.extend({
  normal: z.array(z.object({ name: s, effects: z.array(s) })),
  special: z.array(z.object({ name: s, effects: z.array(s), when: s })),
  probability: z.record(s, z.record(s, z.record(s, nn))), // season → weather → "Day 1" → %
});
export const Identify = RulesPage.extend({
  statChance: z.array(z.object({ stat: s, pct: n })),
  rarityChance: z.array(z.object({ rarity: s, pct: n })),
  slots: z.array(s),
  valueByRarity: z.record(s, z.record(s, z.object({ min: n, max: n }))),
});
export const Upgrade = RulesPage.extend({
  levels: z.array(z.object({
    level: z.number().int().min(1).max(10), multiplier: n, stones: nn,
    successBySolite: nn, successByLumite: nn, successByAurorite: nn, bonusSlot: z.boolean(), risk: s,
  })).length(10),
  tierBaseCost: z.record(s, n),
  /** โอกาสลดระดับ (และแตก ในระดับ can break) เมื่อพลาด ตามชนิดหิน (%) */
  downChance: z.object({ Solite: n, Lumite: n, Aurorite: n }),
  notMultiplied: z.array(s),
  stoneSlotChance: z.array(z.object({ slots: n, pct: n })),
});
export const Transmute = RulesPage.extend({
  eligibleItems: z.array(z.object({ item: s, kind: s, heartsNeeded: nn })),
  forms: z.array(z.object({ form: s, heart: s, weaponBonus: s, shieldBonus: s })),
  results: z.record(s, z.record(s, s)),
});

export const SkillBook = z.object({
  name: s.min(1), teaches: s.min(1), tier: s, rarity: s.nullable(), job: s.nullable(),
  levels: z.object({ min: n, max: n }),
  buyPrice: s.nullable(),
  drops: z.array(z.object({ monster: s, ratePct: nn, text: s })),
  sources: z.array(Obtain),
  source: Source,
});

export const CropRules = RulesPage.extend({
  weights: z.array(z.object({ kg: n, chancePct: n, priceMult: n, growthMult: nn })),
  mutations: z.array(z.object({ element: s, tier: s, multiplier: n, adds: n })),
  watering: z.record(s, s),
});
export const Electrical = z.object({
  name: s.min(1), func: s, watts: nn, storageWh: nn, kind: z.enum(['generate', 'consume', 'store', 'other']),
  maxPerPlot: nn, note: s, source: Source,
});
export const SmeltingRules = RulesPage.extend({
  crucibles: n, fuelTankHours: n, noBlowerMult: n,
  fuels: z.array(z.object({ name: s, burnHours: n })),
});
export const Images = z.object({
  /** ชื่อหน้าวิกิ → URL ภาพย่อ (โหลดตรงจากเซิร์ฟเวอร์ภาพของวิกิ ไม่ได้เก็บไฟล์ภาพในโปรเจกต์) */
  map: z.record(s, z.string().url()),
  source: Source,
});

export const Abyss = RulesPage.extend({
  rules: z.record(s, s),
  requirements: z.record(s, s),
  bossGates: z.array(z.object({ gate: n, boss: s })),
  monsterPools: z.array(z.object({ gates: z.object({ min: n, max: n }), monsters: z.array(s) })),
  affixes: z.array(z.record(s, s)),
  drops: z.array(z.record(s, s)),
});

export const Envelope =<T extends z.ZodTypeAny>(item: T) => z.object({
  meta: z.object({ dataset: s, license: s, attribution: s, generatedAt: z.string().datetime(), count: n }),
  items: z.array(item),
});
export const SingleEnvelope = <T extends z.ZodTypeAny>(data: T) => z.object({
  meta: z.object({ dataset: s, license: s, attribution: s, generatedAt: z.string().datetime() }),
  data,
});
