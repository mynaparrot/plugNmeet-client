import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

import { angleFigure, type AngleLabelAnchor, type AngleStroke } from '../angleGeometry';
import {
  AGENT_FONT_FAMILY,
  agentCustomData,
  agentElementId,
  asCustomData,
  commitAgentElements,
  drawnResult,
  ensureBoardOpen,
  formatWhiteboardText,
  invalid,
  measureText,
  rebalanceAnchorForSideBySide,
  resolveContrastingStrokeColor,
  resolveFillColor,
  toExcalidrawElements,
  type BoardContext,
} from '../agentElements';
import {
  ANCHORED_LAYOUTS,
  MIN_SIDE_STRIP,
  anchoredElementId,
  betweenAnchorsSection,
  betweenElementsPlacement,
  boxInsideBounds,
  clampToA4Bounds,
  findAnchorBox,
  fitInside,
  fitToA4Bounds,
  insideBox,
  isBetweenLayout,
  isExplicitAnchorId,
  overlaps,
  readLayout,
  resolveBetweenAnchors,
  resolveExplicitOrFreePlacement,
  resolveFigureDelta,
  sameCallAnchorBox,
  sceneBoxes,
  sceneContainerBoxes,
  sceneGroups,
  toBBox,
  unionBBox,
  type BBox,
  type LayoutMode,
  type Size,
} from '../layoutEngine';
import { findWordBoxInElement } from '../sceneGraph';

const TOOL_NAME = 'whiteboard_draw_shapes';
/** A word mark hugs the word, so the padding never inflates it into a paragraph. */
const MAX_WORD_PADDING = 6;
/** Gap between a word's baseline and the underline drawn under it. */
const UNDERLINE_GAP = 2;

const SHAPE_TYPES = [
  'rectangle',
  'ellipse',
  'circle',
  'diamond',
  'triangle',
  'arrow',
  'line',
  // Classroom polygons, each one closed native line drawn from explicit points.
  'right_triangle',
  'scalene_triangle',
  'parallelogram',
  'trapezium',
  'regular_polygon',
  // One figure of native parts: two sides from a vertex, an arc and its labels.
  'angle',
] as const;
const FILL_STYLES = ['hachure', 'cross-hatch', 'solid'] as const;
const DEFAULT_WIDTH = 200;
const DEFAULT_HEIGHT = 120;
const LABEL_FONT_SIZE = 20;
/** Room a label needs between itself and the border of its shape. */
const LABEL_MARGIN = 24;
const MIN_LABEL_FONT_SIZE = 12;
/** Gap between a shape's vertex and the label outside it. */
const VERTEX_LABEL_GAP = 6;
/** A one-letter vertex label hugs its glyph instead of a 40px caret box. */
const VERTEX_LABEL_MIN_WIDTH = 12;
/** Corner slots of a rectangle, in the order the model passes them. */
const RECTANGLE_VERTEX_SLOTS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'] as const;
/** A diamond's vertices are the edge midpoints of its box: top, right, bottom, left. */
const DIAMOND_VERTEX_SLOTS = ['top', 'right', 'bottom', 'left'] as const;
/** A triangle's vertices clockwise from its apex: top, bottom-right, bottom-left. */
const TRIANGLE_VERTEX_SLOTS = ['top', 'bottom-right', 'bottom-left'] as const;

const MIN_POLYGON_SIDES = 3;
const MAX_POLYGON_SIDES = 8;
const MIN_ANGLE_DEGREES = 1;
const MAX_ANGLE_DEGREES = 180;
/** A scalene triangle leans its apex off-centre so no two sides read alike. */
const SCALENE_APEX_RATIO = 0.3;
/** How far a parallelogram's top edge is shifted to the right. */
const PARALLELOGRAM_SLANT_RATIO = 0.25;
/** How far each end of a trapezium's top base is pulled in. */
const TRAPEZIUM_TOP_INSET_RATIO = 0.25;

type VertexSlot = (typeof RECTANGLE_VERTEX_SLOTS)[number] | (typeof DIAMOND_VERTEX_SLOTS)[number];

type ShapeType = (typeof SHAPE_TYPES)[number];

/** Arrows and lines are one stroke between two points, so width/height are deltas. */
const isLinearShape = (shape: ShapeInput) => shape.type === 'arrow' || shape.type === 'line';

/** A circle and a regular polygon keep one diameter, so nothing can stretch them. */
const isRoundShape = (type: ShapeType) => type === 'circle' || type === 'regular_polygon';

/** A circle, a polygon and an angle are sized as one square, but only the first two are ellipses. */
const keepsSquare = (type: ShapeType) => isRoundShape(type) || type === 'angle';

type ShapeInput = {
  type: ShapeType;
  label?: string;
  /** One vertex label per vertex, in the shape's own order; `''` skips a slot. */
  vertexLabels?: string[];
  /** Vertex count of a `regular_polygon`; fixed by the geometry for every other shape. */
  sides?: number;
  /** Interior angle of an `angle` and the direction of its first side, in degrees. */
  angle?: { degrees: number; orientation: number };
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** The colour name the model asked for, kept raw for contrast resolution. */
  rawStrokeColor?: string;
  backgroundColor: string;
  fillStyle: (typeof FILL_STYLES)[number];
  strokeWidth: number;
  targetElementId?: string;
  targetText?: string;
  padding: number;
  startElementId?: string;
  endElementId?: string;
  /** `layout` or its alias `placement`, kept raw until validated. */
  layout?: unknown;
  anchorElementId?: string;
  /** The other group a `between_elements` shape sits between. */
  secondAnchorElementId?: string;
};

const asNumber = (value: unknown): number | undefined => {
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
};

const asString = (value: unknown): string | undefined => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text || undefined;
};

/** Slots a shape labels natively, or null when vertex labels do not apply. */
const vertexSlots = (type: ShapeType): readonly VertexSlot[] | null => {
  if (type === 'rectangle') {
    return RECTANGLE_VERTEX_SLOTS;
  }
  if (type === 'diamond') {
    return DIAMOND_VERTEX_SLOTS;
  }
  if (type === 'triangle') {
    return TRIANGLE_VERTEX_SLOTS;
  }
  return null;
};

