'use client';
/**
 * PvP — ดาเมจระหว่างผู้เล่น
 * 1) ตารางดวล: ทุกบิลด์ตีทุกบิลด์ (แถว = ผู้ตี, คอลัมน์ = ผู้โดน) → ตีกี่ทีตาย / TTK · ใครชนะเมื่อดวลกันตัวต่อตัว
 * 2) เป้าผู้เล่นกำหนดเอง: ใส่ DEF / MDEF / HP / PvP Resist ของคู่แข่ง
 * สูตรเดียวกับ PvE + ขั้น PvP (PvP Dmg ของผู้ตี × (1 − PvP Resist ของผู้โดน), เพดาน 50%)
 */
import { useMemo, useState } from 'react';
import type { SkillData, Target } from '@/engine/combat.ts';
import { playerTarget, skillRowsOf } from '@/lib/build-eval.ts';
import { Card, fmt, fmtDuration, NumberField } from '../ui.tsx';
import { ItemIcon } from '../ItemIcon.tsx';
import { BUILD_COLORS, type ArenaBuild } from './CompareArena.tsx';

interface Hit { dps: number; perCast: number; hits: number | null; ttk: number | null; skill: string }

function hitOf(b: ArenaBuild, t: Target, skills: SkillData[]): Hit {
  const best = skillRowsOf(b.w, b.st, skills, t)[0];
  const dps = best?.result.dps ?? 0, perCast = best?.result.perCast ?? 0;
  return { dps, perCast, hits: perCast > 0 ? Math.ceil(t.hp / perCast) : null, ttk: dps > 0 ? t.hp / dps : null, skill: best ? `${best.name}${best.level ? ` Lv.${best.level}` : ''}` : '—' };
}

function Tag({ i, name }: { i: number; name: string }) {
  return <span className="inline-flex min-w-0 items-center gap-1.5"><span aria-hidden className="h-3 w-[3px] shrink-0" style={{ background: BUILD_COLORS[i] }} /><span className="truncate">{name}</span></span>;
}

