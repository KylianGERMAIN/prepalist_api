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
  submittedAt: string | null;
  reviewNote: string | null;
  similar: { name: string }[];
  ingredients: { ingredient: { id: string; userId: string | null } }[];
}

describe('Sas à recettes (e2e)', () => {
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
    tomato = (
      await call(admin, 'post', '/ingredients', 201, { name: 'Tomate' })
    ).id;
  });

  const send = (
    as: TestUser,
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    body?: object,
  ) =>
    request(app.getHttpServer())
      [method](path)
      .set(...bearer(as))
      .send(body);
  const call = async (
    as: TestUser,
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    status: number,
    body?: object,
  ) => (await send(as, method, path, body).expect(status)).body as MealBody;
  const create = (as: TestUser, body: object = {}) =>
    call(as, 'post', '/meals', 201, {
      name: 'Curry de pois chiches',
      description: 'Mijoter 20 min.',
      ingredients: [{ ingredientId: tomato, quantity: 2, unit: 'pièce' }],
      ...body,
    });
  const act = (as: TestUser, id: string, action: string, status: number) =>
    call(as, 'post', `/meals/${id}/${action}`, status);
  // `submittedAt` tel que l'admin le lit dans la file.
  const seenAt = async (id: string) =>
    (await queue()).find((m) => m.id === id)?.submittedAt ??
    new Date().toISOString();
  const approve = async (id: string, status = 200) =>
    call(admin, 'post', `/meals/${id}/approve`, status, {
      submittedAt: await seenAt(id),
    });
  const reject = async (id: string, status = 204, note = 'Trop vague') =>
    call(admin, 'post', `/meals/${id}/reject`, status, {
      note,
      submittedAt: await seenAt(id),
    });
  const queue = async () =>
    (await call(admin, 'get', '/meals/pending', 200)) as unknown as MealBody[];
  const names = async (as: TestUser, query = '') =>
    (
      (await call(as, 'get', `/meals${query}`, 200)) as unknown as {
        items: MealBody[];
      }
    ).items.map((m) => m.name);

  it('va de la proposition au catalogue, en passant par un refus', async () => {
    const { id } = await create(alice);
    expect(await act(alice, id, 'submit', 200)).toMatchObject({
      status: 'PENDING',
      submittedAt: expect.any(String) as string,
    });
    expect(await names(bob)).toEqual([]);

    await reject(id);
    expect(await call(alice, 'get', `/meals/${id}`, 200)).toMatchObject({
      status: 'PRIVATE',
      reviewNote: 'Trop vague',
      submittedAt: null,
    });
    expect(await act(alice, id, 'submit', 200)).toMatchObject({
      reviewNote: null,
    });

    expect(await approve(id, 200)).toMatchObject({
      status: 'PUBLISHED',
      userId: null,
      submittedAt: null,
    });
    expect(await names(bob)).toEqual(['Curry de pois chiches']);
    expect(await names(alice, '?mine=true')).toEqual(['Curry de pois chiches']);
    expect(await names(bob, '?mine=true')).toEqual([]);
    expect(await queue()).toEqual([]);
  });

  it('exige une préparation et un ingrédient pour proposer', async () => {
    const noText = await create(alice, { description: '' });
    const noItem = await create(alice, { ingredients: [] });
    await act(alice, noText.id, 'submit', 400);
    await act(alice, noItem.id, 'submit', 400);
  });

  it('fige la recette pour son auteur, pas pour l’admin qui corrige', async () => {
    const { id } = await create(alice);
    await act(alice, id, 'submit', 200);

    await call(alice, 'patch', `/meals/${id}`, 409, { name: 'Autre' });
    expect(
      await call(admin, 'patch', `/meals/${id}`, 200, {
        name: 'Curry doux',
        submittedAt: await seenAt(id),
      }),
    ).toMatchObject({ name: 'Curry doux', status: 'PENDING' });

    await act(alice, id, 'withdraw', 200);
    await call(alice, 'patch', `/meals/${id}`, 200, { name: 'Autre' });
    await call(admin, 'patch', `/meals/${id}`, 404, { name: 'Non' });
  });

  it('n’accepte aucun passage interdit', async () => {
    const { id } = await create(alice);
    await act(alice, id, 'withdraw', 409);
    await approve(id, 409);
    await reject(id, 409);
    await act(bob, id, 'submit', 404);

    await act(alice, id, 'submit', 200);
    await act(alice, id, 'submit', 409);
    await act(bob, id, 'withdraw', 404);
    await reject(id, 400, '   ');

    await approve(id, 200);
    await approve(id, 409);
    await act(alice, id, 'withdraw', 404);
    await call(alice, 'patch', `/meals/${id}`, 403, { name: 'Repris' });
    await call(alice, 'delete', `/meals/${id}`, 403);
  });

  it('attend que les ingrédients inconnus soient réglés', async () => {
    const tahini = await call(alice, 'post', '/ingredients', 201, {
      name: 'Tahini',
    });
    const { id } = await create(alice, {
      ingredients: [{ ingredientId: tahini.id, quantity: 1, unit: 'g' }],
    });
    await act(alice, id, 'submit', 200);
    expect((await queue())[0].ingredients[0].ingredient).toMatchObject({
      id: tahini.id,
      userId: expect.any(String) as string,
    });

    const refusal = await approve(id, 409);
    expect(JSON.stringify(refusal)).toContain('Tahini');
    await call(admin, 'post', `/ingredients/${tahini.id}/approve`, 200, {
      aisle: 'PANTRY_SAVORY',
    });
    await approve(id, 200);
  });

  it('dit ce qui manque, et refuse un nom vide', async () => {
    const { id } = await create(alice, { ingredients: [] });
    const refusal = JSON.stringify(await act(alice, id, 'submit', 400));
    expect(refusal).toContain('Ajoute au moins un ingrédient');
    await call(alice, 'patch', `/meals/${id}`, 400, { name: '   ' });
    await call(alice, 'patch', `/meals/${id}`, 400, { name: null });
  });

  it('compte la file', async () => {
    const { id } = await create(alice);
    const count = () => call(admin, 'get', '/meals/pending/count', 200);
    expect(await count()).toEqual({ count: 0 });
    await act(alice, id, 'submit', 200);
    expect(await count()).toEqual({ count: 1 });
  });

  it('tient la limite quand les propositions se croisent', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 8; i++) ids.push((await create(alice)).id);
    const answers = await Promise.all(
      ids.map((id) => send(alice, 'post', `/meals/${id}/submit`)),
    );
    expect(answers.filter((r) => r.status === 200)).toHaveLength(5);
  });

  it('range la file par ancienneté et signale les noms proches', async () => {
    await create(admin, { name: 'Curry pois chiche' });
    const first = await create(alice);
    const second = await create(bob, { name: 'Wraps' });
    await act(alice, first.id, 'submit', 200);
    await act(bob, second.id, 'submit', 200);

    const rows = await queue();
    expect(rows.map((m) => m.id)).toEqual([first.id, second.id]);
    expect(rows[0]).toMatchObject({
      description: 'Mijoter 20 min.',
      similar: [{ name: 'Curry pois chiche' }],
    });
    expect(rows[1].similar).toEqual([]);
  });

  it('refuse la décision prise sur une version retirée puis reproposée', async () => {
    const { id } = await create(alice);
    await act(alice, id, 'submit', 200);
    const submittedAt = await seenAt(id);
    await act(alice, id, 'withdraw', 200);
    await call(alice, 'patch', `/meals/${id}`, 200, { name: 'Tout autre' });
    await act(alice, id, 'submit', 200);

    await call(admin, 'patch', `/meals/${id}`, 409, {
      name: 'Écrasé',
      submittedAt,
    });
    for (const action of ['approve', 'reject']) {
      await call(admin, 'post', `/meals/${id}/${action}`, 409, {
        submittedAt,
        ...(action === 'reject' && { note: 'Non' }),
      });
    }
    await approve(id);
  });

  // Chaque écriture tient une connexion : en demander une seconde au même pool
  // les bloquerait toutes dès qu'elles sont plus nombreuses que lui.
  it('encaisse plus d’écritures simultanées que de connexions', async () => {
    const { id } = await create(admin);
    const body = {
      ingredients: [{ ingredientId: tomato, quantity: 3, unit: 'pièce' }],
    };
    const answers = await Promise.all(
      Array.from({ length: 25 }, () =>
        send(admin, 'patch', `/meals/${id}`, body),
      ),
    );
    expect(answers.map((r) => r.status)).toEqual(Array(25).fill(200));
  });

  it('limite à 5 les propositions en attente', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 6; i++) ids.push((await create(alice)).id);
    for (const id of ids.slice(0, 5)) await act(alice, id, 'submit', 200);
    await act(alice, ids[5], 'submit', 409);
    await act(alice, ids[0], 'withdraw', 200);
    await act(alice, ids[5], 'submit', 200);
  });

  // Un seul des deux gestes gagne, et l'état final correspond au gagnant.
  it('reste cohérent quand l’auteur retire pendant que l’admin accepte', async () => {
    for (let i = 0; i < 5; i++) {
      const { id } = await create(alice);
      await act(alice, id, 'submit', 200);
      const submittedAt = await seenAt(id);
      const [withdrawn, approved] = await Promise.all([
        send(alice, 'post', `/meals/${id}/withdraw`),
        send(admin, 'post', `/meals/${id}/approve`, { submittedAt }),
      ]);
      const [row] = (await db.query(
        'SELECT status, user_id FROM meals WHERE id = $1',
        [id],
      )) as { status: string; user_id: string | null }[];
      expect([withdrawn.status, approved.status].sort()).not.toEqual([
        200, 200,
      ]);
      expect(row.status).toBe(
        approved.status === 200 ? 'PUBLISHED' : 'PRIVATE',
      );
    }
  });

  it('garde la recette publiée et les plannings quand l’auteur part', async () => {
    const { id } = await create(alice);
    await act(alice, id, 'submit', 200);
    await approve(id, 200);
    const plan = (await call(bob, 'get', '/plan', 200)) as unknown as {
      slots: { id: string }[];
    };
    await call(bob, 'patch', `/plan/slots/${plan.slots[0].id}`, 200, {
      mealId: id,
    });

    await db.query('DELETE FROM users WHERE email = $1', [alice.email]);

    await call(bob, 'get', `/meals/${id}`, 200);
    expect(JSON.stringify(await call(bob, 'get', '/plan', 200))).toContain(id);
  });

  it('ne révèle pas l’auteur d’une recette publiée', async () => {
    const { id, userId } = await create(alice);
    await act(alice, id, 'submit', 200);
    const approved = await approve(id, 200);
    const seen = [
      approved,
      await call(bob, 'get', `/meals/${id}`, 200),
      await call(bob, 'get', '/meals', 200),
    ];
    expect(userId).toEqual(expect.any(String));
    expect(JSON.stringify(seen)).not.toContain(userId);
  });

  it('refuse en base une recette publiée avec un propriétaire', async () => {
    const { id } = await create(alice);
    await expect(
      db.query(`UPDATE meals SET status = 'PUBLISHED' WHERE id = $1`, [id]),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
