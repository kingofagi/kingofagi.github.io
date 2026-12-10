/** โหลดและ validate ไฟล์ /data สำหรับ test */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { z } from 'zod';
import * as S from '../../src/data/schemas.ts';

const LIST = {
  monsters: S.Monster, skills: S.Skill, equipment: S.Equipment, 'spirit-stones': S.SpiritStone, pets: S.Pet,
  jobs: S.Job, mounts: S.Mount, races: S.Race, titles: S.Title, 'buff-foods': S.BuffFood, recipes: S.Recipe, crops: S.Crop, 'skill-books': S.SkillBook, electricals: S.Electrical, ammo: S.Ammo,
} as const;
type ListName = keyof typeof LIST;

export function loadList<N extends ListName>(name: N): z.infer<(typeof LIST)[N]>[] {
  const raw = JSON.parse(readFileSync(join(process.cwd(), 'data', `${name}.json`), 'utf8'));
  return S.Envelope(LIST[name]).parse(raw).items as z.infer<(typeof LIST)[N]>[];
}
