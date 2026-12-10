'use client';
/**
 * การ์ดบัฟ: อาหาร (หมวดละ 1 จาน: ATK / DEF / Speed) + สกิลบัฟ (Battle Cry, Enchant Weapon, Iron Wall, Bless)
 * ค่าสกิลบัฟดึงจากตารางวิกิตามเลเวล แก้เองได้ (override) เพราะวิกิไม่ระบุหน่วย
 */
import { memo } from 'react';
import { BUFF_SKILL_RULES, type BuffInput, type BuildStats } from '@/engine/build-stats.ts';
import { Card, Unconfirmed, inputCls } from '../ui.tsx';
import { Diamond } from '../fantasy.tsx';
import { ItemIcon } from '../ItemIcon.tsx';
import { IconSelect } from '../IconSelect.tsx';

export interface BuffFoodRow { name: string; effect: string | null; affects: string[] }
export interface BuffSkillRow { name: string; job: string | null; levels: { level: number; extra: Record<string, number | string> }[] }

const CATS: { key: string; label: string }[] = [
  { key: 'ATK Buff', label: 'อาหารบัฟโจมตี' },
  { key: 'DEF Buff', label: 'อาหารบัฟป้องกัน' },
  { key: 'Speed Buff', label: 'อาหารบัฟความเร็ว' },
];
const stepBtn = 'clip-oct-sm size-11 shrink-0 bg-rune text-lg text-parchment hover:text-gem disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-gem';

export interface AmmoRow { name: string; tier: string | null; physDmg: number; weapon: string | null; buyTria: number | null }

