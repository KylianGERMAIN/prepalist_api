import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  bearer,
  createTestApp,
  registerAdmin,
  registerUser,
  TestUser,
  truncateAll,
} from './app';

interface Slot {
  id: string;
  mealId: string | null;
}

describe('Visibilité des recettes (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let alice: TestUser;
  let bob: TestUser;
  let admin: TestUser;

  beforeAll(async () => {
    ({ app, db } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await truncateAll(db);
    alice = await registerUser(app);
    bob = await registerUser(app);
    admin = await registerAdmin(app, db);
  });

  const addMeal = async (
    name: string,
    status: string,
    owner?: TestUser,
    tag = name.toLowerCase(),
  ) => {
    const [{ id }] = (await db.query(
      `INSERT INTO meals (name, status, tags, user_id)
       VALUES ($1, $2, $3, (SELECT id FROM users WHERE email = $4)) RETURNING id`,
      [name, status, [tag], owner?.email ?? null],
    )) as { id: string }[];
    return id;
  };

  const get = async (as: TestUser, path: string) =>
    (
      await request(app.getHttpServer())
        .get(path)
        .set(...bearer(as))
        .expect(200)
    ).body as unknown;
  const names = async (as: TestUser, query = '') =>
    ((await get(as, `/meals${query}`)) as { items: { name: string }[] }).items
      .map((m) => m.name)
      .sort();
  const slots = async (as: TestUser) =>
    ((await get(as, '/plan')) as { slots: Slot[] }).slots;

  it.each(['PRIVATE', 'PENDING'])(
    'ne montre une recette %s qu’à son auteur',
    async (status) => {
      await addMeal('Carbo', 'PUBLISHED');
      const secret = await addMeal('Secret', status, alice);

      expect(await names(alice)).toEqual(['Carbo', 'Secret']);
      await get(alice, `/meals/${secret}`);
      for (const other of [bob, admin]) {
        expect(await names(other)).toEqual(['Carbo']);
        // Filtres combinés : un `OR` sans parenthèses laisserait passer la recette.
        expect(await names(other, '?name=secret')).toEqual([]);
        expect(await names(other, '?tag=secret')).toEqual([]);
        expect(await names(other, '?incomplete=true')).toEqual(['Carbo']);
        expect(await get(other, '/meals/tags')).toEqual([
          { name: 'carbo', count: 1 },
        ]);
      }
    },
  );

  it('compte les tags visibles, même portés par plusieurs recettes', async () => {
    await addMeal('Carbo', 'PUBLISHED', undefined, 'rapide');
    await addMeal('Wraps', 'PUBLISHED', undefined, 'rapide');
    await addMeal('Secret', 'PRIVATE', alice, 'rapide');

    expect(await get(alice, '/meals/tags')).toEqual([
      { name: 'rapide', count: 3 },
    ]);
    expect(await get(bob, '/meals/tags')).toEqual([
      { name: 'rapide', count: 2 },
    ]);
  });

  it('répond 404 sur la recette d’un autre, en lecture, note et écriture', async () => {
    const secret = await addMeal('Secret', 'PRIVATE', alice);
    const http = () => request(app.getHttpServer());

    await http()
      .get(`/meals/${secret}`)
      .set(...bearer(bob))
      .expect(404);
    await http()
      .patch(`/meals/${secret}/state`)
      .set(...bearer(bob))
      .send({ rating: 5 })
      .expect(404);
    await http()
      .patch(`/meals/${secret}`)
      .set(...bearer(admin))
      .send({ name: 'Pris' })
      .expect(404);
    await http()
      .delete(`/meals/${secret}`)
      .set(...bearer(admin))
      .expect(404);
  });

  it('ne pose pas la recette d’un autre, à la main ou au tirage', async () => {
    const carbo = await addMeal('Carbo', 'PUBLISHED');
    const secret = await addMeal('Secret', 'PRIVATE', alice);
    const [slot] = await slots(bob);

    await request(app.getHttpServer())
      .patch(`/plan/slots/${slot.id}`)
      .set(...bearer(bob))
      .send({ mealId: secret })
      .expect(400);
    await request(app.getHttpServer())
      .post('/plan/generate')
      .set(...bearer(bob))
      .expect(200);

    expect(new Set((await slots(bob)).map((s) => s.mealId))).toEqual(
      new Set([carbo]),
    );
  });

  it('laisse l’auteur planifier sa recette privée', async () => {
    const secret = await addMeal('Secret', 'PRIVATE', alice);
    const [slot] = await slots(alice);

    await request(app.getHttpServer())
      .patch(`/plan/slots/${slot.id}`)
      .set(...bearer(alice))
      .send({ mealId: secret })
      .expect(200);

    expect((await slots(alice)).some((s) => s.mealId === secret)).toBe(true);
  });
});
