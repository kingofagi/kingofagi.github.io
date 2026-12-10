/** ธีมเว็บไซต์ — ค่าสีอยู่ใน globals.css (html[data-theme=…]) · ที่นี่เก็บรายชื่อ/สีตัวอย่าง และสลับธีม */
export const THEMES = [
  { id: 'portal', name: 'Portal', th: 'พอร์ทัล (ค่าเริ่มต้น)', sw: ['#0b0e13', '#1b232c', '#c08a52', '#3fd0bd'] },
  { id: 'gothic', name: 'Dark Fantasy', th: 'แฟนตาซีมืด / โกธิก', sw: ['#101016', '#24131d', '#b89662', '#e46f86'] },
  { id: 'mythic', name: 'High Fantasy', th: 'ตำนานเทพ', sw: ['#101b36', '#264675', '#d6b15e', '#73c9f2'] },
  { id: 'isekai', name: 'Isekai', th: 'ต่างโลก (อิเซไก)', sw: ['#0b1831', '#193c65', '#8761dc', '#46ccf5'] },
  { id: 'cozy', name: 'Cozy Fantasy', th: 'หมู่บ้านอบอุ่น', sw: ['#3e3428', '#73583e', '#d9b27c', '#a9cb8e'] },
  { id: 'cyber', name: 'Cyberpunk', th: 'ไซเบอร์พังก์', sw: ['#090d1c', '#18213b', '#f043d6', '#00e5ff'] },
] as const;
export type ThemeId = (typeof THEMES)[number]['id'];
export const THEME_KEY = 'portal-theme-v1';
export const isTheme = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);

export function getTheme(): ThemeId {
  if (typeof document !== 'undefined') { const d = document.documentElement.dataset.theme; if (isTheme(d)) return d; }
  return 'portal';
}
export function setTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id;
  try { localStorage.setItem(THEME_KEY, id); } catch { /* ไม่มี storage */ }
  window.dispatchEvent(new CustomEvent('portal-theme', { detail: id }));
}
/** สคริปต์ใส่ใน <head> — ตั้ง data-theme ก่อนวาดหน้า (ไม่กระพริบ) */
export const THEME_BOOT = `try{var t=localStorage.getItem('${THEME_KEY}');if(t&&/^(portal|gothic|mythic|isekai|cozy|cyber)$/.test(t))document.documentElement.dataset.theme=t}catch(e){}`;
