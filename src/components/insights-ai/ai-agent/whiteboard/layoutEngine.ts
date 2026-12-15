import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

import {
  DEFAULT_A4_MARGIN,
  DEFAULT_PAGE_ORIENTATION,
  VIRTUAL_WORKSPACE_HEIGHT,
  VIRTUAL_WORKSPACE_WIDTH,
} from '../../../whiteboard/export-pdf/types';
import { getPageSize } from '../../../whiteboard/export-pdf/utils';
import { A4_BOUNDARY_GUIDE_ID } from '../../../whiteboard/helpers/constants';

export type BBox = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };

/** Gap between two blocks, generous enough to read as separate sections. */
export const BLOCK_GAP = 48;
/** Inset from the A4 guide, so nothing sits on the red line. */
export const FRAME_PADDING = 40;
/** Narrowest strip a block still reads well in beside an anchor group. */
export const MIN_SIDE_STRIP = 260;
/** Offset of the right-hand column from the frame's left edge. */
export const RIGHT_COLUMN_X = 620;
/** The board scrolls down three printable A4 pages, never more. */
export const MAX_A4_PAGES = 3;
/** Breathing room between an anchor's edge and what is drawn inside it. */
export const INSIDE_PADDING = 16;
/** Smallest an element may shrink to when it has to fit inside an anchor. */
const MIN_FIT_SIZE = 24;

const round = (value: number) => Math.round(value);

/** Width the A4 guide leaves for content: 1120px for the standard 1200px page. */
export const maxA4ContentWidth = (frame: BBox): number =>
  Math.max(200, Math.round(frame.width - FRAME_PADDING * 2));

/** Height the A4 guide leaves for content: the three printable pages. */
const maxA4ContentHeight = (frame: BBox): number => maxFrameY(frame) - minFrameY(frame);

/**
 * The printable content box the tools place into and report back: one A4 width
 * and three A4 pages, inset from the guide. A position clamped into it is the
 * position a committed element is allowed to occupy.
 */
export const a4ContentBounds = (frame: BBox): BBox => ({
  x: round(frame.x + FRAME_PADDING),
  y: round(frame.y + FRAME_PADDING),
  width: maxA4ContentWidth(frame),
  height: maxA4ContentHeight(frame),
});

/**
 * Printable box of one A4 page section: one page tall, inset from the guide.
 * Drawing tools span all three pages via `a4ContentBounds`; a move stays inside
 * a single section, and this is the box it is allowed to occupy.
 */
export const a4SectionBounds = (frame: BBox, index: number): BBox => {
  const section = Math.min(Math.max(0, Math.trunc(index)), MAX_A4_PAGES - 1);
  const y = round(frame.y + section * frame.height + FRAME_PADDING);
  const bottom = round(frame.y + (section + 1) * frame.height - FRAME_PADDING);
  return {
    x: round(frame.x + FRAME_PADDING),
    y,
    width: maxA4ContentWidth(frame),
    height: Math.max(0, bottom - y),
  };
};

/** A4 section index holding a scene Y, clamped to the board's three pages. */
export const a4SectionIndexAtY = (frame: BBox, y: number): number =>
  Math.min(Math.max(0, Math.floor((y - frame.y) / frame.height)), MAX_A4_PAGES - 1);

/** The section a figure belongs to: the one holding its vertical centre. */
export const a4SectionIndexOfBox = (frame: BBox, box: BBox): number =>
  a4SectionIndexAtY(frame, box.y + box.height / 2);

/**
 * Union of the A4 sections a box currently covers. An already straddling or
 * oversized figure stays movable inside this union, so a move never has to
 * cross a section boundary it does not already cross.
 */
export const a4CoveredSectionBounds = (frame: BBox, box: BBox): BBox => {
  const first = a4SectionIndexAtY(frame, box.y);
  const last = a4SectionIndexAtY(frame, Math.max(box.y, box.y + box.height - 1));
  const sections: BBox[] = [];
  for (let index = first; index <= last; index++) {
    sections.push(a4SectionBounds(frame, index));
  }
  return unionBBox(sections);
};

/**
 * Shrinks an oversized block to the A4 content extents, keeping its ratio. A
 * signed delta keeps its sign, so a line still points the way it was asked to,
 * and a zero dimension stays zero: a flat line cannot grow a height.
 */
export const fitToA4Bounds = (size: Size, frame: BBox): Size => {
  const maxWidth = maxA4ContentWidth(frame);
  const maxHeight = maxA4ContentHeight(frame);
  const width = Math.abs(size.width);
  const height = Math.abs(size.height);
  const ratio = Math.min(
    width > maxWidth ? maxWidth / width : 1,
    height > maxHeight ? maxHeight / height : 1,
  );
  if (ratio >= 1) {
    return size;
  }
  return {
    width: Math.sign(size.width) * round(width * ratio),
    height: Math.sign(size.height) * round(height * ratio),
  };
};

const minFrameX = (frame: BBox) => round(frame.x + FRAME_PADDING);
const maxFrameX = (frame: BBox) => round(frame.x + frame.width - FRAME_PADDING);
const minFrameY = (frame: BBox) => round(frame.y + FRAME_PADDING);
const maxFrameY = (frame: BBox) => round(frame.y + frame.height * MAX_A4_PAGES - FRAME_PADDING);

/**
 * Keeps a placement inside the A4 width (one page wide, three pages tall).
 * Nothing the agent draws may ever cross the guide's right edge.
 */
