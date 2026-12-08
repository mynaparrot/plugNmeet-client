import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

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
  MIN_SIDE_STRIP,
  anchoredElementId,
  clampToA4Bounds,
  findAnchorBox,
  fitInside,
  insideBox,
  readLayout,
  resolveExplicitOrFreePlacement,
  sceneBoxes,
  toBBox,
  type BBox,
  type LayoutMode,
} from '../layoutEngine';
import { findWordBoxInElement } from '../sceneGraph';

const TOOL_NAME = 'whiteboard_draw_shapes';
/** A word mark hugs the word, so the padding never inflates it into a paragraph. */
const MAX_WORD_PADDING = 6;
/** Gap between a word's baseline and the underline drawn under it. */
const UNDERLINE_GAP = 2;

const SHAPE_TYPES = ['rectangle', 'ellipse', 'diamond', 'arrow', 'line'] as const;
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

type VertexSlot = (typeof RECTANGLE_VERTEX_SLOTS)[number] | (typeof DIAMOND_VERTEX_SLOTS)[number];

type ShapeType = (typeof SHAPE_TYPES)[number];

type ShapeInput = {
  type: ShapeType;
  label?: string;
  /** Four vertex labels in the shape's own order; `''` skips a slot. */
  vertexLabels?: string[];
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
  return null;
};

/**
 * One label per slot, padding and truncating whatever the provider sent. A
 * malformed entry (a number, an object) is an empty slot, never a failure, and
 * all-empty labels are dropped so the shape stays a plain shape.
 */
const readVertexLabels = (
  raw: unknown,
  slots: readonly VertexSlot[] | null,
): string[] | undefined => {
  if (!slots || !Array.isArray(raw)) {
    return undefined;
  }
  const labels = slots.map((_, index) => {
    const entry = raw[index];
    const text = typeof entry === 'string' ? entry.trim() : '';
    return text ? formatWhiteboardText(text) : '';
  });
  return labels.some(Boolean) ? labels : undefined;
};

const readShapes = (raw: unknown): ShapeInput[] | null => {
  if (!Array.isArray(raw) || raw.length === 0) {
    return null;
  }

  const shapes: ShapeInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const record = entry as Record<string, unknown>;
    const type = (SHAPE_TYPES as readonly string[]).includes(String(record.type))
      ? (record.type as ShapeType)
      : 'rectangle';
    const strokeWidth = asNumber(record.stroke_width);
    const padding = asNumber(record.padding);
    const label = asString(record.label);

    shapes.push({
      type,
      label: label ? formatWhiteboardText(label) : undefined,
      vertexLabels: readVertexLabels(record.vertex_labels, vertexSlots(type)),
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
    });
  }

  return shapes.length > 0 ? shapes : null;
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
 * Plain text at the named vertices of a shape, derived from the geometry the
 * shape finally landed on. Nothing here is bound, grouped or rotated: a vertex
 * label is standalone text the participant can still move on its own.
 */
const vertexLabelSkeletons = (
  slots: readonly VertexSlot[],
  labels: readonly string[],
  geometry: { x: number; y: number; width: number; height: number },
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
    boxes.push({ ...placed, width: size.width, height: size.height });
    skeletons.push({
      id: agentElementId(),
      type: 'text',
      x: placed.x,
      y: placed.y,
      width: size.width,
      height: size.height,
      text,
      fontSize: LABEL_FONT_SIZE,
      fontFamily: AGENT_FONT_FAMILY,
      strokeColor,
      textAlign: 'left',
      verticalAlign: 'top',
      customData: data,
    });
  });
  return { skeletons, boxes };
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

/** Arrow/line geometry from the two bound elements, else from the given box. */
const linearGeometry = (shape: ShapeInput, start: BBox | null, end: BBox | null) => {
  if (start && end) {
    const from = centerOf(start);
    const to = centerOf(end);
    return { x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y };
  }
  return null;
};

