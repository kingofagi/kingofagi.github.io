/**
 * เทียบกฎใน src/engine/constants.ts กับหน้าวิกิ (สเปก 3) — รันทุกครั้งหลังดึงข้อมูลใหม่
 * ไม่ตรง → พิมพ์รายการ และ exit code 2 (CI จะใส่คำเตือนใน PR)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { WikiClient } from './lib/api.ts';
import { parsePage, findTable, kvTable, col } from './lib/page.ts';
import { num, pct } from './lib/num.ts';
import * as K from '../../src/engine/constants.ts';

const c = new WikiClient({ cacheDir: process.argv.includes('--fresh') ? null : '.cache/wiki', log: console.log });
const issues: string[] = [];
const checks = { n: 0 };
const eq = (label: string, ours: unknown, wiki: unknown) => {
  checks.n++;
  const close = typeof ours === 'number' && typeof wiki === 'number' ? Math.abs(ours - wiki) < 1e-9 : JSON.stringify(ours) === JSON.stringify(wiki);
  if (!close) issues.push(`${label}: constants.ts = ${JSON.stringify(ours)} แต่วิกิ = ${JSON.stringify(wiki)}`);
};
const get = async (t: string) => parsePage((await c.parse(t)).html);

// --- Derived Stats ---
{
  const d = await get('Derived Stats');
  const per = findTable(d, ['Stat', 'Per point']);
  const KEYMAP: Record<string, string> = {
    'P.ATK': 'pAtk', DEF: 'def', 'HP/s': 'hpRegen', 'Max HP': 'maxHp', '% Atk Spd': 'atkSpdPctOfBase', 'Crit Rate': 'critRate',
    '% Move Spd': 'moveSpdPctOfBase', '% Cast Spd': 'castSpdPctOfBase', 'Crit Dmg': 'critDmg', 'M.ATK': 'mAtk', 'MP/s': 'mpRegen', 'Max MP': 'maxMp', MDEF: 'mdef', Pierce: 'pierce',
  };
  for (const r of per?.rows ?? []) {
    const stat = (col(r, 'Stat') ?? '').slice(0, 3) as K.StatKey;
    const wiki: Record<string, number> = {};
    for (const part of (col(r, 'Per point') ?? '').split('·')) {
      const m = /^\s*\+?([\d.]+)(%?)\s*(.+?)\s*$/.exec(part);
      if (!m) { issues.push(`อ่านไม่ได้: ${stat} "${part}"`); continue; }
      const key = KEYMAP[(m[2] ? '% ' : '') + m[3]];
      if (!key) { issues.push(`วิกิมีผลของ ${stat} ที่ constants.ts ไม่รู้จัก: "${part.trim()}"`); continue; }
      wiki[key] = Number(m[1]);
    }
    eq(`PER_POINT.${stat}`, { ...K.PER_POINT[stat] }, wiki);
  }
  const sv = kvTable(findTable(d, ['Value', 'Amount']));
  eq('BASE.maxHp', K.BASE.maxHp, num(sv['Max HP'])); eq('BASE.maxMp', K.BASE.maxMp, num(sv['Max MP']));
  eq('BASE.hpRegen', K.BASE.hpRegen, num(sv['HP Regen'])); eq('BASE.mpRegen', K.BASE.mpRegen, num(sv['MP Regen']));
  eq('BASE.tickSec', K.BASE.tickSec, num(sv['Regen tick']?.replace(/^every\s*/i, '')));
  eq('BASE.atkSpd', K.BASE.atkSpd, num(sv['Attack Speed'])); eq('BASE.castSpd', K.BASE.castSpd, num(sv['Cast Speed']));
  eq('BASE.critRate', K.BASE.critRate, pct(sv['Crit Rate'])); eq('BASE.critDmg', K.BASE.critDmg, pct(sv['Crit Damage'] ?? sv['Crit Dmg']));
  eq('BASE.moveSpd', K.BASE.moveSpd, num(sv['Move Speed']));

  const caps = kvTable(findTable(d, ['Stat', 'Cap']));
  const CAPMAP: Record<string, K.CapKey | 'BASE_STAT_CAP'> = {
    'Atk Spd': 'atkSpd', 'Base stat you can raise with points': 'BASE_STAT_CAP', Block: 'block', 'CC Reduction': 'ccReduction', 'CC Resist': 'ccResist',
    'Cast Spd': 'castSpd', 'Crit Dmg': 'critDmg', 'Crit Rate': 'critRate', 'Damage reduction from buffs': 'buffDmgReduction', 'Dmg Up': 'dmgUp',
    'Ign DEF': 'ignDef', 'Movement Speed': 'moveSpd', 'P.Block': 'pBlock', 'Physical, Magic and Ranged Damage Taken (each)': 'physDmgTaken',
    Pierce: 'pierce', 'PvE Dmg': 'pveDmg', 'PvE Resist': 'pveResist', 'PvP Dmg': 'pvpDmg', 'PvP Resist': 'pvpResist', 'Race Resist': 'raceResist', 'Size DMG': 'foodSizeDmg',
  };
  for (const [name, v] of Object.entries(caps)) {
    const k = CAPMAP[name];
    if (!k) { issues.push(`วิกิมี cap ใหม่ที่ constants.ts ไม่มี: "${name}" = ${v}`); continue; }
    eq(`CAPS.${name}`, k === 'BASE_STAT_CAP' ? K.BASE_STAT_CAP : K.CAPS[k], pct(v));
  }
  const rules = kvTable(findTable(d, ['Rule', 'Value']));
  eq('DEFENCE.constant', K.DEFENCE.constant, num(rules['Defence constant']));
  eq('DEFENCE.magicDefMultiplier', K.DEFENCE.magicDefMultiplier, num(rules['Magic defence counts']));
  eq('DEFENCE.maxShareRemoved', K.DEFENCE.maxShareRemoved * 100, pct(rules['Most defence can remove']));
  eq('DAMAGE.minDamage', K.DAMAGE.minDamage, num(rules['Damage floor']));
  eq('DAMAGE.playerTargetDivisor', K.DAMAGE.playerTargetDivisor, num(/divided by (\d+)/.exec(rules['Player versus player'] ?? '')?.[1]));
  const roll = /(\d+)% to (\d+)%/.exec(rules['Damage roll'] ?? '');
  eq('DAMAGE.roll', [K.DAMAGE.rollMin, K.DAMAGE.rollMax], roll ? [Number(roll[1]) / 100, Number(roll[2]) / 100] : null);
  const blk = /(\d+)% to (\d+)%.*?(\d+)% to (\d+)%/.exec(rules['A hit stopped by Block Chance takes'] ?? '');
  eq('DAMAGE.blockReduction', [K.DAMAGE.blockReduction.physical, K.DAMAGE.blockReduction.magic], blk ? [[+blk[1], +blk[2]], [+blk[3], +blk[4]]] : null);
}