/**
 * How many vertex labels a shape takes, in the order its geometry names them.
 * Rectangles and diamonds stay tolerant, the positional polygons do not.
 */
const vertexLabelCount = (type: ShapeType, sides?: number): number | null => {
  switch (type) {
    case 'rectangle':
    case 'diamond':
    case 'parallelogram':
    case 'trapezium':
      return 4;
    case 'triangle':
    case 'right_triangle':
    case 'scalene_triangle':
    case 'angle':
      return 3;
    case 'regular_polygon':
      return sides ?? null;
  }
  return null;
};

/**
 * A polygon's slots are positional, so a wrong count would put the labels on the
 * wrong vertices; it is refused instead of trimmed. Rectangles and diamonds keep
 * their tolerant slot padding.
 */
const vertexCountError = (type: ShapeType, raw: unknown, sides?: number): string | null => {
  if (!Array.isArray(raw) || type === 'rectangle' || type === 'diamond') {
    return null;
  }
  const count = vertexLabelCount(type, sides);
  if (count === null || raw.length === count) {
    return null;
  }
  if (type === 'triangle') {
    return 'vertex_labels for a triangle must be exactly three: top, bottom-right, bottom-left.';
  }
  if (type === 'angle') {
    return 'vertex_labels for an angle must be exactly three: [A, B, C], A on the first side, B at the vertex, C on the second side.';
  }
  return `vertex_labels for a ${type} must be exactly ${count}: one per vertex, in the shape's vertex order.`;
};

/**
 * One label per slot, padding and truncating whatever the provider sent. A
 * malformed entry (a number, an object) is an empty slot, never a failure, and
 * all-empty labels are dropped so the shape stays a plain shape.
 */
const readVertexLabels = (raw: unknown, count: number | null): string[] | undefined => {
  if (!count || !Array.isArray(raw)) {
    return undefined;
  }
  const labels = Array.from({ length: count }, (_, index) => {
    const entry = raw[index];
    const text = typeof entry === 'string' ? entry.trim() : '';
    return text ? formatWhiteboardText(text) : '';
  });
  return labels.some(Boolean) ? labels : undefined;
};

const BAD_SHAPES = 'shapes must be a non-empty array of { type } objects.';
const SHAPE_TYPE_HELP = `use one of ${SHAPE_TYPES.join(', ')}.`;
/** What the model is told when a whole explicit figure cannot be moved clear. */
const FIGURE_NO_ROOM =
  'There is no safe space left for these shapes as one figure: moving them clear of existing ' +
  'work would overlap it or cross the third printable page. Clear space, draw fewer shapes in ' +
  'one figure, or use a new page.';

/**
 * A between shape is placed in the gap between its two anchors, so a wrapper
 * target or a connector binding would contradict it. Both are refused instead of
 * being ignored.
 */
const betweenConflictError = (shape: ShapeInput): string | null => {
  const conflicts = [
    shape.targetElementId ? 'target_element_id' : '',
    shape.targetText ? 'target_text' : '',
    shape.startElementId ? 'start_element_id' : '',
    shape.endElementId ? 'end_element_id' : '',
  ].filter(Boolean);
  if (conflicts.length === 0) {
    return null;
  }
  return (
    `A between_elements shape is centred in the gap between its anchor_element_id and ` +
    `second_anchor_element_id groups, so it cannot also use ${conflicts.join(', ')}.`
  );
};

const typeError = (index: number, raw: unknown): string => {
  const asked = typeof raw === 'string' && raw.trim() ? `"${raw.trim()}"` : 'nothing';
  return `Shape ${index + 1} asked for ${asked}, not a shape this tool draws: ${SHAPE_TYPE_HELP}`;
};

const isValidSides = (sides?: number): sides is number =>
  sides !== undefined &&
  Number.isInteger(sides) &&
  sides >= MIN_POLYGON_SIDES &&
  sides <= MAX_POLYGON_SIDES;

const sidesError = (index: number, raw: unknown): string => {
  const asked = typeof raw === 'number' ? String(raw) : 'nothing usable';
  return `Shape ${index + 1} (regular_polygon) needs an integer sides between ${MIN_POLYGON_SIDES} and ${MAX_POLYGON_SIDES}, got ${asked}.`;
};

const angleError = (index: number, raw: unknown): string => {
  const asked = typeof raw === 'number' ? String(raw) : 'nothing usable';
  return `Shape ${index + 1} (angle) needs angle_degrees between ${MIN_ANGLE_DEGREES} and ${MAX_ANGLE_DEGREES}, got ${asked}.`;
};

const orientationError = (index: number): string =>
  `Shape ${index + 1} (angle) needs orientation_degrees as a number of degrees, where 0 points right and 90 points up.`;

/** A closed shape needs real geometry; only a line or an arrow may be flat or reversed. */
const sizeError = (index: number, shape: ShapeInput): string | null => {
  if (isLinearShape(shape)) {
    return null;
  }
  for (const [edge, value] of [
    ['width', shape.width],
    ['height', shape.height],
  ] as const) {
    if (value !== undefined && value <= 0) {
      return `Shape ${index + 1} (${shape.type}) needs a positive ${edge}; only line and arrow take a signed or zero ${edge}.`;
    }
  }
  return null;
};

