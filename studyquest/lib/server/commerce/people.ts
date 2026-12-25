import 'server-only';
import { rowsOf, type Db } from './core';
import { ownerUids } from '../admin-access';

/** To'lov so'rovi haqida xabar oladiganlar: bosh administrator va moliyaviy vakolat berilganlar. */
export async function chiefIds(c: Db): Promise<string[]> {
  const rows = await rowsOf<{ id: string }>(
    c,
    `(select id from users where role = 'admin' and status = 'active' and id = any($1::text[]))
     union
     (select id from users where role = 'admin' and status = 'active' order by created_at, id limit 1)
     union
     (select f.user_id from finance_admins f join users u on u.id = f.user_id
       where u.role = 'admin' and u.status = 'active')`,
    [ownerUids()],
  );
  return rows.map((r) => r.id);
}
