'use client';
/**
 * การ์ดสเตตัส เรียงตามหน้า "Combat Stats" ในเกม (คู่ซ้าย-ขวา) + เผ่า/ธาตุ/ขนาด/Codex
 * ค่าที่บัฟ (อาหาร/สกิล) ทำให้เปลี่ยน จะมีป้าย "บัฟ +x" แยกให้เห็น
 */
import { memo } from 'react';
import type { BuildStats } from '@/engine/build-stats.ts';
import type { DerivedKey } from '@/engine/stats.ts';
import { CAPS } from '@/engine/constants.ts';
import { CODEX_SIZES, codexTotals, type Codex } from '@/engine/codex.ts';
import { Card, fmt } from '../ui.tsx';
import { OrnamentHeading, WarnRow } from '../fantasy.tsx';
import { ItemIcon, LeadIcon } from '../ItemIcon.tsx';

type Row = { k: DerivedKey } | { other: string; label: string; pct?: boolean };
/** ลำดับเดียวกับในเกม */
const ROWS: Row[] = [
  { k: 'Max HP' }, { k: 'Max MP' }, { k: 'HP/s' }, { k: 'MP/s' }, { k: 'DEF' }, { k: 'MDEF' }, { k: 'P.ATK' }, { k: 'M.ATK' },
  { k: 'Crit Rate' }, { k: 'Crit Dmg' }, { k: 'Dmg Up' }, { k: 'Ign DEF' }, { k: 'Cast Spd' }, { k: 'Atk Spd' }, { k: 'Pierce' }, { k: 'Move Spd' },
  { k: 'Block' }, { k: 'P.Block' }, { other: 'CC Resist', label: 'CC Resist', pct: true }, { other: 'CC Reduction', label: 'CC Reduce', pct: true },
  { k: 'PvP Dmg' }, { k: 'PvP Resist' }, { k: 'PvE Dmg' }, { k: 'PvE Resist' },
];
const PCT = new Set<DerivedKey>(['Crit Rate', 'Crit Dmg', 'Dmg Up', 'Ign DEF', 'Block', 'P.Block', 'Pierce', 'PvE Dmg', 'PvE Resist', 'PvP Dmg', 'PvP Resist']);
const X = new Set<DerivedKey>(['Cast Spd', 'Atk Spd']);
const DEC2 = new Set<DerivedKey>(['Atk Spd', 'Cast Spd', 'HP/s', 'MP/s', 'Move Spd']);
const ATTACK = new Set<string>(['P.ATK', 'M.ATK', 'Crit Rate', 'Crit Dmg', 'Dmg Up', 'Ign DEF', 'Cast Spd', 'Atk Spd', 'Pierce', 'PvP Dmg', 'PvE Dmg']);

const otherSum = (st: BuildStats, name: string) => st.other.filter((o) => o.name.toLowerCase() === name.toLowerCase()).reduce((a, o) => a + o.value, 0);
const sign = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '');