export const clampToA4Bounds = (pos: { x: number; y: number }, size: Size, frame: BBox) => {
  const width = Math.min(size.width, maxA4ContentWidth(frame));
  const height = Math.min(size.height, maxFrameY(frame) - minFrameY(frame));
  const x = Math.min(Math.max(round(pos.x), minFrameX(frame)), maxFrameX(frame) - width);
  const y = Math.min(Math.max(round(pos.y), minFrameY(frame)), maxFrameY(frame) - height);
  return { x, y };
};

/**
 * The drawable A4 frame in scene coordinates. The boundary guide carries the
 * exact geometry, but it is presenter-only chrome, so a follower falls back to
 * the standard A4 frame.
 */
export const getBoardFrame = (elements: readonly ExcalidrawElement[]): BBox => {
  const guide = elements.find((el) => el.id === A4_BOUNDARY_GUIDE_ID && !el.isDeleted);
  if (guide) {
    return { x: guide.x, y: guide.y, width: guide.width, height: guide.height };
  }

  const page = getPageSize(DEFAULT_PAGE_ORIENTATION);
  const width = page.width - DEFAULT_A4_MARGIN;
  const height = page.height - DEFAULT_A4_MARGIN;
  return {
    x: (VIRTUAL_WORKSPACE_WIDTH - width) / 2,
    y: (VIRTUAL_WORKSPACE_HEIGHT - height) / 2,
    width,
    height,
  };
};

/** Arrows and lines carry signed dimensions, so the box is always normalized. */
export const toBBox = (element: ExcalidrawElement): BBox => {
  const width = Math.abs(element.width);
  const height = Math.abs(element.height);
  const x = element.width < 0 ? element.x + element.width : element.x;
  const y = element.height < 0 ? element.y + element.height : element.y;
  return { x, y, width, height };
};

export const unionBBox = (boxes: readonly BBox[]): BBox => {
  const minX = Math.min(...boxes.map((b) => b.x));
  const minY = Math.min(...boxes.map((b) => b.y));
  const maxX = Math.max(...boxes.map((b) => b.x + b.width));
  const maxY = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: round(minX), y: round(minY), width: round(maxX - minX), height: round(maxY - minY) };
};

/** Elements drawn as one stroke between two points bind the shapes they join. */
const LINEAR_TYPES: ReadonlySet<string> = new Set(['arrow', 'line']);

/** The agent batch an element was drawn in, when it carries one. */
export const batchIdOf = (element: ExcalidrawElement): string | null => {
  const batchId = (element.customData as { ai_agent?: { batchId?: unknown } } | undefined)?.ai_agent
    ?.batchId;
  return typeof batchId === 'string' && batchId ? batchId : null;
};

const groupIdsOf = (element: ExcalidrawElement): readonly string[] => {
  const groupIds = (element as { groupIds?: readonly string[] }).groupIds;
  return Array.isArray(groupIds) ? groupIds : [];
};

const containerIdOf = (element: ExcalidrawElement): string | null =>
  (element as { containerId?: string | null }).containerId ?? null;

/** Ids of the two elements a linear element is bound to. */
const bindingsOf = (element: ExcalidrawElement): string[] => {
  if (!LINEAR_TYPES.has(element.type)) {
    return [];
  }
  const start = (element as { startBinding?: { elementId?: string | null } | null }).startBinding;
  const end = (element as { endBinding?: { elementId?: string | null } | null }).endBinding;
  return [start?.elementId, end?.elementId].filter(
    (id): id is string => typeof id === 'string' && id.length > 0,
  );
};

/**
 * Connects the elements that belong together: one agent batch, one Excalidraw
 * group, a bound label and its container, or a shape and the arrow bound to it.
 * Returns one component per connected group, as indexes into `elements`.
 */
const connectedComponents = (elements: readonly ExcalidrawElement[]): number[][] => {
  const indexById = new Map(elements.map((element, index) => [element.id, index]));
  const parents = elements.map((_, index) => index);

  const find = (index: number): number => {
    let root = index;
    while (parents[root] !== root) {
      parents[root] = parents[parents[root]];
      root = parents[root];
    }
    return root;
  };

  const join = (a: number, b: number) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) {
      parents[rootB] = rootA;
    }
  };

  // A shared key (batch id, group id) connects every element carrying it.
  const firstWithKey = new Map<string, number>();
  const share = (index: number, key: string) => {
    const existing = firstWithKey.get(key);
    if (existing === undefined) {
      firstWithKey.set(key, index);
      return;
    }
    join(existing, index);
  };

  elements.forEach((element, index) => {
    const batchId = batchIdOf(element);
    if (batchId) {
      share(index, `batch:${batchId}`);
    }
    for (const groupId of groupIdsOf(element)) {
      share(index, `group:${groupId}`);
    }

    const containerId = containerIdOf(element);
    const containerIndex = containerId ? indexById.get(containerId) : undefined;
    if (containerIndex !== undefined) {
      join(index, containerIndex);
    }
    for (const boundId of bindingsOf(element)) {
      const boundIndex = indexById.get(boundId);
      if (boundIndex !== undefined) {
        join(index, boundIndex);
      }
    }
  });

  const components = new Map<number, number[]>();
  elements.forEach((_, index) => {
    const root = find(index);
    const component = components.get(root);
    if (component) {
      component.push(index);
    } else {
      components.set(root, [index]);
    }
  });
  return [...components.values()];
};

/**
 * Boxes of one component that must stay split, because a placement is anchored
 * to an element inside it. Only a bound label still travels with its container.
 */
