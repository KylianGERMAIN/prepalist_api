import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  bearer,
  createTestApp,
  registerUser,
  TestUser,
  truncateAll,
} from './app';

interface Slot {
  id: string;
  dayIndex: number;
  slot: 'LUNCH' | 'DINNER';
  mealId: string | null;
  servings: number;
  away: boolean;
  meal: { name: string } | null;
}

describe('Autre idée (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let user: TestUser;

  beforeAll(async () => {
    ({ app, db } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await truncateAll(db);
    user = await registerUser(app);
  });

  const addMeal = async (name: string, tags: string[] = []) => {
    const [{ id }] = (await db.query(
      `INSERT INTO meals (name, status, tags) VALUES ($1, 'PUBLISHED', $2) RETURNING id`,
      [name, tags],
    )) as { id: string }[];
    await db.query(
      `WITH i AS (INSERT INTO ingredients (name) VALUES ($1) RETURNING id)
       INSERT INTO meal_ingredients (meal_id, ingredient_id, quantity, unit)
       SELECT $2, i.id, 1, 'pièce' FROM i`,
      [`Ingrédient ${name}`, id],
    );
    return id;
  };

  const http = () => request(app.getHttpServer());
  const slots = async () =>
    (
      await http()
        .get('/plan')
        .set(...bearer(user))
        .expect(200)
    ).body.slots as Slot[];
  const patch = (id: string, body: object) =>
    http()
      .patch(`/plan/slots/${id}`)
      .set(...bearer(user))
      .send(body)
      .expect(200);
  const suggest = (id: string, as = user) =>
    http()
      .post(`/plan/slots/${id}/suggest`)
      .set(...bearer(as));

  it('change le repas, garde les portions et met la liste à jour', async () => {
    const carbo = await addMeal('Carbo');
    await addMeal('Wraps');
    const [slot] = await slots();
    await patch(slot.id, { mealId: carbo, servings: 3 });

    const res = await suggest(slot.id).expect(200);

    const after = (res.body.slots as Slot[]).find((s) => s.id === slot.id);
    expect(after).toMatchObject({ meal: { name: 'Wraps' }, servings: 3 });
    const list = await http()
      .get('/plan/shopping-list')
      .set(...bearer(user))
      .expect(200);
    expect(
      (list.body.items as { name: string; quantity: number }[]).map((i) => [
        i.name,
        i.quantity,
      ]),
    ).toEqual([['Ingrédient Wraps', 3]]);
  });

  it('remplit aussi un créneau vide ou « dehors »', async () => {
    const carbo = await addMeal('Carbo');
    const [away, empty] = await slots();
    await patch(away.id, { away: true });

    await suggest(away.id).expect(200);
    await suggest(empty.id).expect(200);

    const after = await slots();
    for (const { id } of [away, empty]) {
      expect(after.find((s) => s.id === id)).toMatchObject({
        mealId: carbo,
        away: false,
      });
    }
  });

  it('ne propose pas une deuxième tarte', async () => {
    const quiche = await addMeal('Quiche', ['tarte']);
    await addMeal('Tarte tomate', ['tarte']);
    const wraps = await addMeal('Wraps');
    const [first, second] = await slots();
    await patch(first.id, { mealId: quiche });

    await suggest(second.id).expect(200);

    const after = (await slots()).find((s) => s.id === second.id);
    expect(after?.mealId).toBe(wraps);
  });

  it('refuse le créneau d’un autre compte et un catalogue vide', async () => {
    const [slot] = await slots();
    const other = await registerUser(app);
    await suggest(slot.id, other).expect(404);
    await suggest(slot.id).expect(400);
  });
});