const readShapes = (raw: unknown): { shapes: ShapeInput[] } | { error: string } => {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { error: BAD_SHAPES };
  }

  const shapes: ShapeInput[] = [];
  for (const [index, entry] of raw.entries()) {
    if (!entry || typeof entry !== 'object') {
      return { error: `Shape ${index + 1} is not an object: ${SHAPE_TYPE_HELP}` };
    }
    const record = entry as Record<string, unknown>;
    if (!(SHAPE_TYPES as readonly string[]).includes(String(record.type))) {
      return { error: typeError(index, record.type) };
    }
    const type = record.type as ShapeType;
    const sides = asNumber(record.sides);
    if (type === 'regular_polygon' && !isValidSides(sides)) {
      return { error: sidesError(index, record.sides) };
    }
    const degrees = asNumber(record.angle_degrees);
    const orientation = asNumber(record.orientation_degrees);
    if (
      type === 'angle' &&
      (degrees === undefined || degrees < MIN_ANGLE_DEGREES || degrees > MAX_ANGLE_DEGREES)
    ) {
      return { error: angleError(index, record.angle_degrees) };
    }
    if (record.orientation_degrees !== undefined && orientation === undefined) {
      return { error: orientationError(index) };
    }
    const countError = vertexCountError(type, record.vertex_labels, sides);
    if (countError) {
      return { error: countError };
    }
    const strokeWidth = asNumber(record.stroke_width);
    const padding = asNumber(record.padding);
    const label = asString(record.label);

    const shape: ShapeInput = {
      type,
      label: label ? formatWhiteboardText(label) : undefined,
      vertexLabels: readVertexLabels(record.vertex_labels, vertexLabelCount(type, sides)),
      sides: type === 'regular_polygon' ? sides : undefined,
      angle:
        type === 'angle' && degrees !== undefined
          ? { degrees, orientation: orientation ?? 0 }
          : undefined,
      x: asNumber(record.x),
      y: asNumber(record.y),
      width: asNumber(record.width),
      height: asNumber(record.height),
      rawStrokeColor: asString(record.stroke_color),
      backgroundColor: resolveFillColor(record.background_color),
      fillStyle: (FILL_STYLES as readonly string[]).includes(String(record.fill_style))
        ? (record.fill_style as ShapeInput['fillStyle'])
        : 'hachure',
      strokeWidth:
        strokeWidth !== undefined && strokeWidth >= 1 && strokeWidth <= 4
          ? Math.round(strokeWidth)
          : 2,
      targetElementId: asString(record.target_element_id),
      targetText: asString(record.target_text),
      padding: padding !== undefined && padding >= 4 && padding <= 64 ? padding : 16,
      startElementId: asString(record.start_element_id),
      endElementId: asString(record.end_element_id),
      layout: record.layout ?? record.placement,
      anchorElementId: asString(record.anchor_element_id),
      secondAnchorElementId: asString(record.second_anchor_element_id),
    };
    const geometryError = sizeError(index, shape);
    if (geometryError) {
      return { error: geometryError };
    }
    shapes.push(shape);
  }

  return shapes.length > 0 ? { shapes } : { error: BAD_SHAPES };
};

/** Smallest shape that holds its label without Excalidraw wrapping it. */
const labelBox = (label: string): { width: number; height: number } => {
  const metrics = measureText(label, LABEL_FONT_SIZE);
  return {
    width: metrics.width + LABEL_MARGIN,
    height: metrics.height + LABEL_MARGIN,
  };
};

/**
 * Outside position of one vertex label, relative to the shape's final box. A
 * rectangle's corners are its box corners; a diamond's top/right/bottom/left
 * vertices are the box edge midpoints, so both read off the same box.
 */
const vertexLabelPosition = (
  slot: VertexSlot,
  box: { x: number; y: number; width: number; height: number },
  size: { width: number; height: number },
): { x: number; y: number } => {
  const right = box.x + box.width + VERTEX_LABEL_GAP;
  const bottom = box.y + box.height + VERTEX_LABEL_GAP;
  const left = box.x - VERTEX_LABEL_GAP - size.width;
  const top = box.y - VERTEX_LABEL_GAP - size.height;
  // Centred on the box midpoint, which is where a diamond's vertex sits.
  const centredX = box.x + box.width / 2 - size.width / 2;
  const centredY = box.y + box.height / 2 - size.height / 2;
  switch (slot) {
    case 'top-left':
      return { x: left, y: top };
    case 'top-right':
      return { x: right, y: top };
    case 'bottom-right':
      return { x: right, y: bottom };
    case 'bottom-left':
      return { x: left, y: bottom };
    case 'top':
      return { x: centredX, y: top };
    case 'right':
      return { x: right, y: centredY };
    case 'bottom':
      return { x: centredX, y: bottom };
    case 'left':
      return { x: left, y: centredY };
  }
};

/**
 * Plain text at a computed position. Nothing here is bound, grouped or rotated:
 * a label stays standalone text the participant can still move on its own.
 */
const textSkeleton = (
  text: string,
  box: BBox,
  fontSize: number,
  strokeColor: string,
  data: unknown,
): Record<string, unknown> => ({
  id: agentElementId(),
  type: 'text',
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
  text,
  fontSize,
  fontFamily: AGENT_FONT_FAMILY,
  strokeColor,
  textAlign: 'left',
  verticalAlign: 'top',
  customData: data,
});

/**
 * One label per slot, at the named vertices of the geometry the shape finally
 * landed on.
 */
const vertexLabelSkeletons = (
  slots: readonly VertexSlot[],
  labels: readonly string[],
  geometry: BBox,
  strokeColor: string,
  data: unknown,
  frame: BBox,
): { skeletons: Record<string, unknown>[]; boxes: BBox[] } => {
  const skeletons: Record<string, unknown>[] = [];
  const boxes: BBox[] = [];
  slots.forEach((slot, index) => {
    const text = labels[index];
    if (!text) {
      return;
    }
    const size = measureText(text, LABEL_FONT_SIZE, VERTEX_LABEL_MIN_WIDTH);
    const placed = clampToA4Bounds(vertexLabelPosition(slot, geometry, size), size, frame);
    const box = { ...placed, width: size.width, height: size.height };
    boxes.push(box);
    skeletons.push(textSkeleton(text, box, LABEL_FONT_SIZE, strokeColor, data));
  });
  return { skeletons, boxes };
};

/**
 * Vertex labels of a polygon. Each one is pushed outwards from the polygon's
 * centroid through its own final vertex, so the text clears the outline on any
 * figure; the box is its measured size plus the usual gap off the vertex.
 */
