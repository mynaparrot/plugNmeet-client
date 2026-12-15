import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

import {
  commitAgentElements,
  drawnResult,
  ensureBoardOpen,
  invalid,
  type BoardContext,
} from '../agentElements';
import { pushAgentAction } from '../agentHistory';
import {
  BETWEEN_LAYOUT,
  BLOCK_GAP,
  INSIDE_PADDING,
  MAX_A4_PAGES,
  a4CoveredSectionBounds,
  a4SectionBounds,
  a4SectionIndexOfBox,
  aboveBox,
  avoidCollisions,
  belowBox,
  betweenAnchorsSection,
  betweenElementsPlacement,
  findComponentElements,
  insideBox,
  leftOfBox,
  nextFreeSlotWithin,
  overlaps,
  resolveBetweenAnchors,
  rightOfBox,
  sameBox,
  sceneGroups,
  slideClearOf,
  toBBox,
  unionBBox,
  type BBox,
  type Size,
} from '../layoutEngine';
import { isAgentElement } from '../sceneGraph';

const TOOL_NAME = 'whiteboard_move_elements';

const DIRECTIONS = ['up', 'down', 'left', 'right'] as const;
type Direction = (typeof DIRECTIONS)[number];

/** Layouts that place the figure against another element. */
const ANCHOR_LAYOUTS = [
  'above_element',
  'below_element',
  'left_of_element',
  'right_of_element',
  'beside_element',
  'inside_element',
] as const;
type AnchorLayout = (typeof ANCHOR_LAYOUTS)[number];

/** Layouts that place the figure on the current whiteboard page. */
const PAGE_LAYOUTS = ['page_top', 'page_bottom', 'page_center', 'page_left', 'page_right'] as const;
type PageLayout = (typeof PAGE_LAYOUTS)[number];

const MOVE_LAYOUTS = [
  ...ANCHOR_LAYOUTS,
  ...PAGE_LAYOUTS,
  'page_end',
  'free_space',
  BETWEEN_LAYOUT,
] as const;
type MoveLayout = (typeof MOVE_LAYOUTS)[number];

type Pos = { x: number; y: number };

/** One of the three destination modes, or the reason the arguments are invalid. */
type MoveMode =
  | { kind: 'exact'; delta: Pos }
  | { kind: 'direction'; direction: Direction }
  | { kind: 'layout'; layout: MoveLayout; anchorId: string; secondAnchorId: string };

const asString = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** An argument the model actually sent: `0` counts, an empty string does not. */
const isGiven = (value: unknown): boolean =>
  value !== undefined && value !== null && !(typeof value === 'string' && value.trim() === '');

