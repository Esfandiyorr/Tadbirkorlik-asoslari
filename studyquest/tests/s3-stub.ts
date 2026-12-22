import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createHash } from 'node:crypto';
import { AwsClient } from 'aws4fetch';

/* 🪣 Sinov uchun xotiradagi S3-mos ombor. Imzo mustaqil kutubxona (aws4fetch) bilan qayta hisoblanib solishtiriladi:
   bizning kodimiz o'zini o'zi tekshirmaydi. Tarmoqqa chiqilmaydi. */
export const S3 = { bucket: 'sinov-ombori', keyId: 'SINOV-KALIT', secret: 'sinov-maxfiy-qiymat' };
export async function s3Stub() {
  const objects = new Map<string, Buffer>();
  const state = { down: false, refused: 0, calls: 0, failNext: 0, page: 1000 };
  const client = new AwsClient({
    accessKeyId: S3.keyId,
    secretAccessKey: S3.secret,
    service: 's3',
    region: 'us-east-1',
  });
  const server = http.createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      state.calls++;
      const body = Buffer.concat(parts);
      const end = (status: number, out: string | Buffer = '') => {
        res.writeHead(status);
        res.end(out);
      };
      if (state.down) return req.socket.destroy();
      if (state.failNext > 0) {
        state.failNext--;
        return end(503);
      }
      const url = `http://${req.headers.host}${req.url}`;
      const hash = String(req.headers['x-amz-content-sha256']);
      const want = await client.sign(url, {
        method: req.method,
        headers: { 'x-amz-content-sha256': hash },
        aws: { datetime: String(req.headers['x-amz-date']) },
      });
      if (
        want.headers.get('authorization') !== req.headers.authorization ||
        hash !== createHash('sha256').update(body).digest('hex')
      ) {
        state.refused++;
        return end(403);
      }
      const u = new URL(url);
      const [, bucket, ...rest] = u.pathname.split('/');
      if (bucket !== S3.bucket) return end(404);
      const key = decodeURIComponent(rest.join('/'));
      if (!key && req.method === 'GET') {
        const prefix = u.searchParams.get('prefix') || '';
        const from = u.searchParams.get('continuation-token') || '';
        const max = Math.min(state.page, Number(u.searchParams.get('max-keys')) || 1000);
        const keys = [...objects.keys()].filter((k) => k.startsWith(prefix) && k > from).sort();
        const page = keys.slice(0, max);
        const more = keys.length > page.length;
        return end(
          200,
          `<ListBucketResult><IsTruncated>${more}</IsTruncated>` +
            page.map((k) => `<Contents><Key>${k}</Key></Contents>`).join('') +
            (more ? `<NextContinuationToken>${page.at(-1)}</NextContinuationToken>` : '') +
            '</ListBucketResult>',
        );
      }
      if (req.method === 'PUT') return (objects.set(key, body), end(200));
      if (req.method === 'DELETE') return (objects.delete(key), end(204));
      const found = objects.get(key);
      return found ? end(200, found) : end(404);
    });
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    objects,
    state,
    env: {
      UNISTAY_FILES_S3_ENDPOINT: endpoint,
      UNISTAY_FILES_S3_BUCKET: S3.bucket,
      UNISTAY_FILES_S3_KEY_ID: S3.keyId,
      UNISTAY_FILES_S3_SECRET: S3.secret,
    },
    close: () =>
      new Promise<void>((ok) => {
        server.close(() => ok());
        server.closeAllConnections();
      }),
  };
}
