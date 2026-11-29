'use client';
import type * as PdfJs from 'pdfjs-dist';

/* 📖 pdf.js — PDF kitoblarni sayt ichida (telefonda ham) chizish uchun. Fayllar public/pdfjs/ da
   (scripts/sync-legacy.mjs node_modules dan nusxalaydi) va faqat kitob ochilganda yuklanadi — bosh sahifa og'irlashmaydi. */
export type PdfModule = typeof PdfJs;
export type PdfDocument = PdfJs.PDFDocumentProxy;
let loading: Promise<PdfModule> | null = null;
export function loadPdfJs(): Promise<PdfModule> {
  if (!loading) {
    const url = '/pdfjs/pdf.min.mjs';
    loading = import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)
      .then((m: PdfModule) => {
        m.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
        return m;
      })
      .catch((e) => {
        loading = null;
        throw e;
      });
  }
  return loading;
}

/** Yuklanmagan PDF faylning sahifalar sonini sanash (administrator kitob qo'shayotganda). */
export async function countPages(file: Blob): Promise<number> {
  const pdf = await loadPdfJs();
  const doc = await pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const n = doc.numPages;
  void doc.destroy();
  return n;
}
