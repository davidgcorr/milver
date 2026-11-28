import { det, multiply } from 'mathjs';

export type Vector = number[];
export type Matrix = number[][];
export type Transformation = {
  dimension: 2 | 3;
  matrix: Matrix;
  determinant: number;
  basis: Vector[];
  corners: Vector[];
  transformedBasis: Vector[];
  transformedCorners: Vector[];
};
export function matrix(value: unknown): Matrix {
  if (
    !Array.isArray(value) ||
    ![2, 3].includes(value.length) ||
    !value.every(
      (row) =>
        Array.isArray(row) &&
        row.length === value.length &&
        row.every(Number.isFinite),
    )
  )
    throw new Error('Use a finite square 2×2 or 3×3 matrix.');
  return value.map((row) => [...row]);
}
export function transformation(
  value: unknown,
  dimension?: 2 | 3,
): Transformation {
  const a = matrix(value);
  const size = a.length as 2 | 3;
  if (dimension && size !== dimension)
    throw new Error(`This viewer needs a ${dimension}×${dimension} matrix.`);
  const basis = Array.from({ length: size }, (_, column) =>
    Array.from({ length: size }, (_, row) => (row === column ? 1 : 0)),
  );
  const corners = Array.from({ length: 2 ** size }, (_, corner) =>
    Array.from({ length: size }, (_, axis) => (corner >> axis) & 1),
  );
  const apply = (vector: Vector) =>
    a.map((row) =>
      row.reduce(
        (sum, coefficient, index) => sum + coefficient * vector[index],
        0,
      ),
    );
  const determinant = det(a);
  const transformedBasis = basis.map(apply);
  const transformedCorners = corners.map(apply);
  if (!Number.isFinite(determinant) || ![...transformedBasis.flat(), ...transformedCorners.flat()].every(Number.isFinite)) {
    throw new Error('Transformation exceeds the finite number range. Use smaller matrix values.');
  }
  return {
    dimension: size,
    matrix: a,
    determinant,
    basis,
    corners,
    transformedBasis,
    transformedCorners,
  };
}
export function compose(first: unknown, second: unknown): Matrix {
  const a = matrix(first),
    b = matrix(second);
  if (a.length !== b.length)
    throw new Error('Both matrices must have the same dimension.');
  return matrix(multiply(a, b));
}
export const algebra = { matrix, transformation, compose };