/** `undefined` when absent, null when present but not a finite number. */
const readNumber = (value: unknown): number | null | undefined => {
  if (!isGiven(value)) {
    return undefined;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

/**
 * Exactly one destination mode per call: exact `dx`/`dy`, a `direction`, or a
 * `layout` (with `anchor_element_id`, plus `second_anchor_element_id` for
 * `between_elements`). Everything is checked before the scene is read, so a
 * rejected call never touches the board.
 */
const readMode = (args: Record<string, unknown>): MoveMode | string => {
  const exact = isGiven(args.dx) || isGiven(args.dy);
  const directed = isGiven(args.direction);
  const laid = isGiven(args.layout);
  const modes = [exact, directed, laid].filter(Boolean).length;
  if (modes === 0) {
    return 'Pass dx and/or dy in pixels, a direction (up/down/left/right), or a layout such as page_top.';
  }
  if (modes > 1) {
    return 'Pass exactly one destination per call: dx/dy, direction, or layout — never two of them.';
  }

  const anchorId = asString(args.anchor_element_id);
  const secondAnchorId = asString(args.second_anchor_element_id);
  const secondAnchorOnly = 'second_anchor_element_id only applies to layout="between_elements".';
  if (exact) {
    if (anchorId) {
      return 'anchor_element_id only applies to a layout; with dx/dy the move is exact.';
    }
    if (secondAnchorId) {
      return `${secondAnchorOnly} With dx/dy the move is exact.`;
    }
    const dx = readNumber(args.dx);
    const dy = readNumber(args.dy);
    if (dx === null || dy === null) {
      return 'dx and dy must be finite numbers of pixels.';
    }
    const delta = { x: dx ?? 0, y: dy ?? 0 };
    if (delta.x === 0 && delta.y === 0) {
      return 'dx or dy must be nonzero, otherwise the element would not move.';
    }
    return { kind: 'exact', delta };
  }

  if (directed) {
    if (anchorId) {
      return 'anchor_element_id only applies to a layout; use layout="beside_element" to sit next to an element.';
    }
    if (secondAnchorId) {
      return `${secondAnchorOnly} Use layout="between_elements" to sit between two elements.`;
    }
    const direction = asString(args.direction).toLowerCase();
    if (!(DIRECTIONS as readonly string[]).includes(direction)) {
      return 'direction must be one of up, down, left or right.';
    }
    return { kind: 'direction', direction: direction as Direction };
  }

  const layout = asString(args.layout);
  if (!(MOVE_LAYOUTS as readonly string[]).includes(layout)) {
    return `layout must be one of ${MOVE_LAYOUTS.join(', ')}.`;
  }
  // Between two elements is the one layout that needs both anchors, and both of
  // them explicitly: there is no "last" gap to fall back to.
  if (layout === BETWEEN_LAYOUT) {
    if (!anchorId) {
      return 'between_elements needs anchor_element_id: the first element that figure should sit between.';
    }
    if (!secondAnchorId) {
      return 'between_elements needs second_anchor_element_id: the second element that figure should sit between.';
    }
    return {
      kind: 'layout',
      layout: BETWEEN_LAYOUT,
      anchorId,
      secondAnchorId,
    };
  }
  if (secondAnchorId) {
    return secondAnchorOnly;
  }
  const anchored = (ANCHOR_LAYOUTS as readonly string[]).includes(layout);
  if (anchored && !anchorId) {
    return `${layout} needs anchor_element_id: the element that figure should sit against.`;
  }
  if (!anchored && anchorId) {
    return `${layout} places the figure on the page, so it takes no anchor_element_id.`;
  }
  return {
    kind: 'layout',
    layout: layout as MoveLayout,
    anchorId: anchored ? anchorId : '',
    secondAnchorId: '',
  };
};

const boxAt = (pos: Pos, size: Size): BBox => ({ ...pos, ...size });

const insideBounds = (box: BBox, bounds: BBox): boolean =>
  box.x >= bounds.x &&
  box.y >= bounds.y &&
  box.x + box.width <= bounds.x + bounds.width &&
  box.y + box.height <= bounds.y + bounds.height;

/** Whether the figure may occupy `box`: on the page and off every other block. */
const isFree = (box: BBox, blockers: readonly BBox[], bounds: BBox): boolean =>
  insideBounds(box, bounds) && !blockers.some((other) => overlaps(box, other, 0));

/** The single A4 section a move is confined to, named the way a teacher counts pages. */
const sectionLabel = (index: number): string => `A4 page section ${index + 1} of ${MAX_A4_PAGES}`;

/** Whether a box reaches into the vertical band of `bounds`. */
const reachesBounds = (box: BBox, bounds: BBox): boolean =>
  box.y < bounds.y + bounds.height && box.y + box.height > bounds.y;

/**
 * Nearest safe destination straight in one direction. The whole figure is
 * translated, so its size and internal layout never change. A small sideways
 * nudge is tried only when the direct move has no room at all, and the result
 * always stays dominant in the requested direction.
 */
const directionSlot = (
  from: BBox,
  direction: Direction,
  blockers: readonly BBox[],
  bounds: BBox,
): Pos | null => {
  const vertical = direction === 'up' || direction === 'down';
  const sign = direction === 'up' || direction === 'left' ? -1 : 1;
  const size: Size = { width: from.width, height: from.height };

  for (const nudge of [0, BLOCK_GAP, -BLOCK_GAP]) {
    // A nudge costs one extra gap of travel, so a nudged result still reads as
    // a move in the requested direction.
    const travel = BLOCK_GAP + Math.abs(nudge);
    const start = vertical
      ? { x: from.x + nudge, y: from.y + sign * travel }
      : { x: from.x + sign * travel, y: from.y + nudge };
    const slot = slideClearOf(start, size, blockers, bounds, vertical ? 'y' : 'x', sign);
    if (!slot) {
      continue;
    }
    const primary = vertical ? slot.y - from.y : slot.x - from.x;
    const lateral = vertical ? slot.x - from.x : slot.y - from.y;
    if (Math.sign(primary) === sign && Math.abs(primary) >= Math.abs(lateral) + BLOCK_GAP) {
      return slot;
    }
  }

  return null;
};

const sideLabel: Record<AnchorLayout, string> = {
  above_element: 'above',
  below_element: 'below',
  left_of_element: 'left of',
  right_of_element: 'right of',
  beside_element: 'beside',
  inside_element: 'inside',
};

/**
 * A destination against an anchor. Above/below/left/right keep the requested
 * side and the usual placement gap; `beside_element` tries the right side first
 * and then the left one, so a blocked side is not a failed call.
 */
const anchoredSlot = (
  layout: Exclude<AnchorLayout, 'inside_element'>,
  anchor: BBox,
  from: BBox,
  blockers: readonly BBox[],
  bounds: BBox,
): Pos | null => {
  const size: Size = { width: from.width, height: from.height };
  const fit = (pos: Pos): Pos | null => (isFree(boxAt(pos, size), blockers, bounds) ? pos : null);

  if (layout === 'beside_element') {
    return fit(rightOfBox(anchor)) ?? fit(leftOfBox(anchor, size));
  }
  if (layout === 'above_element') {
    return fit(aboveBox(anchor, size));
  }
  if (layout === 'left_of_element') {
    return fit(leftOfBox(anchor, size));
  }
  if (layout === 'right_of_element') {
    return fit(rightOfBox(anchor));
  }
  return fit(belowBox(anchor));
};

const pageLabel: Record<PageLayout, string> = {
  page_top: 'top',
  page_bottom: 'bottom',
  page_center: 'centre',
  page_left: 'left edge',
  page_right: 'right edge',
};

/**
 * A destination inside one A4 page section: the section the figure belongs to.
 * Both the requested spot and every fallback are measured against that same
 * section, so a page layout can never spill into a neighbouring section. The
 * requested spot is used when it is free; otherwise the figure slides towards
 * the middle of that section, where it is still clearly the top/bottom/
 * left/right/centre of it.
 */
const pageSlot = (
  layout: PageLayout,
  section: BBox,
  size: Size,
  blockers: readonly BBox[],
): Pos | null => {
  const centeredX = section.x + Math.round((section.width - size.width) / 2);
  const centeredY = section.y + Math.round((section.height - size.height) / 2);
  const slots: Record<PageLayout, Pos> = {
    page_top: { x: centeredX, y: section.y },
    page_bottom: { x: centeredX, y: section.y + section.height - size.height },
    page_center: { x: centeredX, y: centeredY },
    page_left: { x: section.x, y: centeredY },
    page_right: { x: section.x + section.width - size.width, y: centeredY },
  };
  const start = slots[layout];
  if (isFree(boxAt(start, size), blockers, section)) {
    return start;
  }
  const vertical = layout !== 'page_left' && layout !== 'page_right';
  const axis = vertical ? 'y' : 'x';
  const signs: readonly (1 | -1)[] =
    layout === 'page_top' || layout === 'page_left' ? [1, -1] : [-1, 1];
  for (const sign of signs) {
    const slot = slideClearOf(start, size, blockers, section, axis, sign);
    if (slot) {
      return slot;
    }
  }
  return null;
};

/**
 * Applies one common delta to the whole figure. Ids, types, styles, batch
 * identity, labels, groups and bindings are carried over untouched: a move
 * never clones, deletes or recreates an element.
 */
const commitMove = (
  board: BoardContext,
  component: readonly ExcalidrawElement[],
  from: BBox,
  to: Pos,
  byId: Map<string, ExcalidrawElement>,
): Record<string, unknown> => {
  const delta = { x: to.x - from.x, y: to.y - from.y };
  if (delta.x === 0 && delta.y === 0) {
    // Already where it belongs: no write and no history entry.
    return {
      ...drawnResult(component, board.frame),
      moved: false,
      message: 'That figure is already there, so nothing was moved.',
    };
  }

  // Copy on write: a live CRDT element is never mutated in place.
  const changes: ExcalidrawElement[] = component.map((element) => ({
    ...element,
    x: element.x + delta.x,
    y: element.y + delta.y,
  }));
  // Recorded here instead of by `commitAgentElements`: a move creates nothing,
  // so undo must only restore the previous positions, never tombstone them.
  if (
    !commitAgentElements(board, changes, {
      toolName: TOOL_NAME,
      record: false,
      persistNow: true,
      scrollToContent: true,
      laserCue: true,
    })
  ) {
    return invalid('The whiteboard refused the write.');
  }

  const snapshot = board.controller.getSnapshot();
  pushAgentAction({
    toolName: TOOL_NAME,
    createdAt: Date.now(),
    fileId: snapshot?.fileId,
    page: snapshot?.page,
    added: [],
    replaced: changes.map((after) => ({ before: byId.get(after.id)!, after })),
  });

  return drawnResult(changes, board.frame);
};

/**
 * `whiteboard_move_elements`: translates an existing agent element, together
 * with the group, labels and connectors it belongs to, instead of drawing a
 * second copy of it somewhere else. The destination is either exact (`dx`/`dy`),
 * a direction, or a layout; the client resolves all of the geometry. Every move
 * stays inside the single A4 section the figure occupies, including a move into
 * the measured gap between two other elements.
 */
export const executeWhiteboardMoveElementsTool = async (
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const targetId = asString(args.target_element_id);
  if (!targetId) {
    return invalid('target_element_id is required: the id of the element to move.');
  }
  const mode = readMode(args);
  if (typeof mode === 'string') {
    return invalid(mode);
  }

  const lookup = await ensureBoardOpen({ requireLock: true });
  if ('error' in lookup) {
    return invalid(lookup.error);
  }
  const board = lookup.board;
  const byId = new Map(board.elements.map((element) => [element.id, element]));

  // A label, a connector and every member of the same group or batch travel
  // together, so the figure keeps its internal layout. The target may be any
  // element id, batch id (`groupId`) or Excalidraw group id of the figure.
  const component = findComponentElements(board.elements, targetId);
  const moved = new Set(component.map((element) => element.id));
  if (component.length === 0) {
    return invalid(`There is no agent element with id "${targetId}" on the current page.`);
  }
  const target = byId.get(targetId);
  if (target && !isAgentElement(target, byId)) {
    return invalid(
      'Only elements the AI agent created can be moved; a participant element stays where the participant put it.',
    );
  }
  // A group that mixes the agent's work with anyone else's is left alone.
  if (component.some((element) => !isAgentElement(element, byId))) {
    return invalid(
      'Moving that element would also move content the AI agent did not create; redraw only agent-created figures.',
    );
  }

  const from = unionBBox(component.map(toBBox));
  const size: Size = { width: from.width, height: from.height };
  // The controller page spans three A4 sections; a move happens inside the one
  // section the figure belongs to, never across the whole three-page canvas.
  const sectionIndex = a4SectionIndexOfBox(board.frame, from);
  const section = a4SectionBounds(board.frame, sectionIndex);
  // An already straddling or oversized figure keeps the sections it covers, so
  // exact and directional moves never have to cross a new boundary.
  const sourceBounds = a4CoveredSectionBounds(board.frame, from);
  // Everything but the moving figure blocks it, participant work included.
  const blockers = sceneGroups(board.elements)
    .filter((group) => !group.elements.some((element) => moved.has(element.id)))
    .map((group) => group.box);
  // Content in other sections must not push a semantic destination down, so
  // page_end and the fresh-row fallbacks measure only this section's content.
  const sectionBlockers = blockers.filter((box) => reachesBounds(box, section));

  if (mode.kind === 'exact') {
    const to = { x: from.x + mode.delta.x, y: from.y + mode.delta.y };
    if (!insideBounds(boxAt(to, size), sourceBounds)) {
      return invalid(
        `That move would cross out of ${sectionLabel(sectionIndex)}, the section the figure is on; use a smaller dx/dy.`,
      );
    }
    if (blockers.some((box) => overlaps(boxAt(to, size), box, 0))) {
      return invalid('That move would overlap other content on the board; use a smaller dx/dy.');
    }
    return commitMove(board, component, from, to, byId);
  }

  if (mode.kind === 'direction') {
    const slot = directionSlot(from, mode.direction, blockers, sourceBounds);
    if (!slot) {
      return invalid(
        `There is no safe space ${mode.direction} of that figure in ${sectionLabel(sectionIndex)}: it would leave that section or overlap other content. Make room there first.`,
      );
    }
    return commitMove(board, component, from, slot, byId);
  }

  const { layout } = mode;

  // Every layout below is a single-section destination, so a figure taller than
  // one A4 section has no semantic placement left; exact/directional moves still
  // work inside the sections it already covers.
  if (size.height > section.height) {
    return invalid(
      `That figure is taller than one A4 page section, so it cannot be placed with layout "${layout}". Move it with dx/dy or a direction instead.`,
    );
  }

  if (layout === 'free_space') {
    // Nearest sensible space first: the figure's own position is the starting
    // point, so a figure that already stands clear stays exactly where it is.
    // A straddling figure that fits is brought fully into its own section.
    const maxX = section.x + section.width;
    const near = avoidCollisions(blockers, { x: from.x, y: from.y }, size, maxX);
    if (isFree(boxAt(near, size), blockers, section)) {
      return commitMove(board, component, from, near, byId);
    }
    const row = avoidCollisions(
      sectionBlockers,
      nextFreeSlotWithin(sectionBlockers, section),
      size,
      maxX,
    );
    if (isFree(boxAt(row, size), blockers, section)) {
      return commitMove(board, component, from, row, byId);
    }
    return invalid(
      `There is no free space left in ${sectionLabel(sectionIndex)} for that figure. Clear space in that section first.`,
    );
  }

  if (layout === 'page_end') {
    // Distinct from the bottom of the section: a fresh row after the lowest
    // content that stays in this section once the figure has moved away. Other
    // sections' content never affects this Y.
    const row = avoidCollisions(
      sectionBlockers,
      nextFreeSlotWithin(sectionBlockers, section),
      size,
      section.x + section.width,
    );
    if (isFree(boxAt(row, size), blockers, section)) {
      return commitMove(board, component, from, row, byId);
    }
    return invalid(
      `There is no room after the last content in ${sectionLabel(sectionIndex)}. Clear space there first.`,
    );
  }

  if ((PAGE_LAYOUTS as readonly string[]).includes(layout)) {
    const pageLayout = layout as PageLayout;
    // "Current page" is this single A4 section: no viewport, no neighbouring
    // section, and page_bottom is this section's own bottom.
    const slot = pageSlot(pageLayout, section, size, blockers);
    if (!slot) {
      return invalid(
        `There is no safe space at the ${pageLabel[pageLayout]} of ${sectionLabel(sectionIndex)}. Clear space there first.`,
      );
    }
    return commitMove(board, component, from, slot, byId);
  }

  if (layout === BETWEEN_LAYOUT) {
    // Two whole anchors, both in the figure's own section: the gap that is
    // measured is real scene space, so the figure is centred in it unchanged.
    const anchors = resolveBetweenAnchors(board.elements, mode.anchorId, mode.secondAnchorId);
    if ('error' in anchors) {
      return invalid(anchors.error);
    }
    if (
      anchors.first.some((element) => moved.has(element.id)) ||
      anchors.second.some((element) => moved.has(element.id))
    ) {
      return invalid(
        'One of those anchors belongs to the figure you are moving; name two other elements to sit between.',
      );
    }
    const firstBox = unionBBox(anchors.first.map(toBBox));
    const secondBox = unionBBox(anchors.second.map(toBBox));
    const anchorSection = betweenAnchorsSection(board.frame, firstBox, secondBox);
    if ('error' in anchorSection) {
      return invalid(anchorSection.error);
    }
    if (anchorSection.index !== sectionIndex) {
      return invalid(
        `Those anchors are not in ${sectionLabel(sectionIndex)}, the section the figure is on; a move stays in the figure's own section. Name two anchors in the same section as the figure.`,
      );
    }
    const anchorIds = new Set([...anchors.first, ...anchors.second].map((element) => element.id));
    const betweenBlockers = sceneGroups(board.elements)
      .filter(
        (group) =>
          !group.elements.some((element) => moved.has(element.id) || anchorIds.has(element.id)),
      )
      .map((group) => group.box);
    const placement = betweenElementsPlacement(firstBox, secondBox, size, betweenBlockers, section);
    if ('error' in placement) {
      return invalid(placement.error);
    }
    return commitMove(board, component, from, placement, byId);
  }

  // Element-relative: the anchor may be participant-owned, only the moving
  // figure has to be entirely the agent's own work.
  const anchorId = mode.anchorId;
  const anchorComponent = findComponentElements(board.elements, anchorId);
  if (anchorComponent.length === 0) {
    return invalid(`anchor_element_id "${anchorId}" was not found on this page.`);
  }
  if (anchorComponent.some((element) => moved.has(element.id))) {
    return invalid(
      'That anchor belongs to the figure you are moving; name a different element to sit against.',
    );
  }
  const anchorLayout = layout as AnchorLayout;
  // Only `inside_element` is measured against the one element it names; every
  // other side is measured against the whole anchor group.
  const single =
    anchorLayout === 'inside_element'
      ? anchorComponent.find((el) => el.id === anchorId)
      : undefined;
  const anchor = single ? toBBox(single) : unionBBox(anchorComponent.map(toBBox));
  if (insideBounds(anchor, from)) {
    return invalid(
      'That anchor sits inside the figure you are moving; name the element around it instead.',
    );
  }
  // The figure stays in its own section, so the anchor has to be there too. An
  // anchor in another section (or one straddling a boundary) would teleport the
  // figure across a page, so it is refused rather than guessed at.
  if (a4SectionIndexOfBox(board.frame, anchor) !== sectionIndex || !insideBounds(anchor, section)) {
    return invalid(
      `That anchor is not in ${sectionLabel(sectionIndex)}, the section the figure is on; a move stays in the figure's own section. Name an anchor in the same section.`,
    );
  }
  // The anchor is what the figure is placed against, so it never blocks it.
  const anchorGroup = unionBBox(anchorComponent.map(toBBox));
  const anchorBlockers = blockers.filter((box) => !sameBox(box, anchorGroup));

  if (anchorLayout === 'inside_element') {
    const fits =
      size.width <= anchor.width - INSIDE_PADDING * 2 &&
      size.height <= anchor.height - INSIDE_PADDING * 2;
    if (!fits) {
      return invalid(
        'That figure is bigger than the element it should sit inside, and a move never resizes it.',
      );
    }
    const inside = boxAt(insideBox(anchor, size), size);
    if (!insideBounds(inside, section) || anchorBlockers.some((box) => overlaps(inside, box, 0))) {
      return invalid(
        'That figure would overlap other content inside that element. Make room inside it first.',
      );
    }
    return commitMove(board, component, from, inside, byId);
  }

  // A destination beside the anchor must still fit the figure's own section.
  const slot = anchoredSlot(anchorLayout, anchor, from, anchorBlockers, section);
  if (!slot) {
    return invalid(
      `There is no safe space ${sideLabel[anchorLayout]} "${anchorId}" in ${sectionLabel(sectionIndex)} without overlapping other content or leaving the section. Make room there first.`,
    );
  }
  return commitMove(board, component, from, slot, byId);
};
