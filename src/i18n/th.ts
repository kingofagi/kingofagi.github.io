/**
 * ข้อความ UI ภาษาไทย — โครงพร้อม i18n: เพิ่มภาษาอื่นได้โดยสร้างไฟล์ที่มี key เดียวกัน
 * ชื่อไอเท็ม/สกิล/มอน ใช้ภาษาอังกฤษตามเกม (ไม่แปล)
 */
export const th = {
  site: { title: 'THE PORTAL TOOLKIT BY KINGOFAGI', tagline: 'เครื่องมือแฟนเกม The Portal (Roblox)', home: 'หน้าแรก', damage: 'คำนวณดาเมจ', farm: 'หามอนฟาร์ม' },
  credit: {
    general: 'ข้อมูลเกมจาก The Portal Wiki — สัญญาอนุญาต CC BY-SA 3.0 · เว็บนี้เป็นเครื่องมือแฟน ไม่เกี่ยวข้องกับผู้พัฒนาเกมหรือ Roblox',
    sources: 'แหล่งข้อมูลในหน้านี้', fetched: 'ดึงเมื่อ', license: 'CC BY-SA 3.0',
  },
  unconfirmed: { badge: 'ยังไม่ยืนยัน', title: 'ตัวเลือกที่ยังไม่ยืนยัน', hint: 'กลไกที่วิกิยังไม่ยืนยัน — เปิด/ปิดเพื่อดูผลแต่ละแบบ' },
  attacker: {
    title: 'ผู้โจมตี', job: 'สายอาชีพ', pAtk: 'P.ATK', mAtk: 'M.ATK', maxHp: 'Max HP', maxMp: 'Max MP', critRate: 'Crit Rate (%)', critDmg: 'Crit Dmg (%)',
    dmgUp: 'Dmg Up (%) รวมบัฟ', buff: 'Dmg Up (%)', ignDef: 'Ign DEF (%)', atkSpd: 'Atk Spd', mpRegen: 'MP/s', pveDmg: 'PvE Dmg (%)', pvpDmg: 'PvP Dmg (%)',
    codex: 'Codex (%)', foodSize: 'Size DMG จากอาหาร (%)', weapon: 'อาวุธ', offHand: 'มือรอง', dualWield: 'ถือ 2 มือ (dual wield)', weaponElement: 'ธาตุโจมตีปกติ',
    ranged: 'โจมตีระยะไกล', stones: 'Spirit Stone', none: '— ไม่มี —', hint: 'กรอกค่าตามหน้า Profile ในเกม',
  },
  action: { title: 'การโจมตี', basic: 'โจมตีปกติ (basic attack)', skill: 'สกิล', level: 'เลเวลสกิล', charge: 'เวลาชาร์จ (วินาที)', hitRatio: 'โดนกี่ % ของลูกทั้งหมด' },
  target: {
    title: 'เป้าหมาย', monster: 'มอน/บอส', custom: 'กรอกเอง', player: 'ผู้เล่น', pick: 'เลือกมอน', def: 'DEF', mdef: 'MDEF', hp: 'HP', element: 'ธาตุป้องกัน',
    race: 'เผ่า', size: 'ขนาด', pvpResist: 'PvP Resist (%)', physTaken: 'Physical Dmg Taken (%)', magicTaken: 'Magic Dmg Taken (%)', reduction: 'ลดดาเมจจากบัฟ (%)',
    defNote: 'DEF/MDEF ของมอนคำนวณจาก VIT×2 / WIS×1 (สูตรเดียวกับผู้เล่น)',
  },
  result: {
    title: 'ผลลัพธ์', perHit: 'ดาเมจต่อครั้ง', min: 'ต่ำสุด (0.9)', avg: 'เฉลี่ย', max: 'สูงสุด (1.1)', crit: 'ตอนคริ', expected: 'เฉลี่ยรวมคริ',
    perCast: 'รวมต่อการร่าย', hits: 'ลูก/ครั้ง', cycle: 'รอบละ', dps: 'DPS', ttk: 'เวลาฆ่า (TTK)', mp: 'MP', mpUse: 'ใช้', mpRegen: 'ฟื้นระหว่างสู้',
    sustain: 'ร่ายต่อเนื่องได้', noSustain: 'MP ไม่พอร่ายต่อเนื่อง', breakdown: 'แจกแจง 14 ขั้น', best: 'สกิลไหนดีสุดกับเป้านี้', ofBest: 'ของอันดับ 1',
    unsupported: 'คำนวณไม่ได้', sec: 'วิ', notes: 'หมายเหตุ', heal: 'ธาตุนี้ฮีลเป้า',
  },
  farm: {
    title: 'ตารางมอนฟาร์ม', intro: 'เรียงตาม EXP ต่อ HP ที่ต้องตีจริง (หลังธาตุ ขนาด ป้องกัน และหิน) — ยิ่งมากยิ่งคุ้ม · เป็นคะแนนความคุ้ม ไม่ใช่ EXP ต่อชั่วโมง (ไม่รวมเวลาเดิน/รอเกิด)',
    profile: 'โปรไฟล์การโจมตี', useCalc: 'ใช้ค่าจากหน้าคำนวณดาเมจ', damageType: 'ประเภทดาเมจ', physical: 'กายภาพ', magic: 'เวท',
    levelMin: 'เลเวลต่ำสุด', levelMax: 'เลเวลสูงสุด', zone: 'โซน', allZones: 'ทุกโซน', time: 'ช่วงเวลา', all: 'ทั้งหมด', day: 'กลางวัน', night: 'กลางคืน', always: 'ตลอด',
    category: 'ประเภท', cols: { name: 'มอน', lv: 'Lv', zone: 'โซน', time: 'ช่วง', hp: 'HP', exp: 'EXP', factor: 'ดาเมจเข้า', effHp: 'HP ที่ต้องตีจริง', value: 'EXP / 1k HP จริง' },
    immune: 'ตีไม่เข้า', empty: 'ไม่มีมอนตรงเงื่อนไข', count: 'รายการ',
  },
  categories: { Normal: 'ปกติ', Elite: 'อีลีท', MiniBoss: 'มินิบอส', Boss: 'บอส' } as Record<string, string>,
  home: { intro: 'เครื่องมือคำนวณสำหรับผู้เล่น The Portal — ข้อมูลเกมจาก The Portal Wiki (ตรวจหาข้อมูลใหม่ทุกวัน)', soon: 'เร็ว ๆ นี้', soonList: 'จับเวลาบอส · วางแผนสเตตัส/สกิล · วางแผนของ · จัดชุดตัวละคร' },
  common: { reset: 'รีเซ็ต', loading: 'กำลังโหลด…', yes: 'ใช่', no: 'ไม่' },
} as const;
export type Dict = typeof th;
export const t = th; // ภาษาเดียวตอนนี้ — เปลี่ยนเป็นตัวเลือกตาม locale ได้ภายหลัง
