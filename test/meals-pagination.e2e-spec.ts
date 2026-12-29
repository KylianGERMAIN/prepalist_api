import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { bearer, createTestApp, registerUser, truncateAll } from './app';

describe('Pagination des repas (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;

  beforeAll(async () => {
    ({ app, db } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('rend chaque recette d’un import en lot une fois et une seule', async () => {
    await truncateAll(db);
    const user = await registerUser(app);
    await db.query(
      `INSERT INTO meals (name, status) SELECT 'Repas ' || n, 'PUBLISHED' FROM generate_series(1, 75) n`,
    );

    const ids: string[] = [];
    for (const page of [1, 2, 3, 4]) {
      const res = await request(app.getHttpServer())
        .get('/meals')
        .query({ page })
        .set(...bearer(user))
        .expect(200);
      ids.push(...(res.body.items as { id: string }[]).map((m) => m.id));
    }

    expect(ids).toHaveLength(75);
    expect(new Set(ids).size).toBe(75);
    // Tous créés à la même date : seul l'id peut fixer l'ordre.
    expect(ids).toEqual([...ids].sort());
  });
});
