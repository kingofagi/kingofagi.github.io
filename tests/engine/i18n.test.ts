import { describe, it, expect } from 'vitest';
import { translate, SEG } from '../../src/i18n/translate.ts';
import { EN } from '../../src/i18n/en.ts';

describe('translate TH→EN', () => {
  it('แปลท่อนที่ตรงพจนานุกรม และคงตัวเลข/ชื่อเกม', () => {
    expect(translate('จัดชุดตัวละคร')).toBe('Build planner');
    expect(translate('แต้มสกิล 3/10')).toBe('Skill points 3/10');
    expect(translate('Blade Circuit · เลเวล 5')).toBe('Blade Circuit · Level 5');
  });
  it('ไม่มีอักษรไทย = คืนเดิม', () => {
    expect(translate('PORTAL TOOLKIT')).toBe('PORTAL TOOLKIT');
    expect(translate('')).toBe('');
  });
  it('เว้นวรรคระหว่างตัวเลขกับคำแปล แต่ไม่แตะ 2H/MP', () => {
    expect(translate('5แต้ม')).toBe('5 pts');
    expect(translate('อาวุธ 2H 30MP')).toBe('Weapon 2H 30MP');
  });
  it('วันที่แบบไทย → อังกฤษ ค.ศ.', () => {
    expect(translate('ดึงข้อมูลล่าสุด 8 ธ.ค. 2569')).toBe('Last fetched Dec 8, 2026');
  });
  it('ท่อนต่อกันที่ไม่มีในพจนานุกรม ใช้คำยาวสุด', () => {
    expect(translate('ออกกลางวัน')).toBe('Appears day');
  });
  it('ทุกคีย์เป็นท่อนเดียวตาม SEG และไม่มีคำแปลที่ยังเป็นภาษาไทย', () => {
    for (const [k, v] of Object.entries(EN)) {
      expect(k.match(SEG)).toEqual([k]);
      expect(/[฀-๿]/.test(v)).toBe(false);
    }
  });
});
