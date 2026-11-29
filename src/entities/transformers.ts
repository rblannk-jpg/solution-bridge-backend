import { ValueTransformer } from 'typeorm';

/**
 * Coerces a nullable BIGINT column to a JS number on read. TypeORM returns
 * columns declared `type: 'bigint'` as strings to preserve precision; our id
 * ranges stay well below 2^53, so we normalize to number for a consistent API.
 */
export const bigintTransformer: ValueTransformer = {
  to: (value?: number | null): number | null | undefined => value,
  from: (value?: string | null): number | null | undefined =>
    value === null || value === undefined ? value : Number(value),
};

/**
 * Coerces a NUMERIC/DECIMAL column to a JS number on read. TypeORM returns these
 * as strings to preserve precision; monetary values here fit safely in a double.
 */
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null): number | null | undefined => value,
  from: (value?: string | null): number | null | undefined =>
    value === null || value === undefined ? value : Number(value),
};