const outwardVertexLabelSkeletons = (
  points: readonly [number, number][],
  labels: readonly string[],
  geometry: BBox,
  strokeColor: string,
  data: unknown,
  frame: BBox,
): { skeletons: Record<string, unknown>[]; boxes: BBox[] } => {
  const skeletons: Record<string, unknown>[] = [];
  const boxes: BBox[] = [];
  const centre = points
    .slice(0, labels.length)
    .reduce((sum, [x, y]) => ({ x: sum.x + x / labels.length, y: sum.y + y / labels.length }), {
      x: 0,
      y: 0,
    });

  labels.forEach((text, index) => {
    if (!text) {
      return;
    }
    const [pointX, pointY] = points[index];
    const out = { x: pointX - centre.x, y: pointY - centre.y };
    // A vertex sitting on the centroid has no direction; straight up is still out.
    const length = Math.hypot(out.x, out.y) || 1;
    const size = measureText(text, LABEL_FONT_SIZE, VERTEX_LABEL_MIN_WIDTH);
    const middle = {
      x: geometry.x + pointX + (out.x / length) * (VERTEX_LABEL_GAP + size.width / 2),
      y: geometry.y + pointY + (out.y / length) * (VERTEX_LABEL_GAP + size.height / 2),
    };
    const placed = clampToA4Bounds(
      { x: middle.x - size.width / 2, y: middle.y - size.height / 2 },
      size,
      frame,
    );
    const box = { ...placed, width: size.width, height: size.height };
    boxes.push(box);
    skeletons.push(textSkeleton(text, box, LABEL_FONT_SIZE, strokeColor, data));
  });
  return { skeletons, boxes };
};

/**
 * Vertex labels of one shape, read off the geometry it finally landed on. Only
 * the polygons use their own vertices; the older slot shapes are untouched.
 */
const shapeVertexLabels = (
  shape: ShapeInput,
  polygon: readonly [number, number][] | null,
  geometry: BBox,
  strokeColor: string,
  data: unknown,
  frame: BBox,
): { skeletons: Record<string, unknown>[]; boxes: BBox[] } | null => {
  if (!shape.vertexLabels) {
    return null;
  }
  const slots = vertexSlots(shape.type);
  if (slots) {
    return vertexLabelSkeletons(slots, shape.vertexLabels, geometry, strokeColor, data, frame);
  }
  return polygon
    ? outwardVertexLabelSkeletons(polygon, shape.vertexLabels, geometry, strokeColor, data, frame)
    : null;
};

/** One native stroke of an angle, with sharp joins and its own bounds. */
const angleStrokeSkeleton = (
  stroke: AngleStroke,
  strokeWidth: number,
  strokeColor: string,
  data: unknown,
): Record<string, unknown> => ({
  id: agentElementId(),
  type: 'line',
  x: stroke.x,
  y: stroke.y,
  width: stroke.width,
  height: stroke.height,
  points: stroke.points,
  strokeColor,
  strokeWidth,
  roundness: null,
  customData: data,
});

/** A label pushed out of the geometry it names, centred on its own anchor. */
const angleLabelSkeleton = (
  text: string,
  anchor: AngleLabelAnchor,
  strokeColor: string,
  data: unknown,
  frame: BBox,
): { skeleton: Record<string, unknown>; box: BBox } => {
  const size = measureText(text, LABEL_FONT_SIZE, VERTEX_LABEL_MIN_WIDTH);
  const clearance = VERTEX_LABEL_GAP + anchor.clear;
  const middle = {
    x: anchor.at[0] + anchor.dir[0] * (clearance + size.width / 2),
    y: anchor.at[1] + anchor.dir[1] * (clearance + size.height / 2),
  };
  const placed = clampToA4Bounds(
    { x: middle.x - size.width / 2, y: middle.y - size.height / 2 },
    size,
    frame,
  );
  const box = { ...placed, width: size.width, height: size.height };
  return { skeleton: textSkeleton(text, box, LABEL_FONT_SIZE, strokeColor, data), box };
};

/**
 * An angle is one figure of native parts: two sharp sides sharing B, an arc
 * between them (a square marker at 90°), the θ text just past the arc, and one
 * label per named vertex. Only the outer square is a collision box.
 */
const angleSkeletons = (
  shape: ShapeInput,
  angle: NonNullable<ShapeInput['angle']>,
  geometry: BBox,
  strokeColor: string,
  data: unknown,
  frame: BBox,
): { skeletons: Record<string, unknown>[]; boxes: BBox[] } => {
  const figure = angleFigure(geometry, angle.degrees, angle.orientation);
  const skeletons = [angleStrokeSkeleton(figure.sides, shape.strokeWidth, strokeColor, data)];
  for (const extra of [figure.arc, figure.marker]) {
    if (extra) {
      skeletons.push(angleStrokeSkeleton(extra, shape.strokeWidth, strokeColor, data));
    }
  }

  // θ sits inside the sector, so it belongs to the outer geometry instead of a
  // reserved box; A, B and C sit outside it and block the shapes after them.
  if (shape.label) {
    skeletons.push(
      angleLabelSkeleton(shape.label, figure.theta, strokeColor, data, frame).skeleton,
    );
  }
  const anchors = [figure.a, figure.b, figure.c];
  const boxes: BBox[] = [];
  for (const [index, text] of (shape.vertexLabels ?? []).entries()) {
    if (!text) {
      continue;
    }
    const label = angleLabelSkeleton(text, anchors[index], strokeColor, data, frame);
    boxes.push(label.box);
    skeletons.push(label.skeleton);
  }
  return { skeletons, boxes };
};

/**
 * Excalidraw has no triangle, so it is drawn as a closed three-point line:
 * apex at top-centre, then bottom-right, bottom-left and back to the apex.
 */
const trianglePoints = (box: BBox): [number, number][] => {
  const right = Math.round(box.width);
  const bottom = Math.round(box.height);
  const apex: [number, number] = [Math.round(right / 2), 0];
  return [apex, [right, bottom], [0, bottom], apex];
};

/** A polygon is closed by repeating its first point, which is what Excalidraw expects. */
const closePolygon = (points: [number, number][]): [number, number][] => [...points, points[0]];

/** Right angle at the bottom-left vertex: top-left, bottom-right, bottom-left. */
const rightTrianglePoints = (box: BBox): [number, number][] => {
  const right = Math.round(box.width);
  const bottom = Math.round(box.height);
  return closePolygon([
    [0, 0],
    [right, bottom],
    [0, bottom],
  ]);
};