// --- Elements ---
{
  const d = await get('Elements and Races');
  const t = findTable(d, ['Neutral', 'Undead']);
  for (const r of t?.rows ?? []) {
    const atk = r[t!.headers[0]] as K.Element;
    eq(`ELEMENT_TABLE.${atk}`, K.ELEMENT_TABLE[atk], K.ELEMENTS.map((e) => pct(r[e])));
  }
  eq('จำนวนธาตุ', K.ELEMENTS.length, t?.rows.length);
}

// --- Weapon Rules ---
{
  const d = await get('Weapon Rules');
  const t = findTable(d, ['Weapon', 'Small', 'Medium', 'Large']);
  for (const r of t?.rows ?? []) {
    const w = col(r, 'Weapon') as K.WeaponType;
    if (!(w in K.SIZE_TABLE)) { issues.push(`วิกิมีอาวุธที่ SIZE_TABLE ไม่มี: ${w}`); continue; }
    eq(`SIZE_TABLE.${w}`, K.SIZE_TABLE[w], [pct(r.Small), pct(r.Medium), pct(r.Large)]);
  }
  const dual = kvTable(findTable(d, ['Rule', 'Value'], /dual/i));
  const allowed = (dual['Weapons allowed'] ?? '').split(/,\s*/).map((x) => `1H ${x.trim()}`).filter((x) => x !== '1H ').sort();
  eq('DUAL_WIELD_TYPES', [...K.DUAL_WIELD_TYPES].sort(), allowed);
  eq('DAMAGE.dualWieldMult', K.DAMAGE.dualWieldMult * 100, pct(dual['Damage per hit']));
}

// --- Upgrade / Identify / Transmute (จาก /data ที่เพิ่งดึง) ---
{
  const up = JSON.parse(readFileSync('data/upgrade.json', 'utf8')).data;
  for (const l of up.levels) eq(`upgrade +${l.level} multiplier`, Math.round((1 + K.UPGRADE.multiplierPerLevel * l.level) * 100) / 100, l.multiplier);
  eq('upgrade bonus slot levels', [...K.UPGRADE.bonusSlotAt], up.levels.filter((l: any) => l.bonusSlot).map((l: any) => l.level));
  eq('drop slot chances', K.UPGRADE.dropSlotChance.map((x) => [x.slots, x.pct]), up.stoneSlotChance.filter((x: any) => x.slots > 0).map((x: any) => [x.slots, x.pct]));
  const norm = (s: string) => K.STAT_ALIASES[s] ?? s;
  eq('NOT_MULTIPLIED_BY_UPGRADE', [...K.NOT_MULTIPLIED_BY_UPGRADE].sort(), up.notMultiplied.map(norm).sort());

  const idf = JSON.parse(readFileSync('data/identify.json', 'utf8')).data;
  const slotNames = idf.slots.map((s: string) => s.replace(/^(Upper|Middle|Lower) Headgear$/, '$1 Headgear'));
  eq('IDENTIFY_SLOTS', [...K.IDENTIFY_SLOTS].sort(), [...slotNames].sort());

  const tm = JSON.parse(readFileSync('data/transmute.json', 'utf8')).data;
  for (const f of tm.forms) {
    const ours = (K.TRANSMUTE_FORMS as any)[f.form];
    if (!ours) { issues.push(`วิกิมีร่าง Transmute ใหม่: ${f.form}`); continue; }
    eq(`TRANSMUTE_FORMS.${f.form}.heart`, ours.heart, f.heart);
    const parse = (s: string) => Object.fromEntries(s.split(/,\s*/).map((p) => /^(.+?)\s*\+([\d.]+)%$/.exec(p.trim())).filter(Boolean).map((m) => [K.STAT_ALIASES[m![1]] ?? m![1], Number(m![2])]));
    eq(`TRANSMUTE_FORMS.${f.form}.weapon`, ours.weapon, parse(f.weaponBonus));
    const shield = parse(f.shieldBonus);
    eq(`TRANSMUTE_FORMS.${f.form}.shield (ตัวเลข)`, Object.values(ours.shield), Object.values(shield));
  }
}

mkdirSync('.cache', { recursive: true });
writeFileSync('.cache/rules-check.txt', issues.length ? issues.map((i) => '- ' + i).join('\n') : 'ตรงกันทั้งหมด');
console.log(`ตรวจ ${checks.n} รายการ`);
if (issues.length) {
  console.log(`⚠️ ไม่ตรงกับวิกิ ${issues.length} รายการ:\n` + issues.map((i) => '  - ' + i).join('\n'));
  process.exit(2);
}
console.log('✓ constants.ts ตรงกับวิกิ');
