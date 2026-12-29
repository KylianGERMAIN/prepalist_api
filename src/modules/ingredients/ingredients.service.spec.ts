import { ConflictException } from '@nestjs/common';
import { Unit } from '../../common/unit';
import { IsNull, QueryFailedError } from 'typeorm';
import { IngredientsService } from './ingredients.service';

const ADMIN = { id: 'u1', email: 'admin@prepalist.test', role: 'ADMIN' };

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
});