const scaleneTrianglePoints = (box: BBox): [number, number][] => {
  const right = Math.round(box.width);
  const bottom = Math.round(box.height);
  return closePolygon([
    [Math.round(right * SCALENE_APEX_RATIO), 0],
    [right, bottom],
    [0, bottom],
  ]);
};

/** Both horizontal edges keep the same length, so the slant stays parallel. */
const parallelogramPoints = (box: BBox): [number, number][] => {
  const right = Math.round(box.width);
  const bottom = Math.round(box.height);
  const slant = Math.round(right * PARALLELOGRAM_SLANT_RATIO);
  return closePolygon([
    [slant, 0],
    [right, 0],
    [right - slant, bottom],
    [0, bottom],
  ]);
};

/** The shorter base sits on top, centred, with both legs sloping outwards. */
const trapeziumPoints = (box: BBox): [number, number][] => {
  const right = Math.round(box.width);
  const bottom = Math.round(box.height);
  const inset = Math.round(right * TRAPEZIUM_TOP_INSET_RATIO);
  return closePolygon([
    [inset, 0],
    [right - inset, 0],
    [right, bottom],
    [0, bottom],
  ]);
};

/** `sides` vertices clockwise from the top, on one circumradius inside the square box. */
const regularPolygonPoints = (box: BBox, sides: number): [number, number][] => {
  // The box is one diameter wide, so a single radius fits both axes.
  const width = Math.round(box.width);
  const height = Math.round(box.height);
  const radius = Math.min(width, height) / 2;
  const centre = { x: width / 2, y: height / 2 };
  const points = Array.from({ length: sides }, (_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / sides;
    return [
      Math.round(centre.x + radius * Math.cos(angle)),
      Math.round(centre.y + radius * Math.sin(angle)),
    ] as [number, number];
  });
  return closePolygon(points);
};

/** Explicit vertices of a polygon shape, or null for the primitive shapes. */
const polygonPoints = (type: ShapeType, box: BBox, sides?: number): [number, number][] | null => {
  switch (type) {
    case 'triangle':
      return trianglePoints(box);
    case 'right_triangle':
      return rightTrianglePoints(box);
    case 'scalene_triangle':
      return scaleneTrianglePoints(box);
    case 'parallelogram':
      return parallelogramPoints(box);
    case 'trapezium':
      return trapeziumPoints(box);
    case 'regular_polygon':
      return regularPolygonPoints(box, sides ?? MIN_POLYGON_SIDES);
    default:
      return null;
  }
};

/** A label forced into a shape it does not fit in shrinks instead of spilling. */
const labelFontSizeFor = (shape: { width: number; height: number }, label: string): number => {
  const natural = measureText(label, LABEL_FONT_SIZE);
  const fit = Math.min(
    1,
    (shape.width - LABEL_MARGIN) / Math.max(natural.width, 1),
    (shape.height - LABEL_MARGIN) / Math.max(natural.height, 1),
  );
  return Math.max(MIN_LABEL_FONT_SIZE, Math.round(LABEL_FONT_SIZE * Math.max(0.5, fit)));
};

const bboxOf = (board: BoardContext, id?: string): BBox | null => {
  if (!id) {
    return null;
  }
  const found = board.elements.find((element) => element.id === id);
  return found ? toBBox(found) : null;
};

const centerOf = (box: BBox) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/** A bound arrow/line runs from the centre of one element to the centre of the other. */
const boundConnector = (start: BBox, end: BBox) => {
  const from = centerOf(start);
  const to = centerOf(end);
  const origin = { x: Math.round(from.x), y: Math.round(from.y) };
  return {
    origin,
    delta: { width: Math.round(to.x) - origin.x, height: Math.round(to.y) - origin.y },
  };
};

/**
 * Requested size before anything has to fit it: a circle, a regular polygon and
 * an angle keep one diameter, which is their width, else their height, else the
 * default, so their geometry can never be stretched.
 */
const requestedSize = (shape: ShapeInput): Size => {
  if (keepsSquare(shape.type)) {
    const diameter = shape.width ?? shape.height ?? DEFAULT_WIDTH;
    return { width: diameter, height: diameter };
  }
  return { width: shape.width ?? DEFAULT_WIDTH, height: shape.height ?? DEFAULT_HEIGHT };
};

/**
 * Size a plain shape draws at: its requested geometry grown for its label,
 * shrunk into its anchor and then into the A4 pages. A line or an arrow keeps a
 * signed, rounded delta, because that decides where its stroke starts.
 */
const plainShapeSize = (
  shape: ShapeInput,
  layout: LayoutMode,
  anchor: BBox | null,
  frame: BBox,
): { size: Size; delta?: Size } => {
  if (isLinearShape(shape)) {
    const fitted = fitToA4Bounds(
      { width: shape.width ?? DEFAULT_WIDTH, height: shape.height ?? DEFAULT_HEIGHT },
      frame,
    );
    const delta = { width: Math.round(fitted.width), height: Math.round(fitted.height) };
    return { size: { width: Math.abs(delta.width), height: Math.abs(delta.height) }, delta };
  }
  const label = shape.label ? labelBox(shape.label) : null;
  const requested = requestedSize(shape);
  const width = Math.max(requested.width, label?.width ?? 0);
  const height = Math.max(requested.height, label?.height ?? 0);
  // A circle, a regular polygon and an angle keep one diameter, so neither a
  // label nor a fit can stretch them.
  const diameter = Math.max(width, height);
  return {
    size: fitToA4Bounds(
      fitInside(
        keepsSquare(shape.type) ? { width: diameter, height: diameter } : { width, height },
        layout,
        anchor,
      ),
      frame,
    ),
  };
};

/** The non-negative box around a signed delta drawn from `start`. */
const deltaBox = (start: { x: number; y: number }, delta: Size): BBox => ({
  x: Math.min(start.x, start.x + delta.width),
  y: Math.min(start.y, start.y + delta.height),
  width: Math.abs(delta.width),
  height: Math.abs(delta.height),
});

/**
 * The two points of a line or arrow, relative to its box. The signed delta
 * decides where the stroke starts, so a negative width draws right-to-left and
 * the points always span exactly the element's own bounds.
 */
