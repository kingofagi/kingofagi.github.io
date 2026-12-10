/** ไอคอนเส้นของช่องอุปกรณ์ (ดีไซน์มินิมอล: เส้นบาง ไม่มีสี) — แทนภาพสเก็ตช์สีเทาเดิม */
const P: Record<string, React.ReactNode> = {
  Head: <><path d="M5 15a7 7 0 0 1 14 0v2H5z" /><path d="M12 8V5M9 17v2h6v-2" /></>,
  Hands: <><path d="M8 20v-6l-2-3V6a1.5 1.5 0 0 1 3 0v4M9 10V4.5a1.5 1.5 0 0 1 3 0V10M12 10V5a1.5 1.5 0 0 1 3 0v5M15 10V7a1.5 1.5 0 0 1 3 0v6l-2 4v3" /><path d="M8 17h8" /></>,
  Chest: <><path d="M8 3 5 5 3 10l3 1v10h12V11l3-1-2-5-3-2" /><path d="M8 3c1 2 2.5 3 4 3s3-1 4-3M12 6v15" /></>,
  Legs: <><path d="M6 3h12l1 18h-5l-2-11-2 11H5z" /><path d="M6 7h12" /></>,
  Feet: <><path d="M7 3h5v10l6 3a2 2 0 0 1 2 2v2H5v-4l2-3z" /><path d="M7 8h5M5 20h15" /></>,
  Necklace: <><path d="M5 4c0 6 3 9 7 10 4-1 7-4 7-10" /><path d="M12 14l-2.5 3L12 21l2.5-4z" /></>,
  Bracelet: <><ellipse cx="12" cy="13" rx="8" ry="5" /><path d="M4 13v-2c0-2.8 3.6-5 8-5s8 2.2 8 5v2" /><path d="M11 6h2v2h-2z" /></>,
  'Main Hand': <><path d="M14.5 3H21v6.5L10 20.5 3.5 14z" /><path d="M7 11l6 6M4 20l3-3" /></>,
  'Off Hand': <><path d="M12 3 20 6v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M12 3v18M4.5 11h15" /></>,
  Bag: <><path d="M5 8h14l-1 13H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2M9 13h6" /></>,
  Mount: <><path d="M5 20v-7l3-6 3 1 2-4 1 4c3 1 5 3 5 6l-2 2-3-2v6" /><path d="M8 7 6 5M11 14h-3" /></>,
  Pet: <><circle cx="6.5" cy="10" r="1.8" /><circle cx="10" cy="6" r="1.8" /><circle cx="14" cy="6" r="1.8" /><circle cx="17.5" cy="10" r="1.8" /><path d="M12 11c-3 0-5 3.5-5 6 0 1.5 1.2 2.5 2.8 2.2L12 19l2.2.2c1.6.3 2.8-.7 2.8-2.2 0-2.5-2-6-5-6z" /></>,
  Wing: <><path d="M12 8C9 4 4 3 2 4c1 3 1 7 4 9-1 2 0 4 2 5 2-1 4-3 4-6" /><path d="M12 8c3-4 8-5 10-4-1 3-1 7-4 9 1 2 0 4-2 5-2-1-4-3-4-6" /></>,
  'Upper Headgear': <><path d="M4 16h16M6 16l1.5-8L12 12l4.5-4L18 16" /><circle cx="12" cy="5" r="1.2" /></>,
  'Middle Headgear': <><path d="M3 10h18v2a4 4 0 0 1-4 4h-1.5L12 13l-3.5 3H7a4 4 0 0 1-4-4z" /><circle cx="8" cy="12" r="1" /><circle cx="16" cy="12" r="1" /></>,
  'Lower Headgear': <><path d="M4 10c2 0 4-1 8-1s6 1 8 1c0 5-3.5 8-8 8s-8-3-8-8z" /><path d="M8 13h8M9 15.5h6" /></>,
};

export function SlotGlyph({ slot, size = 40, className = '' }: { slot: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {P[slot] ?? <path d="M12 3 21 12 12 21 3 12Z" />}
    </svg>
  );
}