const isUnderline = (shape: ShapeInput) => shape.type === 'line' || shape.type === 'arrow';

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
  const shapes = readShapes(args.shapes);
  if (!shapes) {
    return invalid('shapes must be a non-empty array of { type } objects.');
  }

  const lookup = await ensureBoardOpen();
  if ('error' in lookup) {
    return invalid(lookup.error);
  }
  const context = lookup.board;

  const data = asCustomData(agentCustomData(TOOL_NAME));
  // The model may set layout/anchor for the whole call or for one shape.
  const topLayout = args.layout ?? args.placement;
  const topAnchorId = asString(args.anchor_element_id);
  // An anchor group centred on the page is moved to the edge when the shape
  // needs the room beside it, so the mark sits next to it, not below it.
  const shift = rebalanceAnchorForSideBySide(
    context,
    readLayout(topLayout),
    topAnchorId,
    MIN_SIDE_STRIP,
  );
  const board: BoardContext = shift ? { ...context, elements: shift.elements } : context;
  const byId = new Map(board.elements.map((element) => [element.id, element]));
  const skeletons: unknown[] = [];
  const placedBoxes: BBox[] = [];
  // A shape anchored to one element of a batch is measured against that element,
  // everything else against the whole batch: the scene boxes are cached per
  // anchor, and the shapes placed by this call block their own successors.
  const sceneBoxCache = new Map<string, readonly BBox[]>();
  const boxesFor = (layout: LayoutMode, rawAnchorId?: string): BBox[] => {
    const anchorId = anchoredElementId(layout, rawAnchorId);
    const key = anchorId ?? '';
    let boxes = sceneBoxCache.get(key);
    if (!boxes) {
      boxes = sceneBoxes(board.elements, anchorId);
      sceneBoxCache.set(key, boxes);
    }
    return [...boxes, ...placedBoxes];
  };

  for (const shape of shapes) {
    const start = bboxOf(board, shape.startElementId);
    const end = bboxOf(board, shape.endElementId);
    const layout = readLayout(shape.layout ?? topLayout);
    const anchorId = shape.anchorElementId ?? topAnchorId;
    const anchor = findAnchorBox(board.elements, anchorId, layout);
    const linear =
      shape.type === 'arrow' || shape.type === 'line' ? linearGeometry(shape, start, end) : null;
    const targetElement = shape.targetElementId ? byId.get(shape.targetElementId) : undefined;
    const target = targetElement ? toBBox(targetElement) : null;
    // A word inside the target is located from the scene metadata, so the mark
    // lands on the mistake instead of on a guessed coordinate.
    const wordBox =
      targetElement && shape.targetText && !linear
        ? findWordBoxInElement(targetElement, byId, shape.targetText)
        : null;

    let geometry: { x: number; y: number; width: number; height: number };
    if (wordBox) {
      geometry = isUnderline(shape)
        ? underlineGeometry(wordBox)
        : wordMarkGeometry(wordBox, Math.min(shape.padding, MAX_WORD_PADDING));
    } else if (target && !linear && shape.type === 'line') {
      // A line aimed at an element underlines that element.
      geometry = bottomEdgeGeometry(target);
    } else if (target && !linear && layout === 'inside_element') {
      // Inside the element on purpose (a sun in the participant's circle), so
      // the shape is fitted and centred there instead of wrapped around it.
      const size = fitInside(
        { width: shape.width ?? DEFAULT_WIDTH, height: shape.height ?? DEFAULT_HEIGHT },
        layout,
        target,
      );
      const placed = clampToA4Bounds(insideBox(target, size), size, context.frame);
      geometry = { x: placed.x, y: placed.y, width: size.width, height: size.height };
    } else if (target && !linear) {
      // Wrapping an existing element ignores x/y/width/height on purpose: the
      // annotation has to land on the element, not where the model guessed.
      const padding = shape.padding;
      geometry = {
        x: Math.round(target.x - padding),
        y: Math.round(target.y - padding),
        width: Math.round(target.width + padding * 2),
        height: Math.round(target.height + padding * 2),
      };
    } else if (linear) {
      geometry = {
        x: Math.round(linear.x),
        y: Math.round(linear.y),
        width: Math.round(linear.width),
        height: Math.round(linear.height),
      };
    } else {
      const label = shape.label ? labelBox(shape.label) : null;
      const size = fitInside(
        {
          width: Math.max(shape.width ?? DEFAULT_WIDTH, label?.width ?? 0),
          height: Math.max(shape.height ?? DEFAULT_HEIGHT, label?.height ?? 0),
        },
        layout,
        anchor,
      );
      const position = resolveExplicitOrFreePlacement(
        boxesFor(layout, anchorId),
        context.frame,
        size,
        shape.x,
        shape.y,
        layout,
        anchor,
        { centered: true },
      );
      geometry = { x: position.x, y: position.y, width: size.width, height: size.height };
    }

    placedBoxes.push({ ...geometry });

    // A mark on the participant's element must never use their own colour.
    const strokeColor = resolveContrastingStrokeColor(
      shape.rawStrokeColor,
      targetElement?.strokeColor,
    );
    const skeleton: Record<string, unknown> = {
      id: agentElementId(),
      type: shape.type,
      x: geometry.x,
      y: geometry.y,
      width: geometry.width,
      height: geometry.height,
      strokeColor,
      strokeWidth: shape.strokeWidth,
      customData: data,
    };

    if (shape.type === 'rectangle' || shape.type === 'ellipse' || shape.type === 'diamond') {
      skeleton.backgroundColor = shape.backgroundColor;
      skeleton.fillStyle = shape.fillStyle;
    }
    if (shape.label) {
      // An arrow's label sits along the line, not inside a box.
      skeleton.label = {
        text: shape.label,
        fontSize: isUnderline(shape) ? LABEL_FONT_SIZE : labelFontSizeFor(geometry, shape.label),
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

    const slots = vertexSlots(shape.type);
    if (slots && shape.vertexLabels) {
      // The vertices are read off the geometry this shape finally landed on, so
      // automatic, explicit, anchored and wrapped placement all label the same.
      const vertices = vertexLabelSkeletons(
        slots,
        shape.vertexLabels,
        geometry,
        strokeColor,
        data,
        context.frame,
      );
      skeletons.push(...vertices.skeletons);
      // Later shapes in this call must not be dropped over a vertex label.
      placedBoxes.push(...vertices.boxes);
    }
  }

  const elements: ExcalidrawElement[] = await toExcalidrawElements(skeletons, TOOL_NAME);
  const changed = [...elements, ...(shift?.changes ?? [])];
  if (!commitAgentElements(context, changed, { toolName: TOOL_NAME })) {
    return invalid('The whiteboard refused the write.');
  }

  return drawnResult(elements, context.frame);
};
