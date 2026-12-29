import { Transform } from 'class-transformer';

/** Avant validation : un nom fait d'espaces est alors refusé par `IsNotEmpty`. */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
