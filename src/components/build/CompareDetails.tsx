'use client';
/** เทียบบิลด์ → แท็บ "ของที่ใส่": รายละเอียดไอเท็ม (กดดูสเตตัสแต่ละชิ้น) + บัฟที่ได้ (อาหาร / สกิลบัฟ / passive) */
import { useEffect } from 'react';
import type { BuildStats, PieceReport } from '@/engine/build-stats.ts';
import type { WebBuild } from '@/engine/build-share.ts';
import { ALL_SLOTS } from './GearBoard.tsx';
import { TIER_COLORS } from './GearImage.tsx';
import { ItemIcon } from '../ItemIcon.tsx';
import { Card, fmt } from '../ui.tsx';
import { BUILD_COLORS } from './CompareArena.tsx';

const RARITY_TH: Record<string, string> = { Common: 'ธรรมดา', Uncommon: 'ไม่ธรรมดา', Rare: 'หายาก', Epic: 'มหากาพย์', Legendary: 'ตำนาน' };

export interface DetailRef { build: number; slot: string }

/** แผงรายละเอียดไอเท็ม (เปิดจากการกดช่องในตาราง) */
export function ItemDetail({ at, builds, stats, onClose }: { at: DetailRef; builds: WebBuild[]; stats: BuildStats[]; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const w = builds[at.build], st = stats[at.build];
  const slot = ALL_SLOTS.find((s) => s.id === at.slot);
  const piece: PieceReport | undefined = st.pieces.find((p) => p.slot === at.slot);
  const isPet = at.slot === 'Pet', isMount = at.slot === 'Mount';
  const name = isPet ? w.pet?.name : isMount ? w.mount : w.gear[at.slot]?.item;
  const extra = isPet || isMount ? st.other.filter((o) => name && o.source.includes(name)) : [];
  const rolls = piece?.stats.filter((s) => s.rollPct != null).map((s) => s.rollPct!) ?? [];
  const avg = rolls.length ? rolls.reduce((a, b) => a + b, 0) / rolls.length : null;
  // ชิ้นเดียวกันในบิลด์อื่น (เทียบค่าเร็วๆ)
  const others = builds.map((b, i) => ({ i, p: stats[i].pieces.find((p) => p.slot === at.slot), b })).filter((x) => x.i !== at.build && x.p);
  return (
    <div role="dialog" aria-modal="true" aria-label={`รายละเอียด ${name ?? ''}`} className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={onClose}>
      <div className="flex h-full w-full max-w-[460px] flex-col overflow-y-auto border-l border-bronze-dim bg-obsidian p-5 motion-safe:animate-[page-in_.2s_ease-out]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <p className="eyebrow flex items-center gap-2 text-faint" lang="en"><span aria-hidden className="h-3 w-[3px]" style={{ background: BUILD_COLORS[at.build] }} />{w.name}</p>
          <button type="button" onClick={onClose} className="min-h-10 px-2 text-muted hover:text-parchment-hi" aria-label="ปิด">✕</button>
        </div>
        <div className="mt-3 flex items-center gap-4">
          <span className="flex size-20 shrink-0 items-center justify-center border border-bronze-dim bg-[#1c1c1e]"><ItemIcon name={name ?? ''} size={68} fallback={(name ?? '?').slice(0, 1)} /></span>
          <div className="min-w-0">
            <p className="text-[13px] text-faint">{slot?.label ?? at.slot}{piece?.item.tier ? ` · ${piece.item.tier}` : ''}{piece?.item.weaponType ? ` · ${piece.item.weaponType}` : ''}</p>
            <h3 className="text-[20px] leading-tight font-bold break-words text-parchment-hi">{name}{piece?.upgrade ? <span className="ml-1.5 text-signal">+{piece.upgrade}</span> : null}{isPet && w.pet?.level ? <span className="ml-1.5 text-[15px] text-muted">Lv.{w.pet.level}</span> : null}</h3>
            {avg != null && <p className="mt-0.5 text-[13px] text-muted">ค่าสุ่มเฉลี่ย <b className="text-parchment-hi tabular-nums">{fmt(avg, 0)}%</b></p>}
          </div>
        </div>

        {piece && (
          <section className="mt-6">
            <h4 className="mb-2 text-[13px] font-semibold text-parchment-hi">สเตตัสของชิ้นนี้</h4>
            <ul className="flex flex-col border-y border-bronze-dim">
              {piece.stats.map((s) => {
                const src = piece.item.stats.find((x) => x.stat === s.stat);
                const u = src?.isPercent ? '%' : '';
                const col = s.rarity ? TIER_COLORS[s.rarity] : '#8a8a8e';
                return (
                  <li key={s.stat} className="border-b border-bronze-dim py-2 last:border-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2 text-[14px] text-muted"><span aria-hidden className="size-2 shrink-0" style={{ background: col }} />{s.stat}</span>
                      <span className="font-semibold text-parchment-hi tabular-nums">{s.shown > 0 ? '+' : ''}{fmt(s.shown, 2)}{u}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[12px] text-faint">
                      {s.rollPct != null ? (<>
                        <span className="h-1 flex-1 bg-panel-2"><span className="block h-full" style={{ width: `${Math.max(3, s.rollPct)}%`, background: col }} /></span>
                        <span className="tabular-nums">สุ่มได้ {fmt(s.rollPct, 0)}%{s.rarity ? ` · ${RARITY_TH[s.rarity] ?? s.rarity}` : ''}</span>
                      </>) : <span>ค่าคงที่</span>}
                      {src && src.min !== src.max && <span className="shrink-0 tabular-nums">ช่วง {fmt(src.min, 2)}–{fmt(src.max, 2)}{u}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {piece && (
          <section className="mt-6">
            <h4 className="mb-2 text-[13px] font-semibold text-parchment-hi">หินวิญญาณ <span className="font-normal text-faint">{piece.stones.length}/{piece.maxSlots} ช่อง</span></h4>
            {!piece.stones.length ? <p className="text-[13px] text-faint">ยังไม่ได้ใส่หิน</p> : (
              <ul className="flex flex-col gap-2">
                {piece.stones.map((sd, k) => (
                  <li key={k} className="border border-bronze-dim bg-panel p-3">
                    <p className="flex items-center gap-2 text-[14px] font-semibold text-parchment-hi"><ItemIcon name={sd.name} size={22} />{sd.name}</p>
                    <ul className="mt-1 space-y-0.5 text-[13px] text-muted">
                      {sd.passive.map((x, j) => <li key={j}>· {x.text || `${x.stat} ${x.value != null ? `+${fmt(x.value, 2)}` : ''}`}</li>)}
                      {sd.vsRace && <li>· ดาเมจใส่เผ่า {sd.vsRace.race} +{sd.vsRace.pct}%</li>}
                      {sd.vsSize && <li>· ดาเมจใส่ขนาด {sd.vsSize.size} +{sd.vsSize.pct}%</li>}
                      {sd.grantsElement && <li>· เปลี่ยนธาตุเป็น {sd.grantsElement}</li>}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {(isPet || isMount) && (
          <section className="mt-6">
            <h4 className="mb-2 text-[13px] font-semibold text-parchment-hi">โบนัสที่ได้</h4>
            {!extra.length ? <p className="text-[13px] text-faint">ไม่มีโบนัสสเตตัส</p> : (
              <ul className="flex flex-col border-y border-bronze-dim">{extra.map((o, k) => <li key={k} className="flex justify-between border-b border-bronze-dim py-2 text-[14px] last:border-0"><span className="text-muted">{o.name}</span><b className="text-parchment-hi tabular-nums">+{fmt(o.value, 2)}</b></li>)}</ul>
            )}
          </section>
        )}

        {piece?.warnings.length ? <ul className="mt-4 space-y-1 text-[13px] text-warn">{piece.warnings.map((x, k) => <li key={k}>⚠ {x}</li>)}</ul> : null}

        {others.length > 0 && (
          <section className="mt-6">
            <h4 className="mb-2 text-[13px] font-semibold text-parchment-hi">ช่องเดียวกันในบิลด์อื่น</h4>
            <ul className="flex flex-col gap-1.5">
              {others.map(({ i, p, b }) => (
                <li key={i} className="flex items-center gap-2 border border-bronze-dim px-3 py-2 text-[13px]">
                  <span aria-hidden className="h-4 w-[3px]" style={{ background: BUILD_COLORS[i] }} />
                  <span className="min-w-0 flex-1 truncate text-muted">{b.name}: <span className="text-parchment-hi">{p!.item.name}{p!.upgrade ? ` +${p!.upgrade}` : ''}</span></span>
                  <span className="shrink-0 text-faint tabular-nums">{p!.stats.filter((s) => s.rollPct != null).length ? `${fmt(p!.stats.filter((s) => s.rollPct != null).reduce((a, s) => a + s.rollPct!, 0) / p!.stats.filter((s) => s.rollPct != null).length, 0)}%` : ''}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

/** บัฟที่แต่ละบิลด์ได้: อาหาร · สกิลบัฟ · passive (พร้อมผลที่นับจริง) */
export function BuffCompare({ builds, stats }: { builds: WebBuild[]; stats: BuildStats[] }) {
  return (
    <Card title="บัฟที่ได้" right={<span className="text-xs text-faint">ผลที่นับเข้าสเตตัสจริงของแต่ละบิลด์</span>}>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, 260px), 1fr))` }}>
        {builds.map((w, i) => {
          const st = stats[i];
          const foods = w.buffs?.foods ?? [];
          const skillBuffs = Object.entries(w.buffs?.skills ?? {}).filter(([, v]) => v.level > 0);
          const eff = (n: string) => st.buffs.find((b) => b.name === n || b.name.startsWith(n))?.effects ?? [];
          const actives = st.passives.filter((p) => p.active);
          return (
            <div key={i} className="@container border border-bronze-dim bg-obsidian p-3" style={{ boxShadow: `inset 0 2px 0 ${BUILD_COLORS[i]}` }}>
              <p className="truncate text-[14px] font-semibold text-parchment-hi">{w.name}</p>
              <div className="grid gap-x-6 @2xl:grid-cols-3">
              {([
                ['อาหาร', foods.map((f) => ({ name: f, sub: '', fx: eff(f) }))],
                ['สกิลบัฟ', skillBuffs.map(([n, v]) => ({ name: n, sub: `Lv.${v.level}`, fx: eff(n) }))],
                ['สกิล passive ที่ทำงาน', actives.map((p) => ({ name: p.name, sub: `Lv.${p.level}`, fx: p.effects }))],
              ] as const).map(([label, list]) => (
                <div key={label} className="mt-3">
                  <p className="mb-1 text-[12px] text-faint">{label} <span className="tabular-nums">({list.length})</span></p>
                  {!list.length ? <p className="text-[13px] text-[#6c6c70]">—</p> : (
                    <ul className="flex flex-col gap-1">
                      {list.map((x) => (
                        <li key={x.name} className="flex gap-2 text-[13px]">
                          <ItemIcon name={x.name} size={22} fallback={x.name.slice(0, 1)} />
                          <span className="min-w-0">
                            <span className="block text-parchment-hi">{x.name}{x.sub && <span className="ml-1 text-faint">{x.sub}</span>}</span>
                            {x.fx.length > 0 && <span className="block text-[12px] text-ok">{x.fx.join(' · ')}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
