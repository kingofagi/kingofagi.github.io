/** ไอคอนเส้น (stroke) ของเมนู — สีตาม currentColor */
import type { ReactNode } from 'react';

function I({ children, size = 22, className = '' }: { children: ReactNode; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}>
      {children}
    </svg>
  );
}

export type IconName = 'home' | 'build' | 'compare' | 'gear' | 'farm' | 'boss' | 'tools' | 'collapse' | 'expand' | 'share' | 'save' | 'reset' | 'calc' | 'link';

export function Icon({ name, size, className }: { name: IconName; size?: number; className?: string }) {
  switch (name) {
    case 'home': return <I size={size} className={className}><path d="M3 11 12 4l9 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M10 20v-5h4v5" /></I>;
    case 'build': return <I size={size} className={className}><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" /><path d="M12 8v8M8.5 11.5h7" /></I>;
    case 'compare': return <I size={size} className={className}><path d="M12 3v18M7 21h10M4 7h16" /><path d="m6 7-3 6a3 3 0 0 0 6 0zM18 7l-3 6a3 3 0 0 0 6 0z" /></I>;
    case 'gear': return <I size={size} className={className}><path d="m14 3 7 7-3 3-7-7z" /><path d="m12.5 8.5-9 9 3 3 9-9" /><path d="M17 17l3 3" /></I>;
    case 'farm': return <I size={size} className={className}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></I>;
    case 'boss': return <I size={size} className={className}><path d="M6 3h12M6 21h12" /><path d="M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" /></I>;
    case 'tools': return <I size={size} className={className}><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" /></I>;
    case 'collapse': return <I size={size} className={className}><path d="m15 6-6 6 6 6" /></I>;
    case 'expand': return <I size={size} className={className}><path d="m9 6 6 6-6 6" /></I>;
    case 'share': return <I size={size} className={className}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6" /></I>;
    case 'save': return <I size={size} className={className}><path d="M5 3h11l3 3v15H5z" /><path d="M8 3v5h7V3M8 21v-6h8v6" /></I>;
    case 'reset': return <I size={size} className={className}><path d="M3 3v5h5" /><path d="M3.5 13A8.5 8.5 0 1 0 6 6.3L3 8" /></I>;
    case 'calc': return <I size={size} className={className}><rect x="5" y="3" width="14" height="18" /><path d="M8 7h8M8.5 12h1M11.5 12h1M14.5 12h1M8.5 16h1M11.5 16h1M14.5 16h1" /></I>;
    case 'link': return <I size={size} className={className}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></I>;
  }
}
