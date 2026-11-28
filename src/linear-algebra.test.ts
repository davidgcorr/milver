import { expect, it } from 'vitest';
import { compose, matrix, transformation } from './linear-algebra';
it('uses column-vector conventions for 2D composition and basis visualization', () => {
  const a = [
      [1, 1],
      [0, 1],
    ],
    b = [
      [0, -1],
      [1, 0],
    ];
  const product = compose(a, b);
  expect(product).toEqual([
    [1, -1],
    [1, 0],
  ]);
  const scene = transformation(product, 2);
  expect(scene.transformedBasis).toEqual([
    [1, 1],
    [-1, 0],
  ]);
  expect(scene.transformedCorners[3]).toEqual([0, 1]);
  expect(scene.determinant).toBe(1);
});
it('tracks volume, orientation, and collapse in 3D', () => {
  const scene = transformation(
    [
      [2, 0, 0],
      [0, 3, 0],
      [0, 0, -1],
    ],
    3,
  );
  expect(scene.corners).toHaveLength(8);
  expect(scene.determinant).toBe(-6);
  expect(scene.transformedCorners[7]).toEqual([2, 3, -1]);
  expect(
    transformation(
      [
        [1, 0],
        [0, 0],
      ],
      2,
    ).determinant,
  ).toBe(0);
  expect(() => matrix([[1, 2], [3]])).toThrow('square');
  expect(() =>
    transformation(
      [
        [1, 0],
        [0, 1],
      ],
      3,
    ),
  ).toThrow('3×3');
  expect(() =>
    compose(
      [
        [1, 0],
        [0, 1],
      ],
      [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ],
    ),
  ).toThrow('dimension');
});
