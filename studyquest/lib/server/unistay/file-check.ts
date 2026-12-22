import 'server-only';
import net from 'node:net';
import { inflateRawSync, inflateSync } from 'node:zlib';

/* 🧪 Yuklanadigan faylni tekshirish. Tur fayl kengaytmasi yoki brauzer aytgan turdan emas, faylning o'z
   baytlaridan aniqlanadi (sniffing). Ruxsat: PDF, PNG, JPEG, WebP, Word/Excel/PowerPoint (.docx/.xlsx/.pptx).
   Rad etiladi: dastur fayllari, skript, HTML/SVG, arxiv, makrosli hujjat, JavaScript yoki avtomatik amalli PDF.
   Qo'shimcha: UNISTAY_CLAMAV=host:port berilsa, fayl ClamAV (clamd) antivirusida ham tekshiriladi. */

export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

export type Sniffed = { type: string; ext: string };
export class FileRejected extends Error {}

const starts = (b: Buffer, sig: number[], at = 0) => sig.every((x, i) => b[at + i] === x);
const ascii = (b: Buffer, start: number, end: number) => b.subarray(start, end).toString('latin1');

/** ZIP markaziy katalogidagi fayl nomlari (Office hujjatlarini tekshirish uchun). */
function zipEntries(b: Buffer): string[] {
  const eocd = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0 || eocd + 22 > b.length) throw new FileRejected('Fayl buzilgan.');
  const count = b.readUInt16LE(eocd + 10);
  let p = b.readUInt32LE(eocd + 16);
  const names: string[] = [];
  for (let i = 0; i < count && i < 5_000; i++) {
    if (p + 46 > b.length || b.readUInt32LE(p) !== 0x02014b50)
      throw new FileRejected('Fayl buzilgan.');
    const nameLen = b.readUInt16LE(p + 28),
      extraLen = b.readUInt16LE(p + 30),
      commentLen = b.readUInt16LE(p + 32);
    names.push(b.subarray(p + 46, p + 46 + nameLen).toString('utf8'));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return names;
}

/** ZIP ichidagi bitta faylning matni (kichik XML uchun). */
function zipText(b: Buffer, wanted: string): string {
  let p = 0;
  while (p + 30 <= b.length && b.readUInt32LE(p) === 0x04034b50) {
    const method = b.readUInt16LE(p + 8),
      size = b.readUInt32LE(p + 18),
      nameLen = b.readUInt16LE(p + 26),
      extraLen = b.readUInt16LE(p + 28);
    const name = b.subarray(p + 30, p + 30 + nameLen).toString('utf8');
    const data = p + 30 + nameLen + extraLen;
    if (name === wanted) {
      const raw = b.subarray(data, data + size);
      if (size > 2_000_000) return '';
      return (method === 8 ? inflateRawSync(raw) : raw).toString('utf8');
    }
    if (!size) return '';
    p = data + size;
  }
  return '';
}

const OFFICE: Record<string, Sniffed> = {
  'word/': {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ext: 'docx',
  },
  'xl/': { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx' },
  'ppt/': {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ext: 'pptx',
  },
};

/* PDF ichidagi xavfli belgilar: skript, avtomatik amal, ichki fayl, tashqi dastur chaqiruvi. */
const PDF_BAD = /\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA|AA)\b/;
const PDF_BAD_LONG = /\/(JavaScript|Launch|EmbeddedFile|RichMedia)\b/;
/** Nomdagi «#4a» ko'rinishidagi yashirin harflar ochiladi. */
const unhex = (s: string) =>
  s.includes('#')
    ? s.replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    : s;
const PDF_REJECT = 'PDF ichida skript yoki avtomatik amal bor — bunday fayl qabul qilinmaydi.';
const OBJ_MAX = 8 * 1024 * 1024;

/** PDF ni bo'laklab tekshirish (katta kitoblar uchun). Rasm va shrift oqimlari (stream … endstream) siqilgan baytlar —
    ularda «/JS» kabi qisqa belgi tasodifan uchraydi, shuning uchun faqat uzun nomlar qidiriladi; obyektlar oqimi
    (ObjStm) esa ochib ko'riladi: yangi PDF larda amallar aynan o'sha yerda turadi. */
