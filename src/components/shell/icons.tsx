/** ไอคอนเส้น (stroke) ของเมนู — สีตาม currentColor */
import type { ReactNode } from 'react';

function I({ children, size = 22, className = '' }: { children: ReactNode; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}>
      {children}
    </svg>
  );
}

export type IconName = 'home' | 'build' | 'compare' | 'gear' | 'farm' | 'boss' | 'tools' | 'collapse' | 'expand' | 'share' | 'save' | 'reset' | 'calc' | 'link'
  | 'book' | 'scroll' | 'portrait' | 'download' | 'copy' | 'trash' | 'import' | 'dice' | 'boot' | 'leaf' | 'ingot' | 'bolt' | 'pick' | 'guild';

export function Icon({ name, size, className }: { name: IconName; size?: number; className?: string }) {
  switch (name) {
    case 'home': return <I size={size} className={className}><path d="M3 11 12 4l9 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M10 20v-5h4v5" /></I>;
    case 'build': return <I size={size} className={className}><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" /><path d="M12 8v8M8.5 11.5h7" /></I>;
    case 'compare': return <I size={size} className={className}><path d="M12 3v18M7 21h10M4 7h16" /><path d="m6 7-3 6a3 3 0 0 0 6 0zM18 7l-3 6a3 3 0 0 0 6 0z" /></I>;
    case 'gear': return <I size={size} className={className}><path d="m14 3 7 7-3 3-7-7z" /><path d="m12.5 8.5-9 9 3 3 9-9" /><path d="M17 17l3 3" /></I>;
    case 'farm': return <I size={size} className={className}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></I>;
    case 'boss': return <I size={size} className={className}><path d="M6 3h12M6 21h12" /><path d="M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" /></I>;
    case 'guild': return <I size={size} className={className}><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></I>;
    case 'tools': return <I size={size} className={className}><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" /></I>;
    case 'collapse': return <I size={size} className={className}><path d="m15 6-6 6 6 6" /></I>;
    case 'expand': return <I size={size} className={className}><path d="m9 6 6 6-6 6" /></I>;
    case 'share': return <I size={size} className={className}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6" /></I>;
    case 'save': return <I size={size} className={className}><path d="M5 3h11l3 3v15H5z" /><path d="M8 3v5h7V3M8 21v-6h8v6" /></I>;
    case 'reset': return <I size={size} className={className}><path d="M3 3v5h5" /><path d="M3.5 13A8.5 8.5 0 1 0 6 6.3L3 8" /></I>;
    case 'calc': return <I size={size} className={className}><rect x="5" y="3" width="14" height="18" /><path d="M8 7h8M8.5 12h1M11.5 12h1M14.5 12h1M8.5 16h1M11.5 16h1M14.5 16h1" /></I>;
    case 'link': return <I size={size} className={className}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></I>;
    case 'book': return <I size={size} className={className}><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5" /><path d="M9 7h7" /></I>;
    case 'scroll': return <I size={size} className={className}><path d="M7 3h11a2 2 0 0 1 0 4h-1v12a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h1z" /><path d="M7 17V7M10 9h4M10 12h4" /></I>;
    case 'portrait': return <I size={size} className={className}><rect x="4" y="3" width="16" height="18" rx="1" /><circle cx="12" cy="10" r="3" /><path d="M7 19c.8-2.6 2.7-4 5-4s4.2 1.4 5 4" /></I>;
    case 'download': return <I size={size} className={className}><path d="M12 3v12M7 10l5 5 5-5" /><path d="M4 19h16" /></I>;
    case 'copy': return <I size={size} className={className}><rect x="8" y="8" width="12" height="13" rx="1" /><path d="M16 8V4H4v13h4" /></I>;
    case 'trash': return <I size={size} className={className}><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" /><path d="M10 11v6M14 11v6" /></I>;
    case 'import': return <I size={size} className={className}><path d="M12 15V3M7 8l5-5 5 5" /><path d="M4 13v8h16v-8" /></I>;
    case 'dice': return <I size={size} className={className}><rect x="4" y="4" width="16" height="16" rx="2" /><circle cx="9" cy="9" r="1" /><circle cx="15" cy="15" r="1" /><circle cx="15" cy="9" r="1" /><circle cx="9" cy="15" r="1" /></I>;
    case 'boot': return <I size={size} className={className}><path d="M7 3h6v9l6 3v4H5V12z" /><path d="M5 19v2h14v-2" /></I>;
    case 'leaf': return <I size={size} className={className}><path d="M5 19C5 10 11 4 20 4c0 9-6 15-15 15z" /><path d="M5 19 14 10" /></I>;
    case 'ingot': return <I size={size} className={className}><path d="M7 9h10l3 9H4z" /><path d="M9 9l1-4h4l1 4" /></I>;
    case 'bolt': return <I size={size} className={className}><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></I>;
    case 'pick': return <I size={size} className={className}><path d="M4 8c4-4 12-4 16 0" /><path d="M12 6v15" /></I>;
  }
}