const splitComponentBoxes = (
  elements: readonly ExcalidrawElement[],
  component: readonly number[],
): BBox[] => {
  const idsInComponent = new Set(component.map((index) => elements[index].id));
  const groups = new Map<string, BBox[]>();

  for (const index of component) {
    const element = elements[index];
    const containerId = containerIdOf(element);
    const key = containerId && idsInComponent.has(containerId) ? containerId : element.id;
    const group = groups.get(key);
    if (group) {
      group.push(toBBox(element));
    } else {
      groups.set(key, [toBBox(element)]);
    }
  }

  return [...groups.values()].map(unionBBox);
};

/**
 * Bounding boxes of everything that is actually on the page, one box per
 * connected group. A diagram, a table or any other batch is thus one block: new
 * content is placed beside it, never in the hollow spaces inside it.
 *
 * With `ungroupedElementId` the component holding that element stays split, so a
 * placement anchored to one element of a batch is still measured against that
 * element instead of against the whole batch.
 */
export const sceneBoxes = (
  elements: readonly ExcalidrawElement[],
  ungroupedElementId?: string,
): BBox[] => {
  const live = liveElements(elements);
  const components = connectedComponents(live);
  const ungroupedComponent = ungroupedElementId
    ? (components.find((component) =>
        component.some((index) => live[index].id === ungroupedElementId),
      ) ?? null)
    : null;

  const boxes: BBox[] = [];
  for (const component of components) {
    if (component === ungroupedComponent) {
      boxes.push(...splitComponentBoxes(live, component));
      continue;
    }
    boxes.push(unionBBox(component.map((index) => toBBox(live[index]))));
  }
  return boxes;
};

const liveElements = (elements: readonly ExcalidrawElement[]): ExcalidrawElement[] =>
  elements.filter((el) => !el.isDeleted && el.id !== A4_BOUNDARY_GUIDE_ID);

/** One connected group of the page: a diagram, a table, a card group or a lone element. */
export type SceneGroup = { elements: ExcalidrawElement[]; box: BBox; batchId: string | null };

/** Every live group on the page, each one measured as a single block. */
export const sceneGroups = (elements: readonly ExcalidrawElement[]): SceneGroup[] => {
  const live = liveElements(elements);
  return connectedComponents(live).map((component) => {
    const group = component.map((index) => live[index]);
    return {
      elements: group,
      box: unionBBox(group.map(toBBox)),
      batchId: group.map(batchIdOf).find((id): id is string => !!id) ?? null,
    };
  });
};

/**
 * Boxes of single-shape components and of a container shape with only its bound
 * label(s): a real container such as a participant's circle or a labelled card.
 * The box is the shape's own, never a union with its label. A union of several
 * shapes or unrelated text is never one, so an explicit placement that falls
 * inside it is still collision-checked.
 */
export const sceneContainerBoxes = (elements: readonly ExcalidrawElement[]): BBox[] => {
  const live = liveElements(elements);
  const boxes: BBox[] = [];
  for (const component of connectedComponents(live)) {
    const members = component.map((index) => live[index]);
    const shapes = members.filter((element) => element.type !== 'text');
    if (shapes.length !== 1) {
      continue;
    }
    const shape = shapes[0];
    const onlyBoundLabels = members.every(
      (element) => element.type !== 'text' || containerIdOf(element) === shape.id,
    );
    if (onlyBoundLabels) {
      boxes.push(toBBox(shape));
    }
  }
  return boxes;
};

/** Anchor ids that mean "the group you drew last". */
const LAST_ANCHOR_IDS: ReadonlySet<string> = new Set(['last', 'latest']);

/**
 * A relative layout that asked for the newest group instead of naming one: the
 * anchor was omitted, left empty, or passed as `"last"` / `"latest"`.
 */
const wantsLastAnchor = (layout: LayoutMode, rawId?: unknown): boolean => {
  if (layout === 'inside_element' || !ANCHORED_LAYOUTS.includes(layout)) {
    return false;
  }
  const id = typeof rawId === 'string' ? rawId.trim().toLowerCase() : '';
  return !id || LAST_ANCHOR_IDS.has(id);
};

const elementStamp = (element: ExcalidrawElement): number =>
  (element.customData as { ai_agent?: { createdAt?: number } } | undefined)?.ai_agent?.createdAt ??
  element.updated ??
  0;

/**
 * The group drawn most recently: the component with the newest element
 * timestamp, and for groups committed in the same millisecond the one placed
 * last in the scene, because new work is appended after the old.
 */
const mostRecentGroup = (live: readonly ExcalidrawElement[]): ExcalidrawElement[] => {
  let best: { group: ExcalidrawElement[]; stamp: number; last: number } | null = null;

  for (const component of connectedComponents(live)) {
    let stamp = 0;
    for (const index of component) {
      stamp = Math.max(stamp, elementStamp(live[index]));
    }
    const last = component[component.length - 1];
    if (!best || stamp > best.stamp || (stamp === best.stamp && last > best.last)) {
      best = { group: component.map((index) => live[index]), stamp, last };
    }
  }

  return best?.group ?? [];
};

/**
 * The live group holding `rawId`, which may be an element id, a `batchId` or an
 * Excalidraw `groupId`. A diagram, a table or a card group is one group, so
 * anchoring to any part of it anchors to the whole block.
 *
 * For a relative layout, `"last"` / `"latest"` or an omitted id resolves to the
 * group drawn most recently, so a follow-up request can be placed beside the
 * block the previous request drew without naming it.
 */
export const findComponentElements = (
  elements: readonly ExcalidrawElement[],
  rawId?: unknown,
  layout: LayoutMode = 'free_space',
): ExcalidrawElement[] => {
  if (wantsLastAnchor(layout, rawId)) {
    return mostRecentGroup(liveElements(elements));
  }
  const id = typeof rawId === 'string' ? rawId.trim() : '';
  if (!id) {
    return [];
  }
  const group = sceneGroups(elements).find((entry) =>
    entry.elements.some(
      (element) =>
        element.id === id || batchIdOf(element) === id || groupIdsOf(element).includes(id),
    ),
  );
  return group?.elements ?? [];
};

