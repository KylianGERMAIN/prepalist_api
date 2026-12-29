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

interface Row {
  id: string;
  name: string;
  userId: string | null;
}
interface Item {
  id: string;
  name: string;
  quantity: number;
  checked: boolean;
  aisle: string | null;
}

describe('Ingrédients personnels (e2e)', () => {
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

  const call = async <T = Row>(
    as: TestUser,
    method: 'get' | 'post' | 'patch',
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
    ).body as T;
  const add = (as: TestUser, name: string, status = 201) =>
    call(as, 'post', '/ingredients', status, { name });
  const search = async (as: TestUser) =>
    (await call<Row[]>(as, 'get', '/ingredients', 200)).map((i) => i.name);
  const line = (ingredientId: string, quantity = 1, unit = 'g') => ({
    ingredientId,
    quantity,
    unit,
  });
  const createMeal = (as: TestUser, ingredients: object[], status = 201) =>
    call(as, 'post', '/meals', status, { name: 'Houmous', ingredients });
  const setPending = (id: string) =>
    db.query(`UPDATE meals SET status = 'PENDING' WHERE id = $1`, [id]);
  const planMeal = async (as: TestUser, mealId: string) => {
    const plan = await call<{ slots: Row[] }>(as, 'get', '/plan', 200);
    await call(as, 'patch', `/plan/slots/${plan.slots[0].id}`, 200, { mealId });
  };
  const shopping = async (as: TestUser) =>
    (await call<{ items: Item[] }>(as, 'get', '/plan/shopping-list', 200))
      .items;

  it('ne montre l’ingrédient qu’à son auteur, et chacun peut avoir le sien', async () => {
    const tomato = await add(admin, 'Tomate');
    const tahini = await add(alice, 'Tahini');
    expect(tomato.userId).toBeNull();
    expect(tahini.userId).not.toBeNull();

    expect(await search(alice)).toEqual(['Tahini', 'Tomate']);
    expect(await search(bob)).toEqual(['Tomate']);
    expect(await search(admin)).toEqual(['Tomate']);
    expect((await add(bob, 'tahini')).id).not.toBe(tahini.id);
  });

  it('rend l’ingrédient existant plutôt qu’un doublon', async () => {
    const tomato = await add(admin, 'Tomate');
    const tahini = await add(alice, 'Tahini');

    expect((await add(alice, ' tomate ')).id).toBe(tomato.id);
    expect((await add(alice, 'TAHINI')).id).toBe(tahini.id);
    await add(admin, 'tomate', 409);
  });

  it('crée un seul ingrédient quand deux ajouts se croisent', async () => {
    const rows = await Promise.all([add(alice, 'Miso'), add(alice, 'miso')]);
    expect(rows[0].id).toBe(rows[1].id);
  });

  it('refuse l’ingrédient d’un autre, et un ingrédient personnel au catalogue', async () => {
    const tahini = await add(alice, 'Tahini');
    await createMeal(alice, [line(tahini.id)]);
    await createMeal(bob, [line(tahini.id)], 400);
    await createMeal(admin, [line(tahini.id)], 400);
    await call(admin, 'patch', `/ingredients/${tahini.id}`, 404, {
      aisle: 'OTHER',
    });
  });

  it('n’ouvre à l’admin que les ingrédients d’une recette en attente', async () => {
    const tahini = await add(alice, 'Tahini');
    const tomato = await add(admin, 'Tomate');
    const meal = await createMeal(alice, [line(tahini.id)]);
    const approve = (status: number) =>
      call(admin, 'post', `/ingredients/${tahini.id}/approve`, status, {
        aisle: 'PANTRY_SAVORY',
        name: 'Tahin',
      });

    await approve(404);
    await call(admin, 'post', `/ingredients/${tahini.id}/replace`, 404, {
      ingredientId: tomato.id,
    });
    await setPending(meal.id);
    expect(await approve(200)).toMatchObject({
      userId: null,
      aisle: 'PANTRY_SAVORY',
      name: 'Tahin',
    });
    expect(await search(bob)).toEqual(['Tahin', 'Tomate']);
    await approve(404);
  });

  it('renvoie vers le remplacement si le catalogue a déjà ce nom', async () => {
    const tahini = await add(alice, 'Tahini');
    await add(admin, 'Tahini');
    await setPending((await createMeal(alice, [line(tahini.id)])).id);

    await call(admin, 'post', `/ingredients/${tahini.id}/approve`, 409, {
      aisle: 'OTHER',
    });
  });

  it('remplace dans la recette et les courses, en gardant la coche', async () => {
    const tahini = await add(alice, 'Tahini');
    const sesame = await add(admin, 'Purée de sésame');
    const meal = await createMeal(alice, [line(tahini.id, 50)]);
    await planMeal(alice, meal.id);
    const [item] = await shopping(alice);
    await call(alice, 'patch', `/plan/shopping-list/items/${item.id}`, 200, {
      checked: true,
    });
    await setPending(meal.id);

    await call(admin, 'post', `/ingredients/${tahini.id}/replace`, 200, {
      ingredientId: sesame.id,
    });

    expect(await shopping(alice)).toMatchObject([
      { id: item.id, name: 'Purée de sésame', quantity: 50, checked: true },
    ]);
    expect(await search(alice)).toEqual(['Purée de sésame']);
  });

  it('additionne quand la recette et les courses ont déjà la cible', async () => {
    const tahini = await add(alice, 'Tahini');
    const sesame = await add(admin, 'Purée de sésame');
    const meal = await createMeal(alice, [
      line(tahini.id, 50),
      line(sesame.id, 20),
    ]);
    await planMeal(alice, meal.id);
    await setPending(meal.id);

    await call(admin, 'post', `/ingredients/${tahini.id}/replace`, 200, {
      ingredientId: sesame.id,
    });

    expect(await shopping(alice)).toMatchObject([
      { name: 'Purée de sésame', quantity: 70 },
    ]);
  });

  it('refuse sans rien changer si les unités diffèrent', async () => {
    const tahini = await add(alice, 'Tahini');
    const sesame = await add(admin, 'Purée de sésame');
    const meal = await createMeal(alice, [
      line(tahini.id, 1, 'c.à.s'),
      line(sesame.id, 20),
    ]);
    await setPending(meal.id);

    await call(admin, 'post', `/ingredients/${tahini.id}/replace`, 409, {
      ingredientId: sesame.id,
    });
    expect(await search(alice)).toContain('Tahini');
  });

  it('laisse l’ingrédient à une recette privée que l’admin ne voit pas', async () => {
    const tahini = await add(alice, 'Tahini');
    const sesame = await add(admin, 'Purée de sésame');
    const hidden = await createMeal(alice, [
      line(tahini.id, 1, 'c.à.s'),
      line(sesame.id, 20),
    ]);
    const meal = await createMeal(alice, [line(tahini.id, 50)]);
    await setPending(meal.id);

    await call(admin, 'post', `/ingredients/${tahini.id}/replace`, 200, {
      ingredientId: sesame.id,
    });

    const idsOf = async (id: string) =>
      (
        await call<{ ingredients: { ingredientId: string }[] }>(
          alice,
          'get',
          `/meals/${id}`,
          200,
        )
      ).ingredients.map((mi) => mi.ingredientId);
    expect(await idsOf(meal.id)).toEqual([sesame.id]);
    expect((await idsOf(hidden.id)).sort()).toEqual(
      [tahini.id, sesame.id].sort(),
    );
  });

  it('refuse un nom fait d’espaces', () => add(alice, '   ', 400));

  it('part avec le compte, sans bloquer sa suppression', async () => {
    const tahini = await add(alice, 'Tahini');
    const meal = await createMeal(alice, [line(tahini.id)]);
    await planMeal(alice, meal.id);

    await db.query('DELETE FROM users WHERE email = $1', [alice.email]);

    expect(await db.query('SELECT 1 FROM ingredients')).toEqual([]);
  });

  it('donne son unité à son propre ingrédient', async () => {
    const tahini = await add(alice, 'Tahini');
    await createMeal(alice, [line(tahini.id, 1, 'c.à.s')]);
    expect(await call<Row[]>(alice, 'get', '/ingredients', 200)).toMatchObject([
      { defaultUnit: 'c.à.s' },
    ]);
  });
});