export function PvpArena({ builds, skills }: { builds: ArenaBuild[]; skills: SkillData[] }) {
  const targets = useMemo(() => builds.map((b) => playerTarget(b.w, b.st)), [builds]);
  const matrix = useMemo(() => builds.map((a) => targets.map((t) => hitOf(a, t, skills))), [builds, targets, skills]);
  const [custom, setCustom] = useState({ def: 300, mdef: 200, hp: 5000, pvp: 0 });
  const customT: Target = { kind: 'player', name: 'คู่แข่ง', def: custom.def, mdef: custom.mdef, hp: Math.max(1, custom.hp), defenceElement: 'Neutral', race: null, size: 'Medium', raceResistPct: 0, physDmgTakenPct: 0, magicDmgTakenPct: 0, rangedDmgTakenPct: 0, dmgReductionBuffPct: 0, pvpResistPct: custom.pvp };
  const vsCustom = useMemo(() => builds.map((b) => hitOf(b, customT, skills)), [builds, skills, custom]); // eslint-disable-line react-hooks/exhaustive-deps

  // ผลดวล 1:1 — ใครฆ่าอีกฝ่ายได้ก่อน (TTK น้อยกว่า)
  const duel = (i: number, j: number): 'win' | 'lose' | 'draw' | null => {
    const a = matrix[i][j].ttk, b = matrix[j][i].ttk;
    if (a == null && b == null) return null;
    if (b == null || (a != null && a < b * 0.97)) return 'win';
    if (a == null || b < a * 0.97) return 'lose';
    return 'draw';
  };
  const wins = builds.map((_, i) => builds.reduce((n, _b, j) => n + (i !== j && duel(i, j) === 'win' ? 1 : 0), 0));

  return (
    <div className="flex flex-col gap-4">
      {builds.length >= 2 ? (
        <Card title="ตารางดวล PvP" right={<span className="text-xs text-faint">แถว = ผู้ตี · คอลัมน์ = ผู้โดน · ใช้สกิลแรงสุดของผู้ตี</span>}>
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-[13px]" style={{ minWidth: `${170 + builds.length * 128}px` }}>
              <colgroup><col className="w-[170px]" />{builds.map((_, j) => <col key={j} />)}</colgroup>
              <thead>
                <tr className="text-left text-[12px] text-faint">
                  <th className="pb-2 font-medium">ผู้ตี ↓ / ผู้โดน →</th>
                  {builds.map((b, j) => <th key={j} className="pb-2 font-medium"><Tag i={j} name={b.w.name} /><span className="block text-[11px] font-normal tabular-nums">HP {fmt(targets[j].hp)} · DEF {fmt(targets[j].def)} · MDEF {fmt(targets[j].mdef)}</span></th>)}
                </tr>
              </thead>
              <tbody>
                {builds.map((a, i) => (
                  <tr key={i} className="border-t border-bronze-dim">
                    <th className="py-2 pr-2 text-left font-semibold text-parchment-hi"><Tag i={i} name={a.w.name} /><span className="block text-[11px] font-normal text-faint">ชนะดวล {wins[i]} / {builds.length - 1}</span></th>
                    {builds.map((_, j) => {
                      const h = matrix[i][j], r = i === j ? null : duel(i, j);
                      return (
                        <td key={j} className={`px-2 py-2 align-top ${i === j ? 'bg-panel-2/40' : ''}`}>
                          <span className="block font-display text-[16px] font-bold text-parchment-hi tabular-nums">{h.hits == null ? '—' : `${fmt(h.hits)} ที`}</span>
                          <span className="block text-[12px] text-muted tabular-nums">{fmtDuration(h.ttk)} · {fmt(h.perCast)}/ครั้ง</span>
                          {r && <span className={`mt-1 inline-block px-1.5 text-[11px] font-semibold ${r === 'win' ? 'bg-parchment-hi text-black' : r === 'lose' ? 'border border-danger/70 text-danger' : 'border border-rune text-muted'}`}>{r === 'win' ? 'ชนะดวล' : r === 'lose' ? 'แพ้ดวล' : 'สูสี'}</span>}
                          {i === j && <span className="block text-[11px] text-faint">ตีตัวเอง (มิเรอร์)</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-faint">"ชนะดวล" = ฆ่าอีกฝ่ายได้เร็วกว่า (TTK ต่างกันเกิน 3%) เมื่อยืนตีกันตัวต่อตัว ไม่นับหลบ/บล็อก/ฮีล/คุมฝูง · รวม PvP Dmg ของผู้ตี และ PvP Resist ของผู้โดน (เพดาน 50%)</p>
        </Card>
      ) : (
        <p className="border border-dashed border-rune px-4 py-3 text-[13px] text-faint">เพิ่มบิลด์ที่จะเทียบเป็น 2 บิลด์ขึ้นไป เพื่อดูตารางดวล PvP ระหว่างกัน — หรือใช้ "คู่แข่งกำหนดเอง" ด้านล่าง</p>
      )}

      <Card title="คู่แข่งกำหนดเอง" right={<span className="text-xs text-faint">ใส่ค่าที่เห็นในหน้าสเตตัสของคู่แข่ง</span>}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumberField label="DEF" value={custom.def} onChange={(v) => setCustom({ ...custom, def: v })} />
          <NumberField label="MDEF" value={custom.mdef} onChange={(v) => setCustom({ ...custom, mdef: v })} />
          <NumberField label="Max HP" value={custom.hp} onChange={(v) => setCustom({ ...custom, hp: v })} />
          <NumberField label="PvP Resist %" value={custom.pvp} onChange={(v) => setCustom({ ...custom, pvp: v })} />
        </div>
        <ul className="mt-4 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))' }}>
          {builds.map((b, i) => {
            const h = vsCustom[i];
            return (
              <li key={i} className="border border-bronze-dim bg-obsidian p-3" style={{ boxShadow: `inset 0 2px 0 ${BUILD_COLORS[i]}` }}>
                <p className="text-[13px] font-semibold text-parchment-hi"><Tag i={i} name={b.w.name} /></p>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  {([['ตีกี่ทีตาย', h.hits == null ? '—' : fmt(h.hits)], ['TTK', fmtDuration(h.ttk)], ['DPS', fmt(h.dps)]] as const).map(([k, v]) => (
                    <div key={k} className="bg-panel-2/60 px-1 py-1.5"><p className="text-[11px] text-faint">{k}</p><p className="font-display text-[16px] font-bold text-parchment-hi tabular-nums">{v}</p></div>
                  ))}
                </div>
                <p className="mt-2 flex items-center gap-1.5 truncate text-[12px] text-muted"><ItemIcon name={h.skill.replace(/ Lv\.\d+$/, '')} size={16} />{h.skill} · {fmt(h.perCast)}/ครั้ง</p>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