/**
 * The box a "last" relative layout means inside one tool call: the shape the
 * call drew just before, before falling back to the committed board.
 */
export const sameCallAnchorBox = (
  layout: LayoutMode,
  rawId: unknown,
  previous: BBox | null,
): BBox | null => (previous && wantsLastAnchor(layout, rawId) ? previous : null);

export const overlaps = (a: BBox, b: BBox, gap = BLOCK_GAP) =>
  a.x < b.x + b.width + gap &&
  a.x + a.width + gap > b.x &&
  a.y < b.y + b.height + gap &&
  a.y + a.height + gap > b.y;

/** Two boxes covering the same area: the anchor is already in the scene list. */
export const sameBox = (a: BBox, b: BBox) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** Collision search ignores the anchor a block is placed relative to. */
const withoutAnchor = (boxes: readonly BBox[], anchor?: BBox): readonly BBox[] =>
  anchor ? boxes.filter((box) => !sameBox(box, anchor)) : boxes;

/**
 * Pushes a candidate down until nothing overlaps it, so repeated placements
 * (twice below the same anchor, twice on the page centre) never stack. With a
 * `maxX` it first tries the space right of the blocking box, because a model
 * that guessed the same free spot twice means "next to it", not "below it".
 */
export const avoidCollisions = (
  boxes: readonly BBox[],
  start: { x: number; y: number },
  size: Size,
  maxX?: number,
): { x: number; y: number } => {
  let { x, y } = start;

  for (let guard = 0; guard < 500; guard++) {
    const candidate = { x, y, width: size.width, height: size.height };
    const blocking = boxes.find((box) => overlaps(candidate, box));
    if (!blocking) {
      return { x, y };
    }

    if (maxX !== undefined) {
      const besideX = round(blocking.x + blocking.width + BLOCK_GAP);
      const beside = { x: besideX, y, width: size.width, height: size.height };
      if (besideX + size.width <= maxX && !boxes.some((box) => overlaps(beside, box))) {
        return { x: besideX, y };
      }
    }

    y = round(blocking.y + blocking.height + BLOCK_GAP);
  }

  return { x, y };
};

/**
 * Nearest place at or beyond `start` along one axis, in the `sign` direction,
 * where `size` fits inside `bounds` without touching another box. Each blocking
 * box is jumped over in one step, so a moved figure never rests half on it.
 * Returns null when that direction runs out of printable room.
 */
export const slideClearOf = (
  start: { x: number; y: number },
  size: Size,
  boxes: readonly BBox[],
  bounds: BBox,
  axis: 'x' | 'y',
  sign: 1 | -1,
): { x: number; y: number } | null => {
  let { x, y } = start;

  for (let guard = 0; guard < 200; guard++) {
    const candidate = { x, y, width: size.width, height: size.height };
    const inside =
      x >= bounds.x &&
      y >= bounds.y &&
      x + size.width <= bounds.x + bounds.width &&
      y + size.height <= bounds.y + bounds.height;
    if (!inside) {
      return null;
    }
    const blocking = boxes.find((box) => overlaps(candidate, box, 0));
    if (!blocking) {
      return { x, y };
    }

    if (axis === 'y') {
      y = round(sign > 0 ? blocking.y + blocking.height : blocking.y - size.height);
    } else {
      x = round(sign > 0 ? blocking.x + blocking.width : blocking.x - size.width);
    }
  }

  return null;
};

/**
 * Top of a new section: below everything already there, starting at `minY`.
 * Narrow on purpose: the whole three-page frame and a single A4 section both
 * hand in their own top edge.
 */
const nextSectionY = (boxes: readonly BBox[], minY: number): number => {
  if (boxes.length === 0) {
    return round(minY);
  }
  return Math.max(round(minY), ...boxes.map((box) => round(box.y + box.height + BLOCK_GAP)));
};

/**
 * Slot of a new unanchored section: the left margin of a fresh row below
 * everything that is already on the drawing pages.
 */
export const nextFreeSlot = (boxes: readonly BBox[], frame: BBox): { x: number; y: number } => ({
  x: minFrameX(frame),
  y: nextSectionY(boxes, minFrameY(frame)),
});

/** Slot of a fresh row inside one A4 section, measured against that section only. */
export const nextFreeSlotWithin = (
  boxes: readonly BBox[],
  bounds: BBox,
): { x: number; y: number } => ({
  x: round(bounds.x),
  y: nextSectionY(boxes, bounds.y),
});

/** The horizontal centre a block of `size` has on the board. */
const centeredX = (frame: BBox, size: Size): number =>
  round(frame.x + (frame.width - size.width) / 2);

/**
 * Slot of a new centred section: the middle of the board for something people
 * read as a drawing (a diagram, a table, a card), but always on a fresh row
 * below the content that is already there.
 */
export const centeredFreeSlot = (
  boxes: readonly BBox[],
  frame: BBox,
  size: Size,
): { x: number; y: number } => {
  const minX = minFrameX(frame);
  const maxX = maxFrameX(frame);
  const x = Math.min(Math.max(centeredX(frame, size), minX), Math.max(minX, maxX - size.width));
  return { x, y: nextSectionY(boxes, minFrameY(frame)) };
};

/** The right column is an offset inside the frame, never absolute scene x. */
export const rightColumnX = (frame: BBox): number =>
  round(frame.x + Math.max(FRAME_PADDING, Math.min(RIGHT_COLUMN_X, frame.width / 2)));

