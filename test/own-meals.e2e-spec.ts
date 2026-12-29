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

interface MealBody {
  id: string;
  name: string;
  userId: string | null;
  status: string;
  ingredients: { quantity: number; unit: string }[];
}

describe('Mes recettes (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let alice: TestUser;
  let bob: TestUser;
  let admin: TestUser;
  let tomato: string;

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
    [{ id: tomato }] = (await db.query(
      `INSERT INTO ingredients (name) VALUES ('Tomate') RETURNING id`,
    )) as { id: string }[];
  });

  const call = async (
    as: TestUser,
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    status: number,
    body?: object,
  ) =>
    (
      await request(app.getHttpServer())
        [method](path)
        .set(...bearer(as))
        .send(body)
        .expect(status)
    ).body as MealBody;
  const create = (as: TestUser, body: object = {}, status = 201) =>
    call(as, 'post', '/meals', status, {
      name: 'Curry',
      ingredients: [{ ingredientId: tomato, quantity: 2, unit: 'pièce' }],
      ...body,
    });
  const names = async (as: TestUser, query: string) =>
    (
      (await call(as, 'get', `/meals${query}`, 200)) as unknown as {
        items: MealBody[];
      }
    ).items
      .map((m) => m.name)
      .sort();

  it('crée une recette privée, que son auteur modifie, planifie et supprime', async () => {
    const meal = await create(alice);
    expect(meal.status).toBe('PRIVATE');
    expect(meal.userId).not.toBeNull();

    await call(alice, 'patch', `/meals/${meal.id}`, 200, {
      name: 'Curry doux',
      ingredients: [{ ingredientId: tomato, quantity: 3, unit: 'pièce' }],
    });
    const plan = (await call(alice, 'get', '/plan', 200)) as unknown as {
      slots: { id: string }[];
    };
    await call(alice, 'patch', `/plan/slots/${plan.slots[0].id}`, 200, {
      mealId: meal.id,
    });
    const items = async () =>
      (
        (await call(alice, 'get', '/plan/shopping-list', 200)) as unknown as {
          items: { name: string; quantity: number }[];
        }
      ).items;
    expect(await items()).toMatchObject([{ name: 'Tomate', quantity: 3 }]);

    await call(alice, 'delete', `/meals/${meal.id}`, 204);
    expect(await items()).toEqual([]);
  });

  it('cache la recette aux autres et protège le catalogue', async () => {
    const mine = await create(alice);
    const catalog = await create(admin, { name: 'Carbo' });

    for (const other of [bob, admin]) {
      await call(other, 'patch', `/meals/${mine.id}`, 404, { name: 'Pris' });
      await call(other, 'delete', `/meals/${mine.id}`, 404);
      await call(other, 'post', `/meals/${mine.id}/copy`, 404);
    }
    await call(alice, 'patch', `/meals/${catalog.id}`, 403, { name: 'Pris' });
    await call(alice, 'delete', `/meals/${catalog.id}`, 403);
  });

  it('refuse le catalogue à un compte normal, à la création comme après', async () => {
    await create(alice, { isPrivate: false }, 403);
    const mine = await create(alice);
    await call(alice, 'patch', `/meals/${mine.id}`, 400, { isPrivate: false });
    await call(alice, 'patch', `/meals/${mine.id}`, 400, {
      status: 'PUBLISHED',
    });
  });

  it('laisse l’admin choisir entre le catalogue et ses recettes', async () => {
    expect(await create(admin)).toMatchObject({
      status: 'PUBLISHED',
      userId: null,
    });
    expect(await create(admin, { isPrivate: true })).toMatchObject({
      status: 'PRIVATE',
    });
  });

  it('copie une recette du catalogue sans lier les deux', async () => {
    const original = await create(admin, {
      name: 'Carbo',
      tags: ['rapide'],
      description: 'Cuire.',
    });
    const copy = await call(alice, 'post', `/meals/${original.id}/copy`, 201);
    expect(copy).toMatchObject({
      name: 'Carbo',
      tags: ['rapide'],
      description: 'Cuire.',
      status: 'PRIVATE',
      ingredients: [{ quantity: 2, unit: 'pièce' }],
    });

    await call(alice, 'patch', `/meals/${copy.id}`, 200, {
      name: 'Carbo légère',
      ingredients: [],
    });
    expect(
      await call(alice, 'get', `/meals/${original.id}`, 200),
    ).toMatchObject({ name: 'Carbo', ingredients: [{ quantity: 2 }] });
  });

  it('ne liste que ses recettes avec mine=true', async () => {
    await create(admin, { name: 'Carbo' });
    await create(alice, { name: 'Curry' });
    await create(bob, { name: 'Wraps' });

    expect(await names(alice, '?mine=true')).toEqual(['Curry']);
    expect(await names(alice, '')).toEqual(['Carbo', 'Curry']);
  });

  it('s’arrête à 200 recettes par compte, copies comprises', async () => {
    const catalog = await create(admin);
    await db.query(
      `INSERT INTO meals (name, status, user_id)
       SELECT 'Repas ' || n, 'PRIVATE', u.id
       FROM generate_series(1, 200) n, users u WHERE u.email = $1`,
      [alice.email],
    );

    await create(alice, {}, 409);
    await call(alice, 'post', `/meals/${catalog.id}/copy`, 409);
    await create(bob);
  });

  // Le catalogue d'ingrédients est commun : un compte ne le modifie pas en passant.
  it('ne laisse pas une recette privée fixer l’unité d’un ingrédient commun', async () => {
    const unit = async () =>
      (
        (await db.query('SELECT default_unit FROM ingredients')) as {
          default_unit: string | null;
        }[]
      )[0].default_unit;

    await create(alice);
    expect(await unit()).toBeNull();
    await create(admin);
    expect(await unit()).toBe('pièce');
  });
});
