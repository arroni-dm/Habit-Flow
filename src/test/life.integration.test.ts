import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createManagedDatabase, type AppDatabase } from '../db/index.ts';
import { runMigrations } from '../db/migrate.ts';
import { createApp } from '../server/app.ts';

describe('Life Planner API', () => {
  let dbCtx: ReturnType<typeof createManagedDatabase>;
  let db: AppDatabase;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DISABLE_RATE_LIMIT = 'true';
    dbCtx = createManagedDatabase({ inMemory: true });
    await runMigrations(dbCtx.db, dbCtx.rawExec);
    db = dbCtx.db;
  });

  afterAll(async () => {
    await dbCtx.close();
  });

  async function registerAgent(app: ReturnType<typeof createApp>, email: string) {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/register').send({
      name: 'Life User',
      email,
      password: 'Password123',
      timezone: 'Asia/Dhaka',
      weekStartPreference: 6,
    });
    expect(res.status).toBe(201);
    return { agent, csrf: res.body.csrfToken as string };
  }

  it('creates, lists, updates and deletes items with per-user isolation', async () => {
    const app = createApp(async () => db);
    const a = await registerAgent(app, 'life-a@example.com');
    const b = await registerAgent(app, 'life-b@example.com');

    const noCsrf = await a.agent.post('/api/life').send({ module: 'task', data: { title: 'x' } });
    expect(noCsrf.status).toBe(403);

    const badModule = await a.agent
      .post('/api/life')
      .set('x-csrf-token', a.csrf)
      .send({ module: 'nope', data: {} });
    expect(badModule.status).toBe(400);

    const created = await a.agent
      .post('/api/life')
      .set('x-csrf-token', a.csrf)
      .send({ module: 'water', itemDate: '2026-12-19', data: { glasses: 3 } });
    expect(created.status).toBe(201);
    const id = created.body.item.id as number;

    const listA = await a.agent.get('/api/life?modules=water,task&from=2026-12-01&to=2026-12-31');
    expect(listA.status).toBe(200);
    expect(listA.body.items).toHaveLength(1);
    expect(listA.body.items[0].data.glasses).toBe(3);

    const listB = await b.agent.get('/api/life?modules=water');
    expect(listB.body.items).toHaveLength(0);

    const stolenPatch = await b.agent
      .patch(`/api/life/${id}`)
      .set('x-csrf-token', b.csrf)
      .send({ data: { glasses: 99 } });
    expect(stolenPatch.status).toBe(404);

    const patched = await a.agent
      .patch(`/api/life/${id}`)
      .set('x-csrf-token', a.csrf)
      .send({ data: { glasses: 5 } });
    expect(patched.status).toBe(200);
    expect(patched.body.item.data.glasses).toBe(5);

    const stolenDelete = await b.agent.delete(`/api/life/${id}`).set('x-csrf-token', b.csrf);
    expect(stolenDelete.status).toBe(404);

    const deleted = await a.agent.delete(`/api/life/${id}`).set('x-csrf-token', a.csrf);
    expect(deleted.status).toBe(200);

    const after = await a.agent.get('/api/life?modules=water');
    expect(after.body.items).toHaveLength(0);
  });
});
