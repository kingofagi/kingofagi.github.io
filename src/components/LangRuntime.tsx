'use client';
/**
 * แปลหน้าเว็บเป็นอังกฤษตอนรัน (โหมด EN) — ซอร์สเขียนภาษาไทย ไม่ต้องแก้ทุก component
 * - เดิน text node + attribute (placeholder/title/aria-label/alt) แล้วแปลด้วย translate()
 * - เก็บข้อความไทยเดิมไว้ใน WeakMap → สลับกลับไทยได้ทันที / React เปลี่ยนข้อความใหม่ก็แปลตาม (MutationObserver)
 * - confirm/alert ถูกห่อให้แปลด้วย · document.title · <html lang>
 * ประสิทธิภาพ: รวมงานจาก MutationObserver ไว้ทำทีเดียวต่อเฟรม (requestAnimationFrame), ข้าม node ที่ไม่มีอักษรไทย, cache ผลแปล
 */
import { useEffect } from 'react';
import { useLang } from '@/i18n/lang.ts';
import { translate, hasThai } from '@/i18n/translate.ts';

const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'] as const;
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);

type AttrStore = Map<string, { th: string; en: string }>;
const textOrig = new WeakMap<Text, { th: string; en: string }>();
const attrOrig = new WeakMap<Element, AttrStore>();
let titleOrig: { th: string; en: string } | null = null;

function skip(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName) || (e as HTMLElement).dataset?.noTranslate != null || (e as HTMLElement).isContentEditable) return true;
  }
  return false;
}

function doText(n: Text) {
  const cur = n.nodeValue ?? '';
  const rec = textOrig.get(n);
  if (rec && cur === rec.en) return; // แปลแล้ว
  if (!hasThai(cur)) { if (rec) textOrig.delete(n); return; }
  if (skip(n.parentElement)) return;
  let en = translate(cur);
  // React แยก "{n}แต้ม" เป็น text node ติดกัน → เติมช่องว่างให้คำอังกฤษไม่ติดตัวเลข
  const prev = n.previousSibling?.nodeType === Node.TEXT_NODE ? n.previousSibling.nodeValue ?? '' : '';
  const next = n.nextSibling?.nodeType === Node.TEXT_NODE ? n.nextSibling.nodeValue ?? '' : '';
  if (/[0-9A-Za-z%)]$/.test(prev) && /^[A-Za-z]/.test(en)) en = ' ' + en;
  if (/^[0-9A-Za-z(]/.test(next) && /[A-Za-z]$/.test(en)) en += ' ';
  textOrig.set(n, { th: cur, en });
  if (en !== cur) n.nodeValue = en;
}

function doAttrs(el: Element) {
  let store = attrOrig.get(el);
  for (const a of ATTRS) {
    const cur = el.getAttribute(a);
    if (cur == null) continue;
    const rec = store?.get(a);
    if (rec && cur === rec.en) continue;
    if (!hasThai(cur)) { store?.delete(a); continue; }
    const en = translate(cur);
    if (!store) { store = new Map(); attrOrig.set(el, store); }
    store.set(a, { th: cur, en });
    if (en !== cur) el.setAttribute(a, en);
  }
  // ปุ่ม/ตัวเลือก value ของ <input type=button|submit>
  if (el instanceof HTMLInputElement && (el.type === 'button' || el.type === 'submit') && hasThai(el.value)) el.value = translate(el.value);
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { doText(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (skip(el)) return;
  doAttrs(el);
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === Node.ELEMENT_NODE && (SKIP_TAGS.has((n as Element).tagName) || (n as Element).hasAttribute('data-no-translate')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) doText(n as Text); else doAttrs(n as Element);
  }
}

function restore(root: Element) {
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n: Node | null = root; n; n = tw.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n as Text, rec = textOrig.get(t);
      if (rec) { if (t.nodeValue === rec.en) t.nodeValue = rec.th; textOrig.delete(t); }
    } else {
      const el = n as Element, store = attrOrig.get(el);
      if (store) { for (const [a, rec] of store) if (el.getAttribute(a) === rec.en) el.setAttribute(a, rec.th); attrOrig.delete(el); }
    }
  }
}

function doTitle(en: boolean) {
  const cur = document.title;
  if (en) {
    if (titleOrig && cur === titleOrig.en) return;
    if (!hasThai(cur)) return;
    titleOrig = { th: cur, en: translate(cur) };
    document.title = titleOrig.en;
  } else if (titleOrig) {
    if (cur === titleOrig.en) document.title = titleOrig.th;
    titleOrig = null;
  }
}

// ห่อ confirm/alert ครั้งเดียว — แปลเฉพาะตอนโหมด EN
let patched = false;
function patchDialogs() {
  if (patched || typeof window === 'undefined') return;
  patched = true;
  const c = window.confirm.bind(window), a = window.alert.bind(window);
  const tr = (m?: unknown) => (useLang.getState().lang === 'en' && typeof m === 'string' ? translate(m) : m);
  window.confirm = (m?: string) => c(tr(m) as string);
  window.alert = (m?: unknown) => a(tr(m));
}

export function LangRuntime() {
  const lang = useLang((s) => s.lang);

  useEffect(() => { patchDialogs(); void useLang.persist.rehydrate(); }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    const body = document.body;
    if (lang !== 'en') { restore(body); doTitle(false); return; }

    walk(body); doTitle(true);
    const pending = new Set<Node>();
    let raf = 0;
    const flush = () => {
      raf = 0;
      for (const n of pending) if (n.isConnected) walk(n);
      pending.clear();
      doTitle(true);
    };
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData') pending.add(m.target);
        else if (m.type === 'attributes') pending.add(m.target);
        else m.addedNodes.forEach((n) => pending.add(n));
      }
      if (!raf && pending.size) raf = requestAnimationFrame(flush);
    });
    mo.observe(body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
    const tmo = new MutationObserver(() => doTitle(true));
    const head = document.querySelector('title');
    if (head) tmo.observe(head, { childList: true, characterData: true, subtree: true });
    return () => { mo.disconnect(); tmo.disconnect(); if (raf) cancelAnimationFrame(raf); pending.clear(); };
  }, [lang]);

  return null;
}

/** ปุ่มสลับภาษา TH / EN บนเมนู */
export function LangToggle() {
  const lang = useLang((s) => s.lang), setLang = useLang((s) => s.setLang);
  return (
    <div role="group" aria-label="ภาษา / Language" data-no-translate="" className="ml-auto flex shrink-0 md:order-last overflow-hidden border border-rune text-[13px] font-semibold">
      {(['th', 'en'] as const).map((l) => (
        <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} lang={l}
          className={`min-h-9 min-w-10 px-2 transition-colors focus-visible:outline-2 focus-visible:outline-gem ${lang === l ? 'bg-parchment-hi text-black' : 'text-muted hover:text-parchment-hi'}`}>
          {l === 'th' ? 'ไทย' : 'EN'}
        </button>
      ))}
    </div>
  );
}