/** Free slot in the right column. Kept for callers that still column-place. */
export const rightColumnSlot = (
  boxes: readonly BBox[],
  frame: BBox,
  size: Size,
): { x: number; y: number } => {
  const x = rightColumnX(frame);
  const band = { x, width: size.width };

  let y = round(frame.y + FRAME_PADDING);
  for (const box of boxes) {
    const sharesBand =
      box.x < band.x + band.width + BLOCK_GAP && box.x + box.width + BLOCK_GAP > band.x;
    if (sharesBand) {
      y = Math.max(y, round(box.y + box.height + BLOCK_GAP));
    }
  }

  return avoidCollisions(boxes, { x, y }, size);
};

export const belowBox = (anchor: BBox): { x: number; y: number } => ({
  x: round(anchor.x),
  y: round(anchor.y + anchor.height + BLOCK_GAP),
});

export const rightOfBox = (anchor: BBox): { x: number; y: number } => ({
  x: round(anchor.x + anchor.width + BLOCK_GAP),
  y: round(anchor.y),
});

export const leftOfBox = (anchor: BBox, size: Size): { x: number; y: number } => ({
  x: round(anchor.x - size.width - BLOCK_GAP),
  y: round(anchor.y),
});

export const aboveBox = (anchor: BBox, size: Size): { x: number; y: number } => ({
  x: round(anchor.x),
  y: round(anchor.y - size.height - BLOCK_GAP),
});

/** Centred inside the anchor: a sun drawn in a participant's circle belongs there. */
export const insideBox = (anchor: BBox, size: Size): { x: number; y: number } => ({
  x: round(anchor.x + (anchor.width - size.width) / 2),
  y: round(anchor.y + (anchor.height - size.height) / 2),
});

/**
 * Shrinks `size` proportionally so it always fits inside the anchor with
 * padding, keeping the aspect ratio of the drawing.
 */
export const fitInsideAnchor = (size: Size, anchor: BBox, padding = INSIDE_PADDING): Size => {
  const maxWidth = Math.max(MIN_FIT_SIZE, round(anchor.width - padding * 2));
  const maxHeight = Math.max(MIN_FIT_SIZE, round(anchor.height - padding * 2));
  if (size.width <= maxWidth && size.height <= maxHeight) {
    return size;
  }

  const ratio = Math.min(maxWidth / Math.max(size.width, 1), maxHeight / Math.max(size.height, 1));
  return {
    width: Math.max(MIN_FIT_SIZE, round(size.width * ratio)),
    height: Math.max(MIN_FIT_SIZE, round(size.height * ratio)),
  };
};

export const LAYOUT_MODES = [
  'free_space',
  'inside_element',
  'below_element',
  'above_element',
  'right_of_element',
  'left_of_element',
  'page_center',
] as const;

export type LayoutMode = (typeof LAYOUT_MODES)[number];

/** Layouts that only make sense with an anchor element. */
export const ANCHORED_LAYOUTS: readonly LayoutMode[] = [
  'inside_element',
  'below_element',
  'above_element',
  'right_of_element',
  'left_of_element',
];

/** Tool arguments are untrusted: anything unknown degrades to free space. */
export const readLayout = (raw: unknown): LayoutMode =>
  (LAYOUT_MODES as readonly string[]).includes(String(raw)) ? (raw as LayoutMode) : 'free_space';

/**
 * The element whose own box the page is then measured against. Only a block
 * drawn *inside* an anchor splits its group; every other layout keeps whole
 * groups merged, so an anchored block never lands in a gap inside a diagram.
 */
export const anchoredElementId = (layout: LayoutMode, rawId?: unknown): string | undefined => {
  if (layout !== 'inside_element') {
    return undefined;
  }
  const id = typeof rawId === 'string' ? rawId.trim() : '';
  return id || undefined;
};

export type PlacementOptions = {
  /**
   * Drawings (a diagram, a table, a card) are centred on the board, prose fills
   * it from the left margin. Free space is left-aligned unless asked otherwise.
   */
  centered?: boolean;
  /**
   * Boxes an explicit `x`/`y` is measured against. Shapes drawn together in one
   * call are one figure, so they sit exactly where they were asked to sit;
   * automatic placement still sees them as separate blocks.
   */
  explicitBoxes?: readonly BBox[];
  /**
   * Whether an explicit `x`/`y` whose centre falls inside a bigger element may
   * overlap that element and everything else on the page. Drawings want this (a
   * sun drawn in a circle belongs there); structured content does not, because
   * a block that lands inside a group's box also covers its smaller occupants.
   * Defaults to `true`.
   */
  allowContainerOverlap?: boolean;
  /**
   * Boxes that are one genuine container shape, optionally with its bound
   * label(s), never a multi-shape group union. Only a placement centred in one
   * of these may overlap the scene on purpose. Defaults to the collision boxes
   * for callers that only have boxes.
   */
  containerBoxes?: readonly BBox[];
};

/**
 * Resolve where a new block goes. Unknown anchors degrade to free space instead
 * of failing: a misplaced block is recoverable, a failed tool call is not.
 * Every returned position stays inside the A4 width and the three-page height.
 */
