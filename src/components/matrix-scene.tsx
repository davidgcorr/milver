import { useEffect, useRef, useState } from 'react';
import type { Transformation, Vector } from '../linear-algebra';

const colors = ['#60a5fa', '#4ade80', '#fb7185'];
const origin = [0, 0, 0];
const number = (value: number) => Number(value.toFixed(3));

/** An orthographic 3D scene keeps all geometry inspectable and works without WebGL. */
export function MatrixScene({
  transformation: scene,
  progress = 1,
  duration = 1600,
}: {
  transformation: Transformation;
  progress?: number;
  duration?: number;
}) {
  const [amount, setAmount] = useState(progress);
  const [playing, setPlaying] = useState(false);
  const [camera, setCamera] = useState({ yaw: 0.65, pitch: 0.5 });
  const drag = useRef<{
    x: number;
    y: number;
    yaw: number;
    pitch: number;
  } | null>(null);
  const clipId = useRef(
    `matrix-${Math.random().toString(36).slice(2)}`,
  ).current;
  useEffect(() => {
    setAmount(progress);
    setPlaying(false);
  }, [progress, scene]);
  useEffect(() => {
    if (!playing) return;
    let frame = 0,
      start: number | undefined;
    const tick = (time: number) => {
      start ??= time;
      const t = Math.min(1, (time - start) / duration);
      setAmount(t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);

  const interpolate = (point: Vector, mapped: Vector) =>
    point.map((value, index) => value + (mapped[index] - value) * amount);
  const extent = Math.max(
    1.25,
    ...scene.transformedCorners.flat().map(Math.abs),
    ...scene.transformedBasis.flat().map(Math.abs),
  );
  const scale = scene.dimension === 2 ? 88 / extent : 80 / extent;
  const project = (point: Vector): [number, number] => {
    const [x, y, z = 0] = point;
    if (scene.dimension === 2) return [160 + x * scale, 125 - y * scale];
    const side = x * Math.cos(camera.yaw) - y * Math.sin(camera.yaw);
    const depth = x * Math.sin(camera.yaw) + y * Math.cos(camera.yaw);
    return [
      160 + side * scale,
      125 +
        (depth * Math.sin(camera.pitch) - z * Math.cos(camera.pitch)) * scale,
    ];
  };
  const line = (a: Vector, b: Vector) => {
    const p = project(a),
      q = project(b);
    return `M${p[0]},${p[1]}L${q[0]},${q[1]}`;
  };
  const polygon = (indices: number[], points: Vector[]) =>
    indices.map((index) => project(points[index]).join(',')).join(' ');
  const moving = scene.corners.map((point, index) =>
    interpolate(point, scene.transformedCorners[index]),
  );
  const faces =
    scene.dimension === 2
      ? [[0, 1, 3, 2]]
      : [
          [0, 1, 3, 2],
          [0, 1, 5, 4],
          [0, 2, 6, 4],
          [4, 5, 7, 6],
          [1, 3, 7, 5],
          [2, 3, 7, 6],
        ];
  const edges = scene.corners.flatMap((_, index) =>
    Array.from({ length: scene.dimension }, (_, axis) => [
      index,
      index ^ (1 << axis),
    ]).filter(([a, b]) => a < b),
  );
  const grid = Array.from({ length: 9 }, (_, index) => index - 4);
  return (
    <div
      className="matrix-scene"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        color: '#e2e8f0',
        background: '#0b1020',
        borderRadius: 8,
        overflow: 'hidden',
        fontSize: 11,
      }}
    >
      <div
        style={{
          padding: '7px 10px',
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <strong>{scene.dimension}D linear transformation</strong>
        <span>det A = {number(scene.determinant)}</span>
      </div>
      <svg
        viewBox="0 0 320 240"
        role="img"
        aria-label={`${scene.dimension}D matrix transformation`}
        style={{
          width: '100%',
          minHeight: 110,
          flex: 1,
          touchAction: 'none',
          cursor: scene.dimension === 3 ? 'grab' : 'default',
        }}
        onPointerDown={(event) => {
          if (scene.dimension !== 3) return;
          drag.current = { x: event.clientX, y: event.clientY, ...camera };
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          setCamera({
            yaw: drag.current.yaw + (event.clientX - drag.current.x) * 0.01,
            pitch: Math.max(
              -1.2,
              Math.min(
                1.2,
                drag.current.pitch + (event.clientY - drag.current.y) * 0.01,
              ),
            ),
          });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <defs>
          {colors.map((color, index) => (
            <marker
              key={color}
              id={`${clipId}-${index}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M0 0L10 5L0 10Z" fill={color} />
            </marker>
          ))}
        </defs>
        <g stroke="#334155" strokeWidth="0.7" opacity="0.65">
          {grid.map((k) => (
            <g key={k}>
              <path d={line([-4, k, 0], [4, k, 0])} />
              <path d={line([k, -4, 0], [k, 4, 0])} />
            </g>
          ))}
        </g>
        {scene.basis.map((_, axis) => {
          const end = [0, 0, 0];
          end[axis] = extent * 1.3;
          const negative = end.map((v) => -v),
            p = project(end);
          return (
            <g key={axis}>
              <path
                d={line(negative, end)}
                stroke={colors[axis]}
                strokeOpacity="0.35"
              />
              <text x={p[0] + 3} y={p[1] - 3} fill={colors[axis]} fontSize="10">
                {['x', 'y', 'z'][axis]}
              </text>
            </g>
          );
        })}
        <g
          data-testid="original-shape"
          stroke="#94a3b8"
          strokeWidth="1"
          strokeDasharray="4 3"
          opacity="0.6"
          fill="none"
        >
          {edges.map(([a, b]) => (
            <path
              key={`${a}-${b}`}
              d={line(scene.corners[a], scene.corners[b])}
            />
          ))}
        </g>
        <g data-testid="transformed-shape">
          {faces.map((face, index) => (
            <polygon
              key={index}
              points={polygon(face, moving)}
              fill="#818cf8"
              fillOpacity={scene.dimension === 2 ? 0.2 : 0.07}
              stroke="#a5b4fc"
              strokeWidth="1.3"
            />
          ))}
        </g>
        {scene.basis.map((basis, index) => {
          const end = interpolate(basis, scene.transformedBasis[index]),
            p = project(end);
          return (
            <g key={index} data-testid={`basis-${index}`}>
              <path
                d={line(origin, end)}
                stroke={colors[index]}
                strokeWidth="2.3"
                markerEnd={`url(#${clipId}-${index})`}
              />
              <text x={p[0] + 5} y={p[1] - 5} fill={colors[index]} fontSize="9">
                A e{index + 1}
              </text>
            </g>
          );
        })}
      </svg>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '4px 10px',
        }}
      >
        <button
          disabled={playing}
          aria-label="Play matrix transformation"
          onClick={() => {
            setAmount(0);
            setPlaying(true);
          }}
          style={{
            background: '#334155',
            color: 'inherit',
            border: 0,
            borderRadius: 4,
            padding: '4px 7px',
          }}
        >
          ▶ Play
        </button>
        <input
          aria-label="Transformation progress"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={amount}
          onChange={(event) => {
            setPlaying(false);
            setAmount(Number(event.target.value));
          }}
          style={{ flex: 1, minWidth: 0 }}
        />
        <output>{Math.round(amount * 100)}%</output>
      </div>
      <small style={{ padding: '2px 10px 8px', color: '#94a3b8' }}>
        Dashed: original · colored: transformed
        {scene.dimension === 3 ? ' · drag to rotate' : ''}
      </small>
    </div>
  );
}
