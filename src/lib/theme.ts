/** ธีมเว็บไซต์ — ค่าสีอยู่ใน globals.css (html[data-theme=…]) · ที่นี่เก็บรายชื่อ/สีตัวอย่าง และสลับธีม */
export const THEMES = [
  { id: 'portal', name: 'Portal', th: 'พอร์ทัล (ค่าเริ่มต้น)', sw: ['#0b0e13', '#1b232c', '#c08a52', '#3fd0bd'] },
  { id: 'gothic', name: 'Dark Fantasy', th: 'แฟนตาซีมืด / โกธิก', sw: ['#100d15', '#24171e', '#c5a16c', '#a62f49'] },
  { id: 'mythic', name: 'High Fantasy', th: 'ตำนานเทพ', sw: ['#101d38', '#1c2d4b', '#e7c878', '#75baf5'] },
  { id: 'isekai', name: 'Isekai', th: 'ต่างโลก (อิเซไก)', sw: ['#111c38', '#1a3155', '#e3c47e', '#68d6ff'] },
  { id: 'cozy', name: 'Cozy Fantasy', th: 'หมู่บ้านอบอุ่น', sw: ['#29232f', '#41313b', '#f0be76', '#477b61'] },
  { id: 'cyber', name: 'Cyberpunk', th: 'ไซเบอร์พังก์', sw: ['#0b1020', '#17182d', '#e65ccb', '#22d9e8'] },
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