export const resolvePlacement = (
  boxes: readonly BBox[],
  frame: BBox,
  size: Size,
  layout: LayoutMode = 'free_space',
  anchor?: BBox,
  options: PlacementOptions = {},
): { x: number; y: number } => {
  const freeBoxes = withoutAnchor(boxes, anchor);

  if (layout === 'inside_element' && anchor) {
    // An intentional overlap: the block belongs inside the anchor, so no
    // collision search may shove it out of the circle it was drawn for.
    return clampToA4Bounds(insideBox(anchor, size), size, frame);
  }
  if (layout === 'above_element' && anchor) {
    const start = aboveBox(anchor, size);
    const aboveFits = start.y >= minFrameY(frame);
    return clampToA4Bounds(
      avoidCollisions(freeBoxes, aboveFits ? start : belowBox(anchor), size),
      size,
      frame,
    );
  }
  if (layout === 'left_of_element' && anchor) {
    const start = leftOfBox(anchor, size);
    const leftFits = start.x >= minFrameX(frame);
    const fallback =
      rightOfBox(anchor).x + size.width <= maxFrameX(frame) ? rightOfBox(anchor) : belowBox(anchor);
    return clampToA4Bounds(
      avoidCollisions(freeBoxes, leftFits ? start : fallback, size),
      size,
      frame,
    );
  }
  if (layout === 'below_element' && anchor) {
    return clampToA4Bounds(avoidCollisions(freeBoxes, belowBox(anchor), size), size, frame);
  }
  if (layout === 'right_of_element' && anchor) {
    // Placing beside the anchor must not push the block over the A4 right edge.
    const beside = rightOfBox(anchor);
    const start = beside.x + size.width <= maxFrameX(frame) ? beside : belowBox(anchor);
    // Minor adjustments stay on the anchor's row before the block drops below.
    return clampToA4Bounds(avoidCollisions(freeBoxes, start, size, maxFrameX(frame)), size, frame);
  }
  if (layout === 'page_center') {
    // The page centre is where a reader starts: horizontally centred, but at the
    // top of the A4 page, never in its vertical middle.
    return clampToA4Bounds(centeredFreeSlot(boxes, frame, size), size, frame);
  }

  // A new unanchored block is its own section: below the content that is
  // already there, filled from the left margin or centred on the page.
  const slot = options.centered ? centeredFreeSlot(boxes, frame, size) : nextFreeSlot(boxes, frame);
  return clampToA4Bounds(slot, size, frame);
};

/** Slack around the frame before a guessed x or top coordinate is simply wrong. */
const GUESS_SLACK_X = 200;

const inFrameNeighbourhood = (frame: BBox, x: number, y: number): boolean =>
  x >= frame.x - GUESS_SLACK_X &&
  x <= frame.x + frame.width + GUESS_SLACK_X &&
  y >= frame.y - GUESS_SLACK_X &&
  y <= maxFrameY(frame);

/** The model pointed inside a bigger element (a sun in a circle), not at a free spot. */
const isInsideContainer = (box: BBox, size: Size, pos: { x: number; y: number }): boolean => {
  if (box.width <= size.width || box.height <= size.height) {
    return false;
  }
  const centerX = pos.x + size.width / 2;
  const centerY = pos.y + size.height / 2;
  return (
    centerX > box.x &&
    centerX < box.x + box.width &&
    centerY > box.y &&
    centerY < box.y + box.height
  );
};

/**
 * One translation for a whole figure of explicitly placed boxes. The collision
 * search runs once on their union, so the figure keeps its internal offsets
 * instead of every shape finding the same free slot on its own.
 *
 * Returns null when the figure keeps the per-shape placement it always had (it
 * is not wholly inside the printable box, or no work is in its way), and
 * `blocked` when moving it clear of existing work would cross the pages.
 */
export const resolveFigureDelta = (
  boxes: readonly BBox[],
  frame: BBox,
  figure: readonly BBox[],
  containerBoxes: readonly BBox[] = boxes,
): { delta: { x: number; y: number } } | { blocked: true } | null => {
  if (figure.length === 0) {
    return null;
  }
  const union = unionBBox(figure);
  const insidePages = (box: BBox) =>
    box.x >= minFrameX(frame) &&
    box.x + box.width <= maxFrameX(frame) &&
    box.y >= minFrameY(frame) &&
    box.y + box.height <= maxFrameY(frame);
  if (!insidePages(union)) {
    return null;
  }
  // A figure drawn inside a bigger single container shape belongs there on purpose.
  if (
    containerBoxes.some((box) => figure.every((member) => isInsideContainer(box, member, member)))
  ) {
    return null;
  }

  const start = { x: union.x, y: union.y };
  const placed = avoidCollisions(boxes, start, union, maxFrameX(frame));
  const delta = { x: placed.x - start.x, y: placed.y - start.y };
  if (delta.x === 0 && delta.y === 0) {
    return null;
  }
  const moved = { ...union, x: union.x + delta.x, y: union.y + delta.y };
  const stillBlocked = boxes.some((box) => overlaps(moved, box));
  return insidePages(moved) && !stillBlocked ? { delta } : { blocked: true };
};

/**
 * Honours model-supplied coordinates only when they are plausible for this
 * board, and never lets them overwrite existing elements — except inside a
 * bigger element, where that overlap is exactly what was asked for. Callers
 * that cannot accept such an overlap pass `allowContainerOverlap: false`.
 */
