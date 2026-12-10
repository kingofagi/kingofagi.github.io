/** ชิ้นส่วนธีมแฟนตาซี (ตามต้นแบบ design/build-page.reference.html) — ใช้ได้ทั้ง server/client */
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';

export function Diamond({ size = 8, color = 'var(--color-gem)', className = '' }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" aria-hidden className={`shrink-0 ${className}`}>
      <path d="M4 0 8 4 4 8 0 4Z" fill={color} />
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
  const line = full ? 'h-px flex-1 bg-bronze-dim' : 'h-px w-14 bg-bronze sm:w-[72px]';
  return (
    <div className={`flex items-center gap-3 font-display text-[13px] text-bronze sm:text-[14px] ${orn(children)} ${align === 'center' ? 'justify-center' : ''} ${className}`}>
      {(align === 'center' || !full) && <span className={line} aria-hidden />}
      <span className="whitespace-nowrap">{children}</span>
      <span className={line} aria-hidden />
    </div>
  );
}

export function Chip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`clip-oct-sm inline-flex items-center gap-2 bg-panel-2 px-3.5 py-1.5 text-[14px] text-[#e9d6b4] ${className}`}>
      <Diamond size={8} />{children}
    </span>
  );
}

/** กรอบ 2 ชั้น: ชั้นนอกไล่สีเป็นเส้นกรอบ ชั้นในพื้น panel (clip-path ตัด border จึงต้องซ้อน) */
export function FrameCard({ children, className = '', innerClassName = '', frame = 'linear-gradient(160deg, var(--color-bronze), var(--color-leather) 45%, var(--color-gem-deep))', ...rest }: { children: ReactNode; className?: string; innerClassName?: string; frame?: string } & HTMLAttributes<HTMLElement>) {
  return (
    <div className={`clip-oct p-[2px] ${className}`} style={{ background: frame }}>
      <section className={`clip-oct h-full bg-panel p-5 sm:p-6 ${innerClassName}`} {...rest}>{children}</section>
    </div>
  );
}

type Btn = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger'; size?: 'md' | 'sm' };
/** ปุ่มทรงหกเหลี่ยม: primary = พื้นเพชร · secondary = กรอบ bronze 1px */
export function GemButton({ variant = 'primary', size = 'md', className = '', children, ...rest }: Btn) {
  const h = size === 'sm' ? 'min-h-11 px-6 text-sm' : 'min-h-12 px-9';
  const focus = 'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gem';
  if (variant === 'primary') {
    return <button type="button" className={`clip-hex inline-flex items-center justify-center bg-gem font-medium text-[#071311] transition hover:brightness-115 disabled:opacity-50 ${h} ${focus} ${className}`} {...rest}>{children}</button>;
  }
  if (variant === 'danger') {
    // ปุ่มล้าง/รีเซ็ต — ขอบแดงเห็นชัด แยกจากปุ่มปกติ
    return (
      <span className={`clip-hex inline-flex bg-danger p-px ${className}`}>
        <button type="button" className={`clip-hex inline-flex w-full items-center justify-center bg-panel font-medium text-danger transition hover:bg-danger-bg disabled:opacity-50 ${h} ${focus}`} {...rest}>{children}</button>
      </span>
    );
  }
  return (
    <span className={`clip-hex inline-flex bg-bronze p-px ${className}`}>
      <button type="button" className={`clip-hex inline-flex w-full items-center justify-center bg-panel text-[#e9d6b4] transition hover:brightness-115 disabled:opacity-50 ${h} ${focus}`} {...rest}>{children}</button>
    </span>
  );
}

/** ลิงก์หน้าตาเหมือน GemButton secondary */
export function linkSecondaryCls(size: 'md' | 'sm' = 'md') {
  return `clip-hex inline-flex items-center justify-center bg-panel text-[#e9d6b4] transition hover:brightness-115 focus-visible:outline-2 focus-visible:outline-gem ${size === 'sm' ? 'min-h-11 px-6 text-sm' : 'min-h-12 px-9'}`;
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
