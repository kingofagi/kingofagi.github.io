'use client';
/** หน้าเก่าที่ถูกรวมเข้าหน้าอื่น — พาไปหน้าใหม่ (ลิงก์/บุ๊กมาร์กเดิมยังใช้ได้) */
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export function Redirect({ to, label }: { to: string; label: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(to); }, [router, to]);
  return <p className="py-10 text-center text-sm text-muted">ย้ายไปอยู่ใน <Link href={to} className="text-gem underline">{label}</Link> แล้ว — กำลังพาไป…</p>;
}