export const resolveExplicitOrFreePlacement = (
  boxes: readonly BBox[],
  frame: BBox,
  size: Size,
  rawX?: unknown,
  rawY?: unknown,
  layout: LayoutMode = 'free_space',
  anchor?: BBox | null,
  options: PlacementOptions = {},
): { x: number; y: number } => {
  if (anchor && layout !== 'free_space') {
    return resolvePlacement(boxes, frame, size, layout, anchor, options);
  }

  const x = Number(rawX);
  const y = Number(rawY);
  // The A4 page sits far below the scene origin, so a guess of `y >= 0` on an
  // empty board means the model assumed a page-relative origin: neither
  // coordinate is usable and the block belongs at the top of the page.
  if (boxes.length === 0 && Number.isFinite(y) && y >= 0 && minFrameY(frame) < 0) {
    return resolvePlacement(boxes, frame, size, layout, anchor ?? undefined, options);
  }
  if (Number.isFinite(x) && Number.isFinite(y) && inFrameNeighbourhood(frame, x, y)) {
    const topLeft = { x: round(x), y: round(y) };
    const containerOverlapAllowed = options.allowContainerOverlap !== false;
    const containerBoxes = options.containerBoxes ?? boxes;
    if (
      containerOverlapAllowed &&
      containerBoxes.some((box) => isInsideContainer(box, size, topLeft))
    ) {
      return clampToA4Bounds(topLeft, size, frame);
    }
    const collisions = options.explicitBoxes ?? boxes;
    return clampToA4Bounds(
      avoidCollisions(collisions, topLeft, size, maxFrameX(frame)),
      size,
      frame,
    );
  }

  return resolvePlacement(boxes, frame, size, layout, anchor ?? undefined, options);
};

/**
 * Bounding box a placement is anchored to. Anchoring to any element, `batchId`
 * or `groupId` of a diagram, table or card group anchors to that whole group;
 * only `inside_element` measures the single element it was pointed at.
 */
export const findAnchorBox = (
  elements: readonly ExcalidrawElement[],
  rawId?: unknown,
  layout: LayoutMode = 'free_space',
): BBox | null => {
  const component = findComponentElements(elements, rawId, layout);
  if (component.length === 0) {
    return null;
  }
  const id = typeof rawId === 'string' ? rawId.trim() : '';
  const single =
    layout === 'inside_element' ? component.find((element) => element.id === id) : undefined;
  return single ? toBBox(single) : unionBBox(component.map(toBBox));
};

/**
 * The layout a call actually uses. A relative layout whose anchor was omitted or
 * `"last"` has nothing to sit beside on an empty board, so it starts a fresh
 * section instead of failing the call.
 */
export const resolveAnchoredLayout = (
  elements: readonly ExcalidrawElement[],
  layout: LayoutMode,
  rawId?: unknown,
): LayoutMode =>
  wantsLastAnchor(layout, rawId) && findComponentElements(elements, rawId, layout).length === 0
    ? 'free_space'
    : layout;

/** Shrinks `size` only when the block has to sit inside its anchor. */
export const fitInside = (size: Size, layout: LayoutMode, anchor: BBox | null): Size =>
  layout === 'inside_element' && anchor ? fitInsideAnchor(size, anchor) : size;

/**
 * Layout of a figure centred in the empty gap between two named groups. Only
 * `whiteboard_draw_shapes` and `whiteboard_move_elements` accept it, so it is
 * deliberately kept out of `LAYOUT_MODES`: every other tool would otherwise
 * silently degrade it to free space.
 */
export const BETWEEN_LAYOUT = 'between_elements';

/** Whether a raw `layout` argument asked for the between layout. */
export const isBetweenLayout = (raw: unknown): boolean =>
  typeof raw === 'string' && raw.trim() === BETWEEN_LAYOUT;

/** Whether an anchor was named explicitly, so a missing one is a real error. */
export const isExplicitAnchorId = (rawId?: unknown): boolean => {
  const id = typeof rawId === 'string' ? rawId.trim() : '';
  return id.length > 0 && !LAST_ANCHOR_IDS.has(id.toLowerCase());
};

/** The two whole groups of a between placement. */
export type BetweenAnchors = { first: ExcalidrawElement[]; second: ExcalidrawElement[] };

/**
 * Resolves both anchors of a between placement against the live scene. Both ids
 * are explicit and normally mean whole connected groups, so the gap that is
 * measured is the gap between two blocks, never the hollow space inside one of
 * them. Two different named elements in one group are measured with their own
 * boxes, so a real gap between group members can still be used.
 */
export const resolveBetweenAnchors = (
  elements: readonly ExcalidrawElement[],
  rawFirstId: unknown,
  rawSecondId: unknown,
): BetweenAnchors | { error: string } => {
  const firstId = typeof rawFirstId === 'string' ? rawFirstId.trim() : '';
  const secondId = typeof rawSecondId === 'string' ? rawSecondId.trim() : '';
  if (!isExplicitAnchorId(firstId)) {
    return {
      error: firstId
        ? 'between_elements needs an explicit anchor_element_id: "last" is not a gap, so name the first element itself.'
        : 'between_elements needs anchor_element_id: the id of the first element to sit between.',
    };
  }
  if (!isExplicitAnchorId(secondId)) {
    return {
      error: secondId
        ? 'between_elements needs an explicit second_anchor_element_id: "last" is not a gap, so name the second element itself.'
        : 'between_elements needs second_anchor_element_id: the id of the second element to sit between.',
    };
  }
  if (firstId === secondId) {
    return {
      error:
        'anchor_element_id and second_anchor_element_id name the same element; pass the two different elements to sit between.',
    };
  }

  const first = findComponentElements(elements, firstId);
  if (first.length === 0) {
    return { error: `anchor_element_id "${firstId}" was not found on this page.` };
  }
  const second = findComponentElements(elements, secondId);
  if (second.length === 0) {
    return { error: `second_anchor_element_id "${secondId}" was not found on this page.` };
  }
  const firstIds = new Set(first.map((element) => element.id));
  if (second.some((element) => firstIds.has(element.id))) {
    const namedFirst = first.find((element) => element.id === firstId);
    const namedSecond = second.find((element) => element.id === secondId);
    if (namedFirst && namedSecond && namedFirst.id !== namedSecond.id) {
      return { first: [namedFirst], second: [namedSecond] };
    }
    return {
      error:
        'anchor_element_id and second_anchor_element_id belong to the same group, so there is no gap between them; name elements from two different groups.',
    };
  }
  return { first, second };
};

