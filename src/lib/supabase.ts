'use client';
/**
 * Supabase client ของระบบกิลด์ (ล็อกอินด้วย Discord)
 * ค่าตั้งมาจากตอน build: NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY (GitHub → Settings → Variables)
 * anon key เป็นค่าสาธารณะ (ความปลอดภัยอยู่ที่ RLS ใน supabase/guild.sql)
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const supabaseReady = () => /^https:\/\//.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20;

let client: SupabaseClient | null = null;
export function sb(): SupabaseClient | null {
  if (!supabaseReady() || typeof window === 'undefined') return null;
  client ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'portal-guild-auth' },
  });
  return client;
}

/** ข้อความผิดพลาดจาก Supabase → ภาษาคน */
export function errText(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (/Failed to fetch|NetworkError/i.test(m)) return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง';
  if (/JWT|session/i.test(m)) return 'เซสชันหมดอายุ — เข้าสู่ระบบใหม่';
  if (/row-level security|permission denied/i.test(m)) return 'ไม่มีสิทธิ์ทำรายการนี้';
  if (/duplicate key/i.test(m)) return 'มีรายการนี้อยู่แล้ว';
  if (/violates check constraint/i.test(m)) return 'ข้อมูลไม่ถูกต้อง (ยาวเกินหรือค่านอกช่วง)';
  return m.replace(/^.*?ERROR:\s*/, '').slice(0, 200);
}