const linearPoints = (box: BBox, delta: Size): [number, number][] => {
  const fromX = delta.width < 0 ? box.width : 0;
  const fromY = delta.height < 0 ? box.height : 0;
  return [
    [fromX, fromY],
    [fromX + delta.width, fromY + delta.height],
  ];
};

/** An underline is a flat line right under the word it marks. */
const underlineGeometry = (box: BBox) => ({
  x: Math.round(box.x),
  y: Math.round(box.y + box.height + UNDERLINE_GAP),
  width: Math.max(12, Math.round(box.width)),
  height: 0,
});

/** A mark on one word stays tight, or it would read as marking the line. */
const wordMarkGeometry = (box: BBox, padding: number) => ({
  x: Math.round(box.x - padding),
  y: Math.round(box.y - padding),
  width: Math.round(box.width + padding * 2),
  height: Math.round(box.height + padding * 2),
});

/** A circle stays round: the short side grows to the long one about the centre. */
const roundToSquare = (box: BBox): BBox => {
  const side = Math.max(box.width, box.height);
  return {
    x: Math.round(box.x - (side - box.width) / 2),
    y: Math.round(box.y - (side - box.height) / 2),
    width: side,
    height: side,
  };
};

/** A line aimed at a whole element underlines it along its bottom edge. */
const bottomEdgeGeometry = (box: BBox) => ({
  x: Math.round(box.x),
  y: Math.round(box.y + box.height + UNDERLINE_GAP * 2),
  width: Math.round(box.width),
  height: 0,
});

/**
 * `whiteboard_draw_shapes`: geometric shapes with bound labels, including
 * "wrap this existing element" so the agent can circle participant work
 * without guessing coordinates.
 */