/** Whether a box sits wholly inside another one. */
export const boxInsideBounds = (box: BBox, bounds: BBox): boolean =>
  box.x >= bounds.x &&
  box.y >= bounds.y &&
  box.x + box.width <= bounds.x + bounds.width &&
  box.y + box.height <= bounds.y + bounds.height;

export type BetweenSection = { index: number; bounds: BBox };

const BETWEEN_SECTION_ERROR =
  'Both anchors of a between_elements placement must be wholly inside the same A4 page section; ' +
  'they are in different sections or one of them straddles a section boundary. Choose two anchors in ' +
  'the same section, or move them first.';

/** The one A4 section both anchors of a between placement wholly occupy. */
export const betweenAnchorsSection = (
  frame: BBox,
  first: BBox,
  second: BBox,
): BetweenSection | { error: string } => {
  const index = a4SectionIndexOfBox(frame, first);
  if (index !== a4SectionIndexOfBox(frame, second)) {
    return { error: BETWEEN_SECTION_ERROR };
  }
  const bounds = a4SectionBounds(frame, index);
  if (!boxInsideBounds(first, bounds) || !boxInsideBounds(second, bounds)) {
    return { error: BETWEEN_SECTION_ERROR };
  }
  return { index, bounds };
};

/** Overlapping length of two 1-D projections; 0 or less when they are apart. */
const projectionOverlap = (aStart: number, aSize: number, bStart: number, bSize: number): number =>
  Math.min(aStart + aSize, bStart + bSize) - Math.max(aStart, bStart);

/** Why a figure cannot keep the usual clearance inside the measured gap. */
const betweenGapError = (axis: 'tall' | 'wide', gap: number, requested: number): string => {
  const largest = gap - BLOCK_GAP * 2;
  const advice =
    largest > 0
      ? `Use a smaller size, at most ${largest}px ${axis}, or move the anchors further apart.`
      : 'Move the anchors further apart to make room for it.';
  return (
    `The empty gap between those two anchors is ${gap}px ${axis}, but a ${requested}px ${axis} ` +
    `figure needs ${Math.max(0, requested) + BLOCK_GAP * 2}px with ${BLOCK_GAP}px clearance on ` +
    `each side. ${advice}`
  );
};

/**
 * Gap-centred position between two whole anchor boxes, the one rule drawing and
 * moving share. The figure is centred in the real empty gap between the anchors:
 * vertically when their x-projections overlap, horizontally when their
 * y-projections overlap, and on the midpoint of their centres when neither does.
 *
 * It is never resized and never slid elsewhere. A gap too small for the
 * requested size, overlapping anchors, a result outside the anchors' A4 section
 * or other content in the gap is reported instead.
 */
export const betweenElementsPlacement = (
  first: BBox,
  second: BBox,
  size: Size,
  blockers: readonly BBox[],
  section: BBox,
): { x: number; y: number } | { error: string } => {
  const overlapX = projectionOverlap(first.x, first.width, second.x, second.width);
  const overlapY = projectionOverlap(first.y, first.height, second.y, second.height);
  if (overlapX > 0 && overlapY > 0) {
    return {
      error:
        'Those two anchors overlap, so there is no empty gap between them; move them apart or choose two separate elements.',
    };
  }

  let pos: { x: number; y: number };
  if (overlapX > 0) {
    // Stacked: the empty band is real scene space between the lower and upper box.
    const upper = first.y <= second.y ? first : second;
    const lower = upper === first ? second : first;
    const gap = round(lower.y - (upper.y + upper.height));
    if (size.height + BLOCK_GAP * 2 > gap) {
      return { error: betweenGapError('tall', gap, round(size.height)) };
    }
    // Equal clearance above and below, and centred on the shared x band.
    pos = {
      x: round(Math.max(first.x, second.x) + (overlapX - size.width) / 2),
      y: round(upper.y + upper.height + (gap - size.height) / 2),
    };
  } else if (overlapY > 0) {
    const left = first.x <= second.x ? first : second;
    const right = left === first ? second : first;
    const gap = round(right.x - (left.x + left.width));
    if (size.width + BLOCK_GAP * 2 > gap) {
      return { error: betweenGapError('wide', gap, round(size.width)) };
    }
    pos = {
      x: round(left.x + left.width + (gap - size.width) / 2),
      y: round(Math.max(first.y, second.y) + (overlapY - size.height) / 2),
    };
  } else {
    // Diagonal: no shared band, so the midpoint of the two centres is neutral
    // and the strict collision check below decides whether it works.
    const centreX = (first.x + first.width / 2 + second.x + second.width / 2) / 2;
    const centreY = (first.y + first.height / 2 + second.y + second.height / 2) / 2;
    pos = { x: round(centreX - size.width / 2), y: round(centreY - size.height / 2) };
  }

  const candidate = { ...pos, width: size.width, height: size.height };
  if (!boxInsideBounds(candidate, section)) {
    return {
      error:
        'A figure centred between those two anchors would not stay inside their single A4 page section; use a smaller size or choose anchors with more room around them.',
    };
  }
  if (overlaps(candidate, first, 0) || overlaps(candidate, second, 0)) {
    return { error: 'That figure would overlap its own anchors between them; use a smaller size.' };
  }
  if (blockers.some((box) => overlaps(candidate, box, 0))) {
    return {
      error:
        'Another element already sits in the gap between those two anchors; clear the gap or choose two other anchors.',
    };
  }
  return pos;
};