export const StatsSheet = memo(function StatsSheet({ stats, base, race, codex }: { stats: BuildStats; base: BuildStats; race: string; codex: Codex }) {
  const D = stats.derived;
  const element = stats.stones.find((s) => s.grantsElement)?.grantsElement ?? 'Neutral';
  const sizePct = (size: string) => 100 + stats.stones.filter((s) => s.vsSize && s.vsSize.size.toLowerCase() === size.toLowerCase()).reduce((a, s) => a + (s.vsSize?.pct ?? 0), 0) + Math.min(stats.foodSizePct, CAPS.foodSizeDmg);
  const ct = codexTotals(codex);
  const codexRows = [
    ...Object.entries(ct.race).filter(([, v]) => v).map(([r, v]) => [r.replace('-', ''), v] as const),
    ...Object.entries(ct.size).filter(([, v]) => v).map(([z, v]) => [z, v] as const),
    ...(ct.all ? [['all', ct.all] as const] : []),
  ];
  const mining = otherSum(stats, 'Mining Speed'), mineral = otherSum(stats, 'Mineral Chance');
  const shownOther = new Set(['cc resist', 'cc reduction', 'mining speed', 'mineral chance']);
  const rest = stats.other.filter((o) => !shownOther.has(o.name.toLowerCase()));

  return (
    <Card title="สเตตัสการต่อสู้">
      {stats.warnings.length > 0 && <ul className="mb-4 space-y-1.5">{stats.warnings.slice(0, 12).map((w) => <WarnRow key={w} level={/เกิน/.test(w) ? 'warn' : 'error'}><LeadIcon text={w} /></WarnRow>)}</ul>}
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {ROWS.map((r) => {
          if ('other' in r) {
            const v = otherSum(stats, r.other), b = v - otherSum(base, r.other);
            return <Tile key={r.label} label={r.label} value={`${fmt(v, 1)}${r.pct ? '%' : ''}`} buff={Math.abs(b) > 1e-9 ? `${sign(b)}${fmt(Math.abs(b), 1)}${r.pct ? '%' : ''}` : ''} />;
          }
          const k = r.k, v = D[k], dec = DEC2.has(k) ? 2 : 1, unit = PCT.has(k) ? '%' : X.has(k) ? 'x' : '';
          const bv = v.value - base.derived[k].value;
          const bonus = v.bonus - bv;
          return (
            <Tile key={k} label={k} attack={ATTACK.has(k)} lost={v.lost > 0 ? `เกิน cap ${v.cap}${unit} เสีย ${fmt(v.lost, dec)}` : ''}
              value={`${fmt(v.value, dec)}${unit}`}
              bonus={Math.abs(bonus) > 1e-9 ? `${sign(bonus)}${fmt(Math.abs(bonus), dec)}${unit}` : ''}
              buff={Math.abs(bv) > 1e-9 ? `${sign(bv)}${fmt(Math.abs(bv), dec)}${unit}` : ''}
            />
          );
        })}
      </dl>

      <OrnamentHeading full align="left" className="mt-5 mb-2">เผ่า · ธาตุ · ขนาด · โคเด็กซ์</OrnamentHeading>
      <dl className="grid grid-cols-1 gap-x-6 text-sm sm:grid-cols-2 xl:grid-cols-3">
        <Line k="Race" v={race} icon={race} />
        <Line k="Element ATK" v={element} />
        <Line k="Element DEF" v="Neutral" note="ยังไม่มีข้อมูลเกราะธาตุ" />
        {CODEX_SIZES.map((s) => <Line key={s} k={`${s} (%)`} v={`${fmt(sizePct(s), 1)}%`} />)}
        {codexRows.length ? codexRows.map(([k, v]) => <Line key={k} k={`Codex vs ${k}`} v={`+${fmt(v, 1)}%`} gem />) : <Line k="Codex" v="ยังไม่กรอก" note="กรอกที่การ์ด Codex" />}
        <Line k="Mining Speed" v={`+${fmt(mining, 1)}%`} />
        <Line k="Mineral Chance" v={`${fmt(mineral, 1)}%`} />
      </dl>
      {rest.length > 0 && <p className="mt-3 text-xs text-faint">อื่นๆ: {rest.map((o) => `${o.name} +${fmt(o.value, 2)}`).join(' · ')}</p>}
      <p className="mt-3 text-[12px] text-faint">
        <span className="text-gem">สีเขียว</span> = จากของใส่/หิน/สัตว์/ฉายา/passive · <span className="rounded bg-gem-deep/60 px-1 text-gem-hi">บัฟ</span> = จากอาหาร/สกิลบัฟที่เปิดอยู่
      </p>
    </Card>
  );
});

function Tile({ label, value, bonus = '', buff = '', lost = '', extra = '', attack = false }: { label: string; value: string; bonus?: string; buff?: string; lost?: string; extra?: string; attack?: boolean }) {
  return (
    <div className={`clip-oct-sm flex min-w-0 flex-col px-3 py-2 ${buff ? 'bg-gem-deep/30' : 'bg-panel-2'}`}>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className={`font-display text-[19px] leading-tight font-bold break-all tabular-nums ${lost ? 'text-danger' : attack ? 'text-gem' : 'text-parchment-hi'}`}>
        {value}
        {bonus && <span className={`ml-1 font-sans text-[12px] font-normal ${bonus.startsWith('−') ? 'text-danger' : 'text-[#7ee08a]'}`}>{bonus}</span>}
      </dd>
      {buff && <span className="mt-0.5 self-start rounded bg-gem-deep/60 px-1.5 text-[11px] text-gem-hi">บัฟ {buff}</span>}
      {extra && <span className="mt-0.5 text-[11px] break-words text-gem-hi">{extra}</span>}
      {lost && <span className="text-[11px] text-danger">{lost}</span>}
    </div>
  );
}
function Line({ k, v, note, gem, icon }: { k: string; v: string; note?: string; gem?: boolean; icon?: string }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 border-b border-rune py-1.5">
      <dt className="min-w-0 break-words text-muted">{k}</dt>
      <dd className={`text-right tabular-nums ${gem ? 'text-gem' : 'text-parchment'}`}>{icon && <ItemIcon name={icon} size={18} className="mr-1 align-[-0.25em]" />}{v}{note && <span className="block text-[10px] text-faint">{note}</span>}</dd>
    </div>
  );
}
