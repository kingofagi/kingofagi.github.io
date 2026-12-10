/** ข้อความบอกความสามารถของหิน Spirit Stone ครบทุกอย่าง (สเตตัส + ดาเมจ vs เผ่า/ขนาด + ธาตุ + proc) */
interface StoneLike {
  passive: { stat: string; text: string }[];
  vsRace: { race: string; pct: number } | null;
  vsSize: { size: string; pct: number } | null;
  grantsElement: string | null;
  proc?: Record<string, unknown> | null;
}
export function stoneEffects(st: StoneLike): string[] {
  const out = st.passive.map((p) => `${p.stat} ${p.text}`);
  if (st.vsRace) out.push(`ดาเมจ vs ${st.vsRace.race} +${st.vsRace.pct}%`);
  if (st.vsSize) out.push(`ดาเมจ vs ${st.vsSize.size} +${st.vsSize.pct}%`);
  if (st.grantsElement) out.push(`ธาตุ ${st.grantsElement}`);
  if (st.proc) out.push(`Proc ${[st.proc.Name, st.proc.Chance].filter(Boolean).join(' ')}`.trim());
  return out;
}
export const stoneEffectText = (st: StoneLike) => stoneEffects(st).join(' · ') || '-';
