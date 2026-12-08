/**
 * Pure geometry of the `angle` whiteboard shape: two sharp sides from one
 * vertex, an arc between them (a square marker at exactly 90°) and the label
 * anchors. Everything lands inside the square the shape was sized into.
 */

type Point = [number, number];

export type AngleStroke = {
  /** The stroke's own bounds, so its x/y/width/height agree with its points. */
  x: number;
  y: number;
  width: number;
  height: number;
  points: Point[];
};

/** Where a label is measured from, pushed away from the geometry it names. */
export type AngleLabelAnchor = {
  at: Point;
  /** Unit direction the label is pushed to. */
  dir: Point;
  /** Clear space to keep off the geometry, on top of the caller's own gap. */
  clear: number;
};

export type AngleFigure = {
  /** A → B → C: two sharp sides sharing the vertex B. */
  sides: AngleStroke;
  /** Sampled arc, never closed into a chord; null for a right angle. */
  arc: AngleStroke | null;
  /** Three-point square marker that stands in for the arc at a right angle. */
  marker: AngleStroke | null;
  /** The angle text, just past the arc along the sector bisector. */
  theta: AngleLabelAnchor;
  /** A sits past the first side, C past the second, B behind the vertex. */
  a: AngleLabelAnchor;
  b: AngleLabelAnchor;
  c: AngleLabelAnchor;
};

/** Sides stop short of the box edge so their endpoint labels stay inside it. */
const RAY_RATIO = 0.36;
/** The arc is a small mark near the vertex, never a sweep to the side ends. */
const ARC_RADIUS_RATIO = 0.18;
/** A right angle is one small square of this size, in place of the arc. */
const MARKER_RATIO = 0.15;
const ARC_SAMPLE_STEP_DEGREES = 3;
const MIN_ARC_SAMPLES = 8;
const RIGHT_ANGLE_DEGREES = 90;
const DEGREES_TO_RADIANS = Math.PI / 180;

/** A mathematical direction (0 = right, 90 = up) as a screen-space unit vector. */
const direction = (degrees: number): Point => [
  Math.cos(degrees * DEGREES_TO_RADIANS),
  -Math.sin(degrees * DEGREES_TO_RADIANS),
];

const along = (from: Point, dir: Point, distance: number): Point => [
  from[0] + dir[0] * distance,
  from[1] + dir[1] * distance,
];

/** Points normalized to their own bounds, which is what a native stroke needs. */
const stroke = (points: readonly Point[]): AngleStroke => {
  const xs = points.map(([x]) => Math.round(x));
  const ys = points.map(([, y]) => Math.round(y));
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x,
    y,
    width: Math.max(...xs) - x,
    height: Math.max(...ys) - y,
    points: xs.map((px, index) => [px - x, ys[index] - y]),
  };
};

/**
 * The figure inside one square box: the vertex sits at its centre and the
 * angle is measured from `orientation` (0 = first side pointing right) up to
 * `degrees`, so the drawn angle is exactly the one that was asked for.
 */
export const angleFigure = (
  box: { x: number; y: number; width: number; height: number },
  degrees: number,
  orientation: number,
): AngleFigure => {
  const side = Math.min(box.width, box.height);
  const vertex: Point = [box.x + box.width / 2, box.y + box.height / 2];
  const first = direction(orientation);
  const second = direction(orientation + degrees);
  const bisector = direction(orientation + degrees / 2);
  const ray = side * RAY_RATIO;
  const arcRadius = side * ARC_RADIUS_RATIO;
  const markerSize = side * MARKER_RATIO;
  const rightAngle = Math.abs(degrees - RIGHT_ANGLE_DEGREES) < 1e-6;

  const samples = Math.max(MIN_ARC_SAMPLES, Math.ceil(degrees / ARC_SAMPLE_STEP_DEGREES));
  const markerLeg = along(vertex, first, markerSize);

  return {
    sides: stroke([along(vertex, first, ray), vertex, along(vertex, second, ray)]),
    arc: rightAngle
      ? null
      : stroke(
          Array.from({ length: samples + 1 }, (_, index) =>
            along(vertex, direction(orientation + (degrees * index) / samples), arcRadius),
          ),
        ),
    marker: rightAngle
      ? stroke([markerLeg, along(markerLeg, second, markerSize), along(vertex, second, markerSize)])
      : null,
    theta: { at: vertex, dir: bisector, clear: rightAngle ? markerSize : arcRadius },
    a: { at: along(vertex, first, ray), dir: first, clear: 0 },
    b: { at: vertex, dir: [-bisector[0], -bisector[1]], clear: 0 },
    c: { at: along(vertex, second, ray), dir: second, clear: 0 },
  };
};