export class PdfScan {
  private rest = '';
  private inStream = false;
  /** obyektlar oqimi yig'ilmoqda (siqilgan) */
  private obj: string | null = null;
  private first = true;
  private tail = '';
  push(chunk: Buffer) {
    let s = this.rest + chunk.toString('latin1');
    if (this.first) {
      if (!s.startsWith('%PDF-')) throw new FileRejected('Bu PDF fayl emas yoki fayl buzilgan.');
      this.first = false;
    }
    this.tail = (this.tail + chunk.subarray(-2048).toString('latin1')).slice(-2048);
    for (;;) {
      if (this.inStream) {
        const end = s.indexOf('endstream');
        if (end < 0) {
          if (PDF_BAD_LONG.test(unhex(s))) throw new FileRejected(PDF_REJECT);
          if (this.obj !== null && this.obj.length < OBJ_MAX) this.obj += s.slice(0, -64);
          s = s.slice(-64);
          break;
        }
        if (PDF_BAD_LONG.test(unhex(s.slice(0, end)))) throw new FileRejected(PDF_REJECT);
        if (this.obj !== null) this.objects(this.obj + s.slice(0, end));
        this.obj = null;
        this.inStream = false;
        s = s.slice(end + 9);
        continue;
      }
      const m = /\bstream\r?\n/.exec(s);
      const head = m ? s.slice(0, m.index) : s;
      if (PDF_BAD.test(unhex(head))) throw new FileRejected(PDF_REJECT);
      if (!m) {
        // belgi ikki bo'lak orasida bo'linib qolmasin
        s = s.slice(-4096);
        break;
      }
      const dict = head.slice(head.lastIndexOf('obj') + 1).slice(-512);
      this.obj = /\/ObjStm\b/.test(dict) && /\/FlateDecode\b/.test(dict) ? '' : null;
      this.inStream = true;
      s = s.slice(m.index + m[0].length);
    }
    this.rest = s;
  }
  private objects(raw: string) {
    let text = '';
    try {
      text = inflateSync(Buffer.from(raw, 'latin1'), {
        maxOutputLength: 4 * OBJ_MAX,
        finishFlush: 2,
      }).toString('latin1');
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE')
        throw new FileRejected('PDF ichki tuzilishi shubhali — fayl qabul qilinmadi.');
      // ochilmagan oqim xavfli belgi emas — o'quvchi dastur ham uni ocholmaydi
      return;
    }
    if (PDF_BAD.test(unhex(text))) throw new FileRejected(PDF_REJECT);
  }
  end() {
    if (this.first) throw new FileRejected('Fayl bo‘sh.');
    if (!this.tail.includes('%%EOF'))
      throw new FileRejected('PDF oxirigacha yuklanmagan yoki buzilgan.');
  }
}

/** Fayl turini baytlardan aniqlaydi va xavfli belgilarni tekshiradi. Mos kelmasa — FileRejected. */
export function inspectFile(b: Buffer, max = UPLOAD_MAX_BYTES): Sniffed {
  if (!b.length) throw new FileRejected('Fayl bo‘sh.');
  if (b.length > max) throw new FileRejected(`Fayl ${Math.round(max / 1048576)} MB dan katta.`);
  if (starts(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    // ichida JavaScript, avtomatik ochiladigan amal, ichki fayl yoki tashqi dastur chaqiruvi bo'lmasin
    const scan = new PdfScan();
    for (let i = 0; i < b.length; i += 4 * 1024 * 1024)
      scan.push(b.subarray(i, i + 4 * 1024 * 1024));
    scan.end();
    return { type: 'application/pdf', ext: 'pdf' };
  }
  if (starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return { type: 'image/png', ext: 'png' };
  if (starts(b, [0xff, 0xd8, 0xff])) return { type: 'image/jpeg', ext: 'jpg' };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP')
    return { type: 'image/webp', ext: 'webp' };
  if (starts(b, [0x50, 0x4b, 0x03, 0x04])) {
    const names = zipEntries(b);
    if (!names.includes('[Content_Types].xml'))
      throw new FileRejected('Arxiv fayllar qabul qilinmaydi.');
    if (names.some((n) => /vbaProject\.bin$|\.(exe|dll|js|vbs|bat|cmd|ps1|scr|jar)$/i.test(n)))
      throw new FileRejected('Makrosli yoki ichida dastur bor hujjat qabul qilinmaydi.');
    const types = zipText(b, '[Content_Types].xml');
    if (/macroEnabled|vbaProject/i.test(types))
      throw new FileRejected('Makrosli hujjat qabul qilinmaydi.');
    const kind = Object.keys(OFFICE).find((dir) => names.some((n) => n.startsWith(dir)));
    if (!kind) throw new FileRejected('Arxiv fayllar qabul qilinmaydi.');
    return OFFICE[kind];
  }
  throw new FileRejected(
    'Bu turdagi fayl qabul qilinmaydi. Ruxsat: PDF, rasm (PNG, JPEG, WebP), Word, Excel, PowerPoint.',
  );
}

/** clamd INSTREAM: "OK" — toza, "FOUND" — zararli. Sozlanmagan bo'lsa — tekshiruvsiz (null). */
export async function antivirusScan(body: Buffer, target = process.env.UNISTAY_CLAMAV || '') {
  if (!target) return null;
  const [host, port] = target.split(':');
  return new Promise<'clean' | 'infected'>((resolve, reject) => {
    const socket = net.createConnection({ host, port: Number(port) || 3310 });
    let reply = '';
    socket.setTimeout(30_000, () => socket.destroy(new Error('clamd javob bermadi')));
    socket.on('error', reject);
    socket.on('data', (d) => (reply += d.toString('utf8')));
    socket.on('end', () => {
      if (/FOUND/.test(reply)) resolve('infected');
      else if (/\bOK\b/.test(reply)) resolve('clean');
      else reject(new Error('clamd javobi notanish'));
    });
    socket.on('connect', () => {
      socket.write('zINSTREAM\0');
      for (let i = 0; i < body.length; i += 64 * 1024) {
        const chunk = body.subarray(i, i + 64 * 1024);
        const len = Buffer.alloc(4);
        len.writeUInt32BE(chunk.length);
        socket.write(len);
        socket.write(chunk);
      }
      socket.end(Buffer.alloc(4));
    });
  });
}
