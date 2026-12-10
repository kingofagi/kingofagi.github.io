/** ชิ้นส่วน UI ชุดดีไซน์มินิมอล (ดำ/ขาว ขอบคม · ชื่อคอมโพเนนต์เดิมคงไว้) — ใช้ได้ทั้ง server/client */
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';

export function Diamond({ size = 8, color = 'var(--color-gem)', className = '' }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" aria-hidden className={`shrink-0 ${className}`}>
      <rect x="1" y="1" width="6" height="6" fill={color} />
    </svg>
  );
}

/** โลโก้เพชรซ้อน 2 ชั้น */
export function LogoGem({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden className="shrink-0">
      <path d="M14 2 L25 14 L14 26 L3 14 Z" className="fill-gem-deep stroke-gem" strokeWidth="1.5" />
      <path d="M14 7 L20 14 L14 21 L8 14 Z" className="fill-gem" />
    </svg>
  );
}

/** ยืดช่องไฟเฉพาะข้อความอังกฤษ — ภาษาไทยยืดแล้วสระ/วรรณยุกต์ลอยแยกจากพยัญชนะ */
export const orn = (text: ReactNode) => (typeof text === 'string' && /[\u0E00-\u0E7F]/.test(text) ? 'font-bold tracking-normal' : 'tracking-orn');

/** เส้น — ข้อความ Cinzel — เส้น · full = เส้นยาวเต็มแถว (หัวกลุ่ม) */
export function OrnamentHeading({ children, full = false, align = 'center', className = '' }: { children: ReactNode; full?: boolean; align?: 'center' | 'left'; className?: string }) {
  // หัวกลุ่มแบบโชว์รูม: แถบแดงสั้น + ข้อความตัวหนา + เส้นบาง
  const line = full ? 'h-px flex-1 bg-bronze-dim' : 'h-px w-14 bg-bronze-dim sm:w-[72px]';
  return (
    <div className={`flex items-center gap-3 font-display text-[13px] font-semibold text-parchment-hi sm:text-[14px] ${orn(children)} ${align === 'center' ? 'justify-center' : ''} ${className}`}>
      {align === 'center' && <span className={line} aria-hidden />}
      <span aria-hidden className="h-3.5 w-[3px] shrink-0 bg-signal" />
      <span className="whitespace-nowrap">{children}</span>
      <span className={line} aria-hidden />
    </div>
  );
}

export function Chip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`clip-oct-sm inline-flex items-center gap-2 bg-panel-2 px-3.5 py-1.5 text-[14px] text-[#e8e8e8] ${className}`}>
      <Diamond size={8} />{children}
    </span>
  );
}

/** กรอบ 2 ชั้น: ชั้นนอกไล่สีเป็นเส้นกรอบ ชั้นในพื้น panel (clip-path ตัด border จึงต้องซ้อน) */
export function FrameCard({ children, className = '', innerClassName = '', frame = 'var(--color-bronze-dim)', ...rest }: { children: ReactNode; className?: string; innerClassName?: string; frame?: string } & HTMLAttributes<HTMLElement>) {
  return (
    <div className={`p-px ${className}`} style={{ background: frame }}>
      <section className={`clip-oct h-full bg-panel p-5 sm:p-6 ${innerClassName}`} {...rest}>{children}</section>
    </div>
  );
}

type Btn = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger'; size?: 'md' | 'sm' };
/** ปุ่มสี่เหลี่ยมขอบคม: primary = พื้นขาวตัวดำ · secondary = กรอบขาว 1px พื้นโปร่ง · danger = กรอบแดง */
export function GemButton({ variant = 'primary', size = 'md', className = '', children, ...rest }: Btn) {
  const h = size === 'sm' ? 'min-h-11 px-5 text-sm' : 'min-h-12 px-8';
  const focus = 'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gem';
  if (variant === 'primary') {
    return <button type="button" className={`inline-flex items-center justify-center bg-gem font-semibold text-black transition hover:bg-[#d6d6d6] disabled:opacity-50 ${h} ${focus} ${className}`} {...rest}>{children}</button>;
  }
  if (variant === 'danger') {
    // ปุ่มล้าง/รีเซ็ต — ขอบแดงเห็นชัด แยกจากปุ่มปกติ
    return (
      <button type="button" className={`inline-flex items-center justify-center border border-danger bg-obsidian font-medium text-danger transition hover:bg-danger-bg disabled:opacity-50 ${h} ${focus} ${className}`} {...rest}>{children}</button>
    );
  }
  return (
    <button type="button" className={`inline-flex items-center justify-center border border-parchment-hi/80 bg-obsidian font-medium text-parchment-hi transition hover:bg-[#1f1f21] disabled:opacity-50 ${h} ${focus} ${className}`} {...rest}>{children}</button>
  );
}

/** ลิงก์หน้าตาเหมือน GemButton secondary */
export function linkSecondaryCls(size: 'md' | 'sm' = 'md') {
  return `inline-flex items-center justify-center border border-parchment-hi/80 bg-obsidian font-medium text-parchment-hi transition hover:bg-[#1f1f21] focus-visible:outline-2 focus-visible:outline-gem ${size === 'sm' ? 'min-h-11 px-5 text-sm' : 'min-h-12 px-8'}`;
}

/** ไอคอนแจ้งเตือน (เพชรแดง) แทนอีโมจิ ⚠ */
export function WarnRow({ children, level = 'error' }: { children: ReactNode; level?: 'error' | 'warn' | 'info' }) {
  const c = level === 'error' ? '#ff8a80' : level === 'warn' ? 'var(--color-ember)' : 'var(--color-faint)';
  return (
    <li className="clip-oct-sm flex items-start gap-2 bg-panel-2 px-3 py-2 text-[14px]" style={{ color: c }}>
      <Diamond size={9} color={c} className="mt-1.5" /><span className="min-w-0">{children}</span>
    </li>
  );
}
