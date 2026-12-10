/** เครดิต CC BY-SA + ลิงก์กลับหน้าต้นทาง + วันที่ดึง (สเปก 0.4, 14) — ใช้ได้ทั้ง server/client */
import { t } from '@/i18n/th.ts';
import { ItemIcon } from './ItemIcon.tsx';

export interface Src { title: string; url: string; fetchedAt: string }

export function WikiCredit({ sources }: { sources: Src[] }) {
  const uniq = [...new Map(sources.filter(Boolean).map((s) => [s.url, s])).values()];
  const latest = uniq.map((s) => s.fetchedAt).filter(Boolean).sort().at(-1);
  return (
    <aside className="clip-oct-sm bg-panel-2 p-4 text-xs text-muted">
      <p>
        {t.credit.sources}: ข้อมูลจาก{' '}
        <a className="text-[#e8e8e8] underline hover:text-gem" href="https://roblox-the-portal.fandom.com" target="_blank" rel="noopener noreferrer">The Portal Wiki</a>{' '}
        (<a className="text-[#e8e8e8] underline hover:text-gem" href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer license">{t.credit.license}</a>)
        {latest && <> · {t.credit.fetched} {new Date(latest).toLocaleDateString('th-TH', { dateStyle: 'medium' })}</>}
      </p>
      {uniq.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
          {uniq.map((s) => (
            <li key={s.url} className="min-w-0 break-words">
              <a className="inline-flex items-center gap-1 underline decoration-dotted" href={s.url} target="_blank" rel="noopener noreferrer"><ItemIcon name={s.title} size={16} />{s.title}</a>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