export const executeWhiteboardDrawShapesTool = async (
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const parsed = readShapes(args.shapes);
  if ('error' in parsed) {
    return invalid(parsed.error);
  }
  const shapes = parsed.shapes;

  // The model may set layout/anchor for the whole call or for one shape.
  const topLayout = args.layout ?? args.placement;
  const topAnchorId = asString(args.anchor_element_id);
  const topSecondAnchorId = asString(args.second_anchor_element_id);
  const rawLayoutOf = (shape: ShapeInput) => shape.layout ?? topLayout;
  // A between placement is one figure in one measured gap, so it never shares a
  // call with other shapes and never carries wrapper/connector arguments.
  const betweenShapes = shapes.filter((shape) => isBetweenLayout(rawLayoutOf(shape)));
  if (betweenShapes.length > 0) {
    if (shapes.length > 1) {
      return invalid(
        'layout="between_elements" draws one shape per call: pass exactly one shape in shapes.',
      );
    }
    const conflict = betweenConflictError(betweenShapes[0]);
    if (conflict) {
      return invalid(conflict);
    }
  }

  const lookup = await ensureBoardOpen({ requireLock: true });
  if ('error' in lookup) {
    return invalid(lookup.error);
  }
  const context = lookup.board;

  const data = asCustomData(agentCustomData(TOOL_NAME));
  // An anchor group centred on the page is moved to the edge when the shape
  // needs the room beside it, so the mark sits next to it, not below it. A
  // between shape names both of its groups itself, so a contradictory
  // call-level layout must never move an unrelated anchor in that call.
  const shift =
    betweenShapes.length > 0
      ? null
      : rebalanceAnchorForSideBySide(context, readLayout(topLayout), topAnchorId, MIN_SIDE_STRIP);
  const board: BoardContext = shift ? { ...context, elements: shift.elements } : context;
  const byId = new Map(board.elements.map((element) => [element.id, element]));
  const skeletons: unknown[] = [];
  const placedBoxes: BBox[] = [];
  // Footprint of the shape this call drew last: what a following relative
  // shape anchors to, labels included.
  let previousBox: BBox | null = null;
  // A between shape is re-checked after conversion, so a measured size that no
  // longer fits the gap is refused instead of committed.
  let betweenCheck: {
    section: BBox;
    first: BBox;
    second: BBox;
    blockers: readonly BBox[];
  } | null = null;
  // A shape anchored to one element of a batch is measured against that element,
  // everything else against the whole batch: the scene boxes are cached per
  // anchor, and the shapes placed by this call block their own successors.
  const sceneBoxCache = new Map<string, readonly BBox[]>();
  const sceneBoxesFor = (layout: LayoutMode, rawAnchorId?: string): readonly BBox[] => {
    const anchorId = anchoredElementId(layout, rawAnchorId);
    const key = anchorId ?? '';
    const cached = sceneBoxCache.get(key);
    if (cached) {
      return cached;
    }
    const boxes = sceneBoxes(board.elements, anchorId);
    sceneBoxCache.set(key, boxes);
    return boxes;
  };
  const boxesFor = (layout: LayoutMode, rawAnchorId?: string): BBox[] => [
    ...sceneBoxesFor(layout, rawAnchorId),
    ...placedBoxes,
  ];
  // Only a single container shape, optionally with its bound label, is one a
  // drawing may overlap on purpose; a union of grouped shapes is not.
  const containerBoxes = sceneContainerBoxes(board.elements);
  // Shapes this call has already drawn are one figure, so an explicit x/y is
  // only pushed aside by what was on the board before the call.
  const explicitOptions = (layout: LayoutMode, anchorId?: string) => ({
    centered: true,
    explicitBoxes: sceneBoxesFor(layout, anchorId),
    containerBoxes,
  });

  /**
   * Where an explicitly positioned shape asked to sit, before anything is
   * pushed aside: wrapped, marked and bound shapes follow their target instead.
   */
  const explicitRequest = (shape: ShapeInput, index: number) => {
    if (isBetweenLayout(rawLayoutOf(shape)) || readLayout(rawLayoutOf(shape)) !== 'free_space') {
      return null;
    }
    if (shape.x === undefined || shape.y === undefined || shape.targetElementId) {
      return null;
    }
    const start = bboxOf(board, shape.startElementId);
    const end = bboxOf(board, shape.endElementId);
    if (isLinearShape(shape) && start && end) {
      return null;
    }
    const plain = plainShapeSize(shape, 'free_space', null, context.frame);
    // A line's x/y is the start of its stroke, so a negative delta moves its box
    // behind that start; the placement rounds both coordinates.
    const delta = plain.delta;
    return {
      index,
      box: {
        x: Math.round(shape.x + (delta ? Math.min(delta.width, 0) : 0)),
        y: Math.round(shape.y + (delta ? Math.min(delta.height, 0) : 0)),
        width: plain.size.width,
        height: plain.size.height,
      },
    };
  };

  // The explicit shapes of one call are one figure: their avoidance is resolved
  // once, for the whole figure, so they move by one common delta and keep the
  // offsets they were asked for. Without this every member finds the same free
  // slot on its own and the figure collapses into one stacked pile. A member's
  // box never becomes a collision box for the other members, because an
  // explicit x/y inside the figure is a deliberate offset, not a collision.
  const figure = shapes.flatMap((shape, index) => {
    const request = explicitRequest(shape, index);
    return request ? [request] : [];
  });
  const figureDelta = resolveFigureDelta(
    sceneBoxesFor('free_space'),
    context.frame,
    figure.map((member) => member.box),
    containerBoxes,
  );
  if (figureDelta && 'blocked' in figureDelta) {
    return invalid(FIGURE_NO_ROOM);
  }
  const figurePositions = figureDelta
    ? new Map(figure.map((member) => [member.index, member.box]))
    : null;

  for (const [index, shape] of shapes.entries()) {
    const start = bboxOf(board, shape.startElementId);
    const end = bboxOf(board, shape.endElementId);
    const between = isBetweenLayout(rawLayoutOf(shape));
    const layout = readLayout(rawLayoutOf(shape));
    const anchorId = shape.anchorElementId ?? topAnchorId;
    // Inside one call "last" means the shape just drawn, then the board's newest group.
    const anchor =
      sameCallAnchorBox(layout, anchorId, previousBox) ??
      findAnchorBox(board.elements, anchorId, layout);
    // An explicitly named anchor that is not on the page is a real error: falling
    // back to free space would silently draw the shape somewhere else. An
    // omitted or "last" anchor still follows the group drawn most recently.
    if (!between && !anchor && ANCHORED_LAYOUTS.includes(layout) && isExplicitAnchorId(anchorId)) {
      return invalid(
        `anchor_element_id "${anchorId}" was not found on this page; call whiteboard_capture_snapshot with scope="full_canvas" to read the element ids.`,
      );
    }
    const linear = isLinearShape(shape) && start && end ? boundConnector(start, end) : null;
    const targetElement = shape.targetElementId ? byId.get(shape.targetElementId) : undefined;
    const target = targetElement ? toBBox(targetElement) : null;
    // A word inside the target is located from the scene metadata, so the mark
    // lands on the mistake instead of on a guessed coordinate.
    const wordBox =
      targetElement && shape.targetText && !linear
        ? findWordBoxInElement(targetElement, byId, shape.targetText)
        : null;
    // A member of this call's explicit figure moves with the whole figure, so
    // its offsets to the other members survive the move.
    const member = figurePositions?.get(index);
    const place = (size: Size, rawX?: number, rawY?: number) => {
      if (member && figureDelta) {
        return { x: member.x + figureDelta.delta.x, y: member.y + figureDelta.delta.y };
      }
      return resolveExplicitOrFreePlacement(
        boxesFor(layout, anchorId),
        context.frame,
        size,
        rawX,
        rawY,
        layout,
        anchor,
        explicitOptions(layout, anchorId),
      );
    };

    let geometry: BBox;
    // Signed direction of an arrow/line: which corner of the box the stroke starts at.
    let delta: Size | undefined;
    if (between) {
      // Both anchors are resolved against the live scene as whole groups, and the
      // shape is centred in the real gap between them: never resized, never slid
      // to another place, and never repaired by the collision search.
      const anchors = resolveBetweenAnchors(
        board.elements,
        shape.anchorElementId ?? topAnchorId,
        shape.secondAnchorElementId ?? topSecondAnchorId,
      );
      if ('error' in anchors) {
        return invalid(anchors.error);
      }
      const firstBox = unionBBox(anchors.first.map(toBBox));
      const secondBox = unionBBox(anchors.second.map(toBBox));
      const section = betweenAnchorsSection(context.frame, firstBox, secondBox);
      if ('error' in section) {
        return invalid(section.error);
      }
      const anchorIds = new Set([...anchors.first, ...anchors.second].map((element) => element.id));
      const blockers = sceneGroups(board.elements)
        .filter((group) => !group.elements.some((element) => anchorIds.has(element.id)))
        .map((group) => group.box);
      const plain = plainShapeSize(shape, layout, null, context.frame);
      const placed = betweenElementsPlacement(
        firstBox,
        secondBox,
        plain.size,
        blockers,
        section.bounds,
      );
      if ('error' in placed) {
        return invalid(placed.error);
      }
      delta = plain.delta;
      geometry = { x: placed.x, y: placed.y, width: plain.size.width, height: plain.size.height };
      betweenCheck = { section: section.bounds, first: firstBox, second: secondBox, blockers };
    } else if (wordBox) {
      if (isLinearShape(shape)) {
        geometry = underlineGeometry(wordBox);
      } else {
        const mark = wordMarkGeometry(wordBox, Math.min(shape.padding, MAX_WORD_PADDING));
        geometry = keepsSquare(shape.type) ? roundToSquare(mark) : mark;
      }
    } else if (target && !linear && shape.type === 'line') {
      // A line aimed at an element underlines that element.
      geometry = bottomEdgeGeometry(target);
    } else if (target && !linear && layout === 'inside_element') {
      // Inside the element on purpose (a sun in the participant's circle), so
      // the shape is fitted and centred there instead of wrapped around it.
      const size = fitInside(requestedSize(shape), layout, target);
      const placed = clampToA4Bounds(insideBox(target, size), size, context.frame);
      geometry = { x: placed.x, y: placed.y, width: size.width, height: size.height };
    } else if (target && !linear) {
      // Wrapping an existing element ignores x/y/width/height on purpose: the
      // annotation has to land on the element, not where the model guessed.
      const padding = shape.padding;
      const wrap = {
        x: Math.round(target.x - padding),
        y: Math.round(target.y - padding),
        width: Math.round(target.width + padding * 2),
        height: Math.round(target.height + padding * 2),
      };
      // A circle, regular polygon or angle around a non-square element grows to
      // one square, so it stays round, equal-sided and at its real angle.
      geometry = keepsSquare(shape.type) ? roundToSquare(wrap) : wrap;
    } else if (linear) {
      // A connector joins the elements it was pointed at, so it is never moved
      // or resized: that would pull it off them.
      delta = linear.delta;
      geometry = deltaBox(linear.origin, delta);
    } else if (isLinearShape(shape)) {
      // A free arrow/line: width and height are signed deltas, so a negative
      // width draws right-to-left and a zero height keeps the stroke flat.
      const plain = plainShapeSize(shape, 'free_space', null, context.frame);
      const signed = plain.delta ?? { width: 0, height: 0 };
      delta = signed;
      const size = plain.size;
      // x/y is where the stroke starts, so a negative delta moves the box behind
      // that start instead of pushing the start to the far corner.
      const startX = shape.x === undefined ? undefined : shape.x + Math.min(signed.width, 0);
      const startY = shape.y === undefined ? undefined : shape.y + Math.min(signed.height, 0);
      const position = place(size, startX, startY);
      geometry = { x: position.x, y: position.y, width: size.width, height: size.height };
    } else {
      const size = plainShapeSize(shape, layout, anchor, context.frame).size;
      const position = place(size, shape.x, shape.y);
      geometry = { x: position.x, y: position.y, width: size.width, height: size.height };
    }

    placedBoxes.push({ ...geometry });

    // A mark on the participant's element must never use their own colour.
    const strokeColor = resolveContrastingStrokeColor(
      shape.rawStrokeColor,
      targetElement?.strokeColor,
    );

    // An angle is several native parts of one figure, so its own parts are never
    // collision boxes for each other and it still lands in one batch.
    if (shape.angle) {
      const parts = angleSkeletons(shape, shape.angle, geometry, strokeColor, data, context.frame);
      skeletons.push(...parts.skeletons);
      placedBoxes.push(...parts.boxes);
      previousBox = unionBBox([geometry, ...parts.boxes]);
      continue;
    }

    const polygon = polygonPoints(shape.type, geometry, shape.sides);
    const skeleton: Record<string, unknown> = {
      id: agentElementId(),
      // A polygon is a closed, filled line and a circle a round ellipse: every
      // figure stays native and editable like any other element.
      type: polygon ? 'line' : isRoundShape(shape.type) ? 'ellipse' : shape.type,
      x: geometry.x,
      y: geometry.y,
      width: geometry.width,
      height: geometry.height,
      strokeColor,
      strokeWidth: shape.strokeWidth,
      customData: data,
    };
    if (polygon) {
      skeleton.points = polygon;
      skeleton.polygon = true;
    } else if (isLinearShape(shape)) {
      // Explicit native points: without them Excalidraw substitutes its 100px
      // diagonal, which would turn a flat or reversed line into a guess.
      skeleton.points = linearPoints(geometry, delta ?? geometry);
    }

    if (
      shape.type === 'rectangle' ||
      shape.type === 'ellipse' ||
      shape.type === 'circle' ||
      shape.type === 'diamond' ||
      polygon
    ) {
      skeleton.backgroundColor = shape.backgroundColor;
      skeleton.fillStyle = shape.fillStyle;
    }
    if (shape.label && !polygon) {
      // An arrow's label sits along the line, not inside a box.
      skeleton.label = {
        text: shape.label,
        fontSize: isLinearShape(shape) ? LABEL_FONT_SIZE : labelFontSizeFor(geometry, shape.label),
        fontFamily: AGENT_FONT_FAMILY,
      };
    }
    if (start) {
      skeleton.start = { id: shape.startElementId };
    }
    if (end) {
      skeleton.end = { id: shape.endElementId };
    }

    skeletons.push(skeleton);

    if (polygon && shape.label) {
      // Bound text on a line follows its path, so a polygon's centred label is
      // plain text placed in the middle of the shape instead.
      const fontSize = labelFontSizeFor(geometry, shape.label);
      const size = measureText(shape.label, fontSize);
      const placed = insideBox(geometry, size);
      skeletons.push(
        textSkeleton(
          shape.label,
          { ...placed, width: size.width, height: size.height },
          fontSize,
          strokeColor,
          data,
        ),
      );
    }

    // The vertices are read off the geometry this shape finally landed on, so
    // automatic, explicit, anchored and wrapped placement all label the same.
    const vertices = shapeVertexLabels(shape, polygon, geometry, strokeColor, data, context.frame);
    if (vertices) {
      skeletons.push(...vertices.skeletons);
      // Later shapes in this call must not be dropped over a vertex label.
      placedBoxes.push(...vertices.boxes);
    }
    previousBox = unionBBox([geometry, ...(vertices?.boxes ?? [])]);
  }

  const elements: ExcalidrawElement[] = await toExcalidrawElements(skeletons, TOOL_NAME);
  if (betweenCheck && elements.length > 0) {
    // The converted element carries the size Excalidraw measured, so the gap is
    // validated once more against what would really be committed.
    const drawn = unionBBox(elements.map(toBBox));
    const fits =
      boxInsideBounds(drawn, betweenCheck.section) &&
      !overlaps(drawn, betweenCheck.first, 0) &&
      !overlaps(drawn, betweenCheck.second, 0) &&
      !betweenCheck.blockers.some((box) => overlaps(drawn, box, 0));
    if (!fits) {
      return invalid(
        'That shape no longer fits the gap between those two anchors at its measured size, labels included: ' +
          'use a smaller size, shorter labels, or move the anchors further apart.',
      );
    }
  }
  const changed = [...elements, ...(shift?.changes ?? [])];
  if (!commitAgentElements(context, changed, { toolName: TOOL_NAME })) {
    return invalid('The whiteboard refused the write.');
  }

  return drawnResult(elements, context.frame);
};
