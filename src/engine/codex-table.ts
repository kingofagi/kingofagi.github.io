/** ⚠️ ไฟล์นี้สร้างอัตโนมัติจาก data/monsters.json (scripts/scrape/codex-table.ts) — ห้ามแก้มือ
 * effect: all = ดาเมจใส่ทุกอย่าง · race:X / size:X = ดาเมจใส่เผ่า/ขนาด X · stat:X = เพิ่มสเตตัส X ของเรา
 * steps: [จำนวนที่ฆ่า, ค่า %] ของแต่ละขั้น — ขั้นใหม่ "แทนที่" ขั้นเก่า (ไม่บวกซ้อน)
 */
export interface CodexEntry { monster: string; category: 'Normal' | 'Elite' | 'MiniBoss' | 'Boss'; effect: string; steps: [number, number][] }
export const CODEX_TABLE: readonly CodexEntry[] = [
  { monster: "Anemone", category: "Normal", effect: "stat:R.Dmg Taken", steps: [[100,-1],[1000,-3],[10000,-5]] },
  { monster: "Bellrope", category: "Normal", effect: "stat:MP/s", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Brittlecap", category: "Normal", effect: "stat:Max HP", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Buckethead Goblin", category: "Normal", effect: "size:Large", steps: [[100,1],[1000,2],[10000,3]] },
  { monster: "Cog Crab", category: "Normal", effect: "race:Brute", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Critter Goblin", category: "Normal", effect: "size:Small", steps: [[100,1],[1000,2],[10000,3]] },
  { monster: "Cup Snail", category: "Normal", effect: "race:Formless", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Duskcap", category: "Normal", effect: "race:Plant", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Ghostfrog", category: "Normal", effect: "stat:P.Dmg Taken", steps: [[100,-1],[1000,-3],[10000,-5]] },
  { monster: "Glasscap", category: "Normal", effect: "stat:Max MP", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Inklash", category: "Normal", effect: "stat:MDEF", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Kettle Beetle", category: "Normal", effect: "race:Insect", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Lilac", category: "Normal", effect: "stat:Dmg Up", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Mosscap", category: "Normal", effect: "race:Plant", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Patch Hound", category: "Normal", effect: "race:Undead", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Rootlash", category: "Normal", effect: "stat:DEF", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Sagefrog", category: "Normal", effect: "stat:M.Dmg Taken", steps: [[100,-1],[1000,-3],[10000,-5]] },
  { monster: "Scarecrow Goblin", category: "Normal", effect: "size:Medium", steps: [[100,1],[1000,2],[10000,3]] },
  { monster: "Spigot", category: "Normal", effect: "stat:HP/s", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Spore Deer", category: "Normal", effect: "race:Plant", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Spotcap", category: "Normal", effect: "race:Plant", steps: [[100,1],[1000,3],[10000,5]] },
  { monster: "Barrel Champion", category: "Elite", effect: "race:Demi-Human", steps: [[10,1],[100,2],[1000,3]] },
  { monster: "Clinker", category: "Elite", effect: "stat:Crit Rate", steps: [[10,1],[100,2],[1000,3]] },
  { monster: "Nocturne", category: "Elite", effect: "stat:Ign DEF", steps: [[10,1],[100,2],[1000,3]] },
  { monster: "Parasol", category: "Elite", effect: "stat:Block", steps: [[10,1],[100,2],[1000,3]] },
  { monster: "Splinter", category: "Elite", effect: "stat:Crit Dmg", steps: [[10,1],[100,2],[1000,3]] },
  { monster: "Junk King", category: "MiniBoss", effect: "all", steps: [[5,1],[50,2],[500,3]] },
  { monster: "Queen Bakung", category: "MiniBoss", effect: "stat:CC Resist", steps: [[5,1],[50,2],[500,3]] },
  { monster: "Sir Brankal", category: "MiniBoss", effect: "stat:CC Reduction", steps: [[5,1],[50,2],[500,3]] },
  { monster: "Tin Tortoise", category: "MiniBoss", effect: "race:Demon", steps: [[5,1],[50,2],[500,3]] },
  { monster: "Lycaros", category: "Boss", effect: "all", steps: [[1,1],[5,2],[15,3]] },
];