export const BuffPanel = memo(function BuffPanel({ foods, skills, ammo = [], buffs, stats, onChange }: {
  foods: BuffFoodRow[]; skills: BuffSkillRow[]; ammo?: AmmoRow[]; buffs: BuffInput; stats: BuildStats; onChange: (b: BuffInput) => void;
}) {
  const holdsBow = /bow/i.test(stats.weaponType ?? '');
  const catOf = (name: string) => foods.find((f) => f.name === name)?.effect ?? '';
  const setFood = (cat: string, name: string) => {
    const rest = buffs.foods.filter((f) => catOf(f) !== cat && foods.some((x) => x.name === f));
    onChange({ ...buffs, foods: name ? [...rest, name] : rest });
  };
  const setSkill = (name: string, v: { level: number; override?: number | null } | null) => {
    const next = { ...buffs.skills };
    if (!v) delete next[name]; else next[name] = v;
    onChange({ ...buffs, skills: next });
  };
  const ruleSkills = skills.filter((s) => BUFF_SKILL_RULES[s.name]);
  const activeCount = buffs.foods.length + Object.values(buffs.skills).filter((v) => v.level > 0).length + (buffs.arrow ? 1 : 0);

  return (
    <Card title="บัฟ · อาหาร + สกิล" right={activeCount > 0
      ? <button type="button" className="min-h-11 px-3 text-xs text-muted hover:text-gem" onClick={() => onChange({ foods: [], skills: {}, arrow: null })}>ปิดบัฟทั้งหมด</button>
      : <span className="text-xs text-faint">ยังไม่เปิดบัฟ</span>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {CATS.map((c) => {
          const list = foods.filter((f) => f.effect === c.key);
          const cur = buffs.foods.find((f) => catOf(f) === c.key) ?? '';
          const info = list.find((f) => f.name === cur);
          return (
            <label key={c.key} className="flex min-w-0 flex-col gap-1 text-sm">
              <span className="text-xs text-muted">{c.label}</span>
              <IconSelect aria-label={c.label} size={28} value={cur} onChange={(v) => setFood(c.key, v)}
                options={[{ value: '', label: '— ไม่กิน —', icon: null }, ...list.map((f) => ({ value: f.name, label: f.name }))]} />
              {info && <span className="text-[13px] break-words text-gem">{info.affects.join(' · ')}</span>}
            </label>
          );
        })}
      </div>

      {ammo.length > 0 && (holdsBow || buffs.arrow) && (
        <label className="mt-4 flex min-w-0 flex-col gap-1 text-sm">
          <span className="text-xs text-muted">ลูกศรที่ใช้ (ธนู)</span>
          <IconSelect aria-label="ลูกศรที่ใช้" size={28} value={buffs.arrow ?? ''} onChange={(v) => onChange({ ...buffs, arrow: v || null })}
            options={[{ value: '', label: '— ไม่ใส่ลูกศร —', icon: null }, ...ammo.map((a) => ({ value: a.name, label: a.name, sub: `${a.tier ?? ''} · P.ATK +${a.physDmg}${a.buyTria != null ? ` · ${a.buyTria} Tria` : ''}` }))]} />
          {buffs.arrow && <span className={`text-[13px] ${holdsBow ? 'text-ok' : 'text-warn'}`}>{holdsBow ? `P.ATK +${ammo.find((a) => a.name === buffs.arrow)?.physDmg ?? 0} ทุกการโจมตี · ใช้ลูกศร 1 ดอกต่อนัด` : 'ยังไม่ได้ถือธนู — ลูกศรยังไม่มีผล'}</span>}
        </label>
      )}

      <div className="mt-5 flex flex-col gap-2">
        <span className="font-display text-[13px] font-bold text-bronze">สกิลบัฟ <Unconfirmed /></span>
        {ruleSkills.map((s) => {
          const rule = BUFF_SKILL_RULES[s.name];
          const cfg = buffs.skills[s.name];
          const on = !!cfg && cfg.level > 0;
          const maxLv = Math.max(...s.levels.map((l) => l.level));
          const lv = on ? cfg.level : maxLv;
          const wiki = s.levels.find((l) => l.level === lv)?.extra[rule.key];
          const toggle = () => setSkill(s.name, on ? null : { level: lv, override: null });
          return (
            <div key={s.name} className={`clip-oct-sm flex flex-wrap items-center gap-2 p-2 ${on ? 'bg-panel-2' : 'bg-night'}`}>
              <button type="button" role="switch" aria-checked={on} onClick={toggle}
                className={`flex min-h-11 min-w-0 flex-[1_1_180px] items-center gap-2 px-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-gem ${on ? 'text-gem' : 'text-muted'}`}>
                <span className={`flex size-5 shrink-0 items-center justify-center border ${on ? 'border-gem bg-gem-deep' : 'border-bronze-dim'}`} aria-hidden>{on && <Diamond size={8} />}</span>
                <span className={`clip-oct-sm flex size-10 shrink-0 items-center justify-center ${on ? 'bg-card' : 'bg-card/50'}`}><ItemIcon name={s.name} size={30} className={on ? '' : 'opacity-60'} /></span>
                <span className="min-w-0">
                  <span className="block font-medium break-words text-parchment-hi">{s.name}{s.job ? <span className="ml-1 text-xs font-normal text-faint">(<ItemIcon name={s.job} size={14} className="mr-0.5 align-[-0.15em]" />{s.job})</span> : null}</span>
                  <span className="block text-xs">{rule.label}{typeof wiki === 'number' ? wiki : '?'}{rule.unit ?? ''}{rule.key2 ? ` · ${rule.label2}${s.levels.find((l) => l.level === lv)?.extra[rule.key2] ?? '?'}` : ''} <span className="text-faint">ที่ Lv.{lv}</span></span>
                </span>
              </button>
              {on && (
                <div className="flex flex-[1_1_220px] items-center gap-1.5">
                  <button type="button" className={stepBtn} disabled={lv <= 1} onClick={() => setSkill(s.name, { ...cfg, level: lv - 1 })} aria-label={`ลดเลเวล ${s.name}`}>−</button>
                  <select className={`${inputCls} px-1 text-center`} value={lv} onChange={(e) => setSkill(s.name, { ...cfg, level: Number(e.target.value) })} aria-label={`เลเวล ${s.name}`}>
                    {s.levels.map((l) => <option key={l.level} value={l.level}>Lv.{l.level}</option>)}
                  </select>
                  <button type="button" className={stepBtn} disabled={lv >= maxLv} onClick={() => setSkill(s.name, { ...cfg, level: lv + 1 })} aria-label={`เพิ่มเลเวล ${s.name}`}>+</button>
                  <input type="number" inputMode="decimal" className={`${inputCls} max-w-24`} placeholder={typeof wiki === 'number' ? String(wiki) : 'ค่า'}
                    value={cfg.override ?? ''} aria-label={`ค่าบัฟ ${s.name} (เว้นว่าง = ตามวิกิ)`} title="เว้นว่าง = ใช้ค่าตามวิกิ"
                    onChange={(e) => { const v = e.target.value === '' ? null : Number(e.target.value); setSkill(s.name, { ...cfg, override: v != null && Number.isFinite(v) ? Math.max(-999, Math.min(999, v)) : null }); }} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {stats.buffs.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1 text-[14px]">
          {stats.buffs.map((x) => (
            <li key={x.name} className="flex items-start gap-2"><ItemIcon name={x.name.replace(/ Lv\.\d+$/, '')} size={20} className="mt-0.5" /><span className="min-w-0 break-words"><span className="text-parchment-hi">{x.name}</span> <span className="text-gem">{x.effects.join(' · ') || 'ไม่มีผลต่อสเตตัสที่คำนวณ'}</span></span></li>
          ))}
          <li className="text-xs text-faint">Dmg Up จากบัฟบวกรวมกับ Dmg Up จากของใส่ (cap 150%)</li>
        </ul>
      )}
      <p className="mt-3 text-[13px] text-faint">อาหารกินได้หมวดละ 1 จาน (ทับกันไม่ได้) <Unconfirmed /> · ช่องตัวเลข = แก้ค่าบัฟเอง เว้นว่างใช้ค่าวิกิ</p>
    </Card>
  );
});
