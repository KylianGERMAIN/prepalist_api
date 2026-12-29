import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Aisle } from '../../common/aisle';
import { Unit } from '../../common/unit';
import { IsNull, QueryFailedError } from 'typeorm';
import { lockPlan, reconcileDerived } from '../shopping-list/derived-items';
import { IngredientsService } from './ingredients.service';

jest.mock('../shopping-list/derived-items', () => ({
  lockPlan: jest.fn(),
  reconcileDerived: jest.fn(),
}));

const ADMIN = { id: 'u1', email: 'admin@prepalist.test', role: 'ADMIN' };
const USER = { id: 'u2', email: 'user@prepalist.test', role: 'USER' };

describe('IngredientsService', () => {
  let service: IngredientsService;
  let repo: {
    find: jest.Mock;
    createQueryBuilder: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };

  /** Stub le pré-check createQueryBuilder().where().getOne(). */
  function mockExisting(existing: unknown, afterRace = existing) {
    repo.createQueryBuilder.mockReturnValue({
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getOne: jest
        .fn()
        .mockResolvedValue(afterRace)
        .mockResolvedValueOnce(existing),
    });
  }

  beforeEach(() => {
    repo = {
      find: jest.fn(),
      createQueryBuilder: jest.fn(),
      create: jest.fn((x: unknown) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'i1', ...x })),
    };
    service = new IngredientsService(repo as never);
  });

  it('search applies a name filter when a term is given', async () => {
    repo.find.mockResolvedValue([]);
    await service.search('u1', 'tom');
    expect(repo.find.mock.calls[0][0].where).toBeDefined();
  });

  it('search without term lists all', async () => {
    repo.find.mockResolvedValue([]);
    await service.search('u1');
    expect(repo.find.mock.calls[0][0].where).toEqual([
      { userId: IsNull() },
      { userId: 'u1' },
    ]);
  });

  it('create throws on a case-insensitive duplicate name', async () => {
    mockExisting({ id: 'i1' });
    await expect(service.create(ADMIN, { name: 'Tomate' })).rejects.toThrow(
      ConflictException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('create trims and persists a new ingredient', async () => {
    mockExisting(null);
    const ing = await service.create(ADMIN, {
      name: ' Tomate ',
      defaultUnit: Unit.GRAM,
    });
    expect(repo.save).toHaveBeenCalled();
    expect(ing.name).toBe('Tomate');
  });

  it('create maps a unique-violation race (23505) to ConflictException', async () => {
    mockExisting(null, { id: 'i1' });
    repo.save.mockRejectedValue(
      new QueryFailedError('INSERT', [], { code: '23505' } as never),
    );
    await expect(service.create(ADMIN, { name: 'Tomate' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('create rethrows non-unique DB errors', async () => {
    mockExisting(null);
    repo.save.mockRejectedValue(new Error('connection lost'));
    await expect(service.create(ADMIN, { name: 'Tomate' })).rejects.toThrow(
      'connection lost',
    );
  });

  it('create gives an account the ingredient that already exists', async () => {
    mockExisting({ id: 'i1', name: 'Tomate' });
    await expect(
      service.create(USER, { name: 'tomate' }),
    ).resolves.toMatchObject({ id: 'i1' });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('create stops an account at its limit', async () => {
    mockExisting(null);
    Object.assign(repo, { countBy: jest.fn().mockResolvedValue(500) });
    await expect(service.create(USER, { name: 'Sumac' })).rejects.toThrow(
      ConflictException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('update only touches the received fields of a catalog ingredient', async () => {
    const findOne = jest
      .fn()
      .mockResolvedValueOnce({ id: 'i1', aisle: null, defaultUnit: Unit.GRAM })
      .mockResolvedValueOnce(null);
    Object.assign(repo, { findOne });
    await expect(
      service.update('i1', { aisle: Aisle.PANTRY_SAVORY }),
    ).resolves.toMatchObject({
      aisle: Aisle.PANTRY_SAVORY,
      defaultUnit: Unit.GRAM,
    });
    expect(findOne).toHaveBeenCalledWith({
      where: { id: 'i1', userId: IsNull() },
    });
    await expect(service.update('i2', {})).rejects.toThrow(NotFoundException);
  });

  describe('submitted ingredient', () => {
    let manager: Record<string, jest.Mock>;
    let submitted: object | null;
    let clash: boolean;

    beforeEach(() => {
      jest.mocked(lockPlan).mockClear();
      jest.mocked(reconcileDerived).mockClear();
      submitted = { id: 'i1', name: 'Tahini', userId: 'u2' };
      clash = false;
      manager = {
        createQueryBuilder: jest.fn(() => ({
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          getOne: jest.fn(() => Promise.resolve(submitted)),
        })),
        findOne: jest.fn().mockResolvedValue({ id: 'i9', name: 'Sésame' }),
        query: jest.fn((sql: string) => {
          if (sql.includes('AS clash')) return Promise.resolve([{ clash }]);
          if (sql.includes('FROM plan_slots'))
            return Promise.resolve([{ id: 'p1' }, { id: 'p2' }]);
          return Promise.resolve([]);
        }),
        delete: jest.fn(),
      };
      manager.transaction = jest.fn((cb: (m: unknown) => unknown) =>
        Promise.resolve(cb(manager)),
      );
      Object.assign(repo, { manager });
    });

    it('approve moves it to the catalog', async () => {
      await expect(
        service.approve('i1', {
          name: 'Purée de sésame',
          aisle: Aisle.PANTRY_SAVORY,
        }),
      ).resolves.toEqual({
        id: 'i1',
        name: 'Purée de sésame',
        aisle: Aisle.PANTRY_SAVORY,
        userId: null,
      });
    });

    it('approve refuses an ingredient that no pending recipe uses', async () => {
      submitted = null;
      await expect(
        service.approve('i1', { aisle: Aisle.PANTRY_SAVORY }),
      ).rejects.toThrow(NotFoundException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('approve points to replace when the catalog has the name', async () => {
      repo.save.mockRejectedValueOnce(
        new QueryFailedError('UPDATE', [], { code: '23505' } as never),
      );
      await expect(
        service.approve('i1', { aisle: Aisle.PANTRY_SAVORY }),
      ).rejects.toThrow(ConflictException);
      repo.save.mockRejectedValueOnce(new Error('connection lost'));
      await expect(
        service.approve('i1', { aisle: Aisle.PANTRY_SAVORY }),
      ).rejects.toThrow('connection lost');
    });

    it('replace locks then reconciles every plan that uses it', async () => {
      await expect(service.replace('i1', 'i9')).resolves.toMatchObject({
        id: 'i9',
      });
      const ids = (fn: unknown) =>
        (fn as jest.Mock).mock.calls.map((c: unknown[]) => c[1]);
      expect(ids(lockPlan)).toEqual(['p1', 'p2']);
      expect(ids(reconcileDerived)).toEqual(['p1', 'p2']);
    });

    it('replace refuses a target outside the catalog', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(service.replace('i1', 'i9')).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.query).not.toHaveBeenCalled();
    });

    it('replace refuses when units clash, before reconciling', async () => {
      clash = true;
      await expect(service.replace('i1', 'i9')).rejects.toThrow(
        ConflictException,
      );
      expect(reconcileDerived).not.toHaveBeenCalled();
    });
  });
});
