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
  resolveStrokeColor,
  toExcalidrawElements,
  type BoardContext,
} from '../agentElements';
import {
  MIN_SIDE_STRIP,
  anchoredElementId,
  findAnchorBox,
  fitToA4Bounds,
  readLayout,
  resolveExplicitOrFreePlacement,
  sceneBoxes,
  type BBox,
  type Size,
} from '../layoutEngine';

const TOOL_NAME = 'whiteboard_draw_graph';
/** A classroom plane that stays readable on a projector. */
const DEFAULT_WIDTH = 520;
const DEFAULT_HEIGHT = 400;
const MIN_WIDTH = 320;
const MIN_HEIGHT = 260;
const MAX_SERIES = 4;
const MAX_SERIES_POINTS = 200;
const MAX_MARKERS = 12;
/** More labels than this on one axis stop being readable. */
const MAX_TICKS = 10;
/** Safety cap on how many lines one axis may ever produce. */
const MAX_TICK_LINES = 60;
const MARGIN_LEFT = 46;
const MARGIN_RIGHT = 28;
const MARGIN_BOTTOM = 34;
const LEGEND_TOP = 8;
const LEGEND_ROW = 18;
const TICK_LENGTH = 4;
const TICK_FONT_SIZE = 14;
const AXIS_FONT_SIZE = 16;
const LABEL_FONT_SIZE = 14;
const MARKER_RADIUS = 4;
const GRID_COLOR = '#ced4da';
const TICK_COLOR = '#495057';
const AXIS_COLOR = '#1e1e1e';
const EPS = 1e-9;

type Point = { x: number; y: number };
type Domain = { xMin: number; xMax: number; yMin: number; yMax: number };

type SeriesInput = {
  points: [number, number][];
  label?: string;
  strokeColor: string;
  showPoints: boolean;
};

type MarkerInput = { x: number; y: number; label?: string; strokeColor: string };

const asNumber = (value: unknown): number | undefined => {
  if (typeof value === 'boolean' || value === null || value === '') {
    return undefined;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
};

const asText = (value: unknown): string | undefined => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text || undefined;
};

const inDomain = (value: number, min: number, max: number): boolean =>
  value >= min - EPS && value <= max + EPS;

const readDomain = (args: Record<string, unknown>): Domain | { error: string } => {
  const values = {
    xMin: asNumber(args.x_min),
    xMax: asNumber(args.x_max),
    yMin: asNumber(args.y_min),
    yMax: asNumber(args.y_max),
  };
  if (Object.values(values).some((value) => value === undefined)) {
    return { error: 'x_min, x_max, y_min and y_max must all be finite numbers.' };
  }
  const domain = values as Domain;
  if (domain.xMin >= domain.xMax || domain.yMin >= domain.yMax) {
    return { error: 'The domain must increase: x_min < x_max and y_min < y_max.' };
  }
  return domain;
};

const readPoint = (
  raw: unknown,
  domain: Domain,
  where: string,
): { point: [number, number] } | { error: string } => {
  if (!Array.isArray(raw) || raw.length !== 2) {
    return { error: `${where} must be an [x, y] pair.` };
  }
  const x = asNumber(raw[0]);
  const y = asNumber(raw[1]);
  if (x === undefined || y === undefined) {
    return { error: `${where} must be two finite numbers.` };
  }
  if (!inDomain(x, domain.xMin, domain.xMax) || !inDomain(y, domain.yMin, domain.yMax)) {
    return {
      error:
        `${where} is (${x}, ${y}), outside the declared domain ` +
        `x ${domain.xMin}..${domain.xMax}, y ${domain.yMin}..${domain.yMax}.`,
    };
  }
  return { point: [x, y] };
};

const readSeries = (
  raw: unknown,
  domain: Domain,
): { series: SeriesInput[] } | { error: string } => {
  if (raw === undefined || raw === null) {
    return { series: [] };
  }
  if (!Array.isArray(raw)) {
    return { error: 'series must be an array of { points } objects.' };
  }
  if (raw.length > MAX_SERIES) {
    return { error: `series holds at most ${MAX_SERIES} plotted lines, got ${raw.length}.` };
  }

  const series: SeriesInput[] = [];
  for (const [index, entry] of raw.entries()) {
    if (!entry || typeof entry !== 'object') {
      return { error: `Series ${index + 1} is not an object with a points array.` };
    }
    const record = entry as Record<string, unknown>;
    const points = record.points;
    if (!Array.isArray(points) || points.length === 0) {
      return { error: `Series ${index + 1} needs a non-empty points array of [x, y] pairs.` };
    }
    if (points.length > MAX_SERIES_POINTS) {
      return {
        error: `Series ${index + 1} has ${points.length} points; sample at most ${MAX_SERIES_POINTS}.`,
      };
    }
    const parsed: [number, number][] = [];
    for (const [pointIndex, rawPoint] of points.entries()) {
      const point = readPoint(rawPoint, domain, `Point ${pointIndex + 1} of series ${index + 1}`);
      if ('error' in point) {
        return point;
      }
      parsed.push(point.point);
    }
    const label = asText(record.label);
    series.push({
      points: parsed,
      label: label ? formatWhiteboardText(label) : undefined,
      strokeColor: resolveStrokeColor(record.stroke_color),
      showPoints: record.show_points === true,
    });
  }
  return { series };
};

const readMarkers = (
  raw: unknown,
  domain: Domain,
): { markers: MarkerInput[] } | { error: string } => {
  if (raw === undefined || raw === null) {
    return { markers: [] };
  }
  if (!Array.isArray(raw)) {
    return { error: 'markers must be an array of { x, y } objects.' };
  }
  if (raw.length > MAX_MARKERS) {
    return { error: `markers holds at most ${MAX_MARKERS} labelled points, got ${raw.length}.` };
  }

  const markers: MarkerInput[] = [];
  for (const [index, entry] of raw.entries()) {
    if (!entry || typeof entry !== 'object') {
      return { error: `Marker ${index + 1} is not an object with x and y.` };
    }
    const record = entry as Record<string, unknown>;
    const point = readPoint([record.x, record.y], domain, `Marker ${index + 1}`);
    if ('error' in point) {
      return point;
    }
    const label = asText(record.label);
    markers.push({
      x: point.point[0],
      y: point.point[1],
      label: label ? formatWhiteboardText(label) : undefined,
      strokeColor: resolveStrokeColor(record.stroke_color),
    });
  }
  return { markers };
};

/** The conventional 1/2/5 step that keeps `maxTicks` labels on a span. */
const niceStep = (span: number, maxTicks: number): number => {
  const rough = span / Math.max(1, maxTicks);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalised = rough / magnitude;
  const factor = normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10;
  return factor * magnitude;
};

/** A requested step is honoured unless it would crowd the axis. */
const readStep = (raw: unknown, span: number): number => {
  const minStep = niceStep(span, MAX_TICKS);
  const requested = asNumber(raw);
  return requested !== undefined && requested > 0 ? Math.max(requested, minStep) : minStep;
};

/** Multiples of `step` inside the domain, computed from the index so it stays exact. */
const tickValues = (min: number, max: number, step: number): number[] => {
  const values: number[] = [];
  const first = Math.ceil(min / step - EPS);
  const last = Math.floor(max / step + EPS);
  for (let index = first; index <= last && values.length < MAX_TICK_LINES; index++) {
    values.push(index * step);
  }
  return values;
};

/** Labels keep at most two digits more than the step needs, so 0.30000000000000004 reads 0.3. */
const tickFormatter = (step: number): ((value: number) => string) => {
  const decimals = Math.min(6, Math.max(0, Math.ceil(-Math.log10(step)) + 1));
  return (value: number) => {
    const rounded = Number(value.toFixed(decimals));
    return String(Object.is(rounded, -0) ? 0 : rounded);
  };
};

const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(value, Math.max(low, high)));

const readSize = (args: Record<string, unknown>, frame: BBox): Size => {
  const width = asNumber(args.width);
  const height = asNumber(args.height);
  return fitToA4Bounds(
    {
      width: Math.max(MIN_WIDTH, width !== undefined && width > 0 ? width : DEFAULT_WIDTH),
      height: Math.max(MIN_HEIGHT, height !== undefined && height > 0 ? height : DEFAULT_HEIGHT),
    },
    frame,
  );
};

const readAxisLabel = (raw: unknown, fallback: string): string => {
  const text = asText(raw);
  return text ? formatWhiteboardText(text) : fallback;
};

type GraphOptions = {
  showGrid: boolean;
  xStep?: unknown;
  yStep?: unknown;
  xLabel: string;
  yLabel: string;
};

/** One native stroke between two absolute points. */
const strokeSkeleton = (
  from: Point,
  to: Point,
  props: Record<string, unknown>,
  data: unknown,
): Record<string, unknown> => {
  const x = Math.round(Math.min(from.x, to.x));
  const y = Math.round(Math.min(from.y, to.y));
  return {
    id: agentElementId(),
    type: 'line',
    x,
    y,
    width: Math.round(Math.abs(to.x - from.x)),
    height: Math.round(Math.abs(to.y - from.y)),
    points: [
      [Math.round(from.x) - x, Math.round(from.y) - y],
      [Math.round(to.x) - x, Math.round(to.y) - y],
    ],
    strokeColor: AXIS_COLOR,
    strokeWidth: 1,
    customData: data,
    ...props,
  };
};

/** One native polyline for a whole series, with explicit points so it is never a guess. */
const polylineSkeleton = (
  pixels: readonly Point[],
  strokeColor: string,
  data: unknown,
): Record<string, unknown> => {
  const xs = pixels.map((point) => Math.round(point.x));
  const ys = pixels.map((point) => Math.round(point.y));
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    id: agentElementId(),
    type: 'line',
    x,
    y,
    width: Math.max(...xs) - x,
    height: Math.max(...ys) - y,
    points: xs.map((px, index) => [px - x, ys[index] - y]),
    strokeColor,
    strokeWidth: 2,
    customData: data,
  };
};

const markerSkeleton = (
  at: Point,
  strokeColor: string,
  data: unknown,
): Record<string, unknown> => ({
  id: agentElementId(),
  type: 'ellipse',
  x: Math.round(at.x - MARKER_RADIUS),
  y: Math.round(at.y - MARKER_RADIUS),
  width: MARKER_RADIUS * 2,
  height: MARKER_RADIUS * 2,
  strokeColor,
  backgroundColor: strokeColor,
  fillStyle: 'solid',
  strokeWidth: 1,
  customData: data,
});

/**
 * Every element of the plane, positioned inside one outer box: grid behind the
 * axes, then the plotted series, then the markers, then all of the text.
 */
const graphSkeletons = (
  origin: Point,
  size: Size,
  domain: Domain,
  series: readonly SeriesInput[],
  markers: readonly MarkerInput[],
  options: GraphOptions,
  data: unknown,
): unknown[] => {
  const legendRows = series.filter((entry) => entry.label).length;
  const top = legendRows > 0 ? LEGEND_TOP + legendRows * LEGEND_ROW + 6 : 16;
  const plot: BBox = {
    x: origin.x + MARGIN_LEFT,
    y: origin.y + top,
    width: Math.max(1, size.width - MARGIN_LEFT - MARGIN_RIGHT),
    height: Math.max(1, size.height - top - MARGIN_BOTTOM),
  };
  const box: BBox = { x: origin.x, y: origin.y, width: size.width, height: size.height };
  const toPixelX = (value: number) =>
    plot.x + ((value - domain.xMin) / (domain.xMax - domain.xMin)) * plot.width;
  const toPixelY = (value: number) =>
    plot.y + plot.height - ((value - domain.yMin) / (domain.yMax - domain.yMin)) * plot.height;

  // The axes sit on y=0 and x=0, or on the edge nearest zero when it is not in range.
  const axisY = toPixelY(clamp(0, domain.yMin, domain.yMax));
  const axisX = toPixelX(clamp(0, domain.xMin, domain.xMax));
  const zeroInDomain = domain.xMin <= 0 && 0 <= domain.xMax && domain.yMin <= 0 && 0 <= domain.yMax;

  const xStep = readStep(options.xStep, domain.xMax - domain.xMin);
  const yStep = readStep(options.yStep, domain.yMax - domain.yMin);
  const xFormat = tickFormatter(xStep);
  const yFormat = tickFormatter(yStep);
  const xTicks = tickValues(domain.xMin, domain.xMax, xStep);
  const yTicks = tickValues(domain.yMin, domain.yMax, yStep);

  const placeText = (text: string, at: Point, fontSize: number, color: string) => {
    const metrics = measureText(text, fontSize, 12);
    return {
      id: agentElementId(),
      type: 'text',
      x: Math.round(clamp(at.x, box.x, box.x + box.width - metrics.width)),
      y: Math.round(clamp(at.y, box.y, box.y + box.height - metrics.height)),
      width: metrics.width,
      height: metrics.height,
      text,
      fontSize,
      fontFamily: AGENT_FONT_FAMILY,
      strokeColor: color,
      textAlign: 'left',
      verticalAlign: 'top',
      customData: data,
    };
  };

  const grid: unknown[] = [];
  if (options.showGrid) {
    const gridProps = { strokeColor: GRID_COLOR, strokeWidth: 1, roughness: 0 };
    for (const tick of xTicks) {
      const px = toPixelX(tick);
      if (Math.abs(px - axisX) < 1) {
        continue;
      }
      grid.push(
        strokeSkeleton({ x: px, y: plot.y }, { x: px, y: plot.y + plot.height }, gridProps, data),
      );
    }
    for (const tick of yTicks) {
      const py = toPixelY(tick);
      if (Math.abs(py - axisY) < 1) {
        continue;
      }
      grid.push(
        strokeSkeleton({ x: plot.x, y: py }, { x: plot.x + plot.width, y: py }, gridProps, data),
      );
    }
  }

  // Positive x runs right and positive y runs up, so both arrows point that way.
  const axes = [
    strokeSkeleton(
      { x: plot.x, y: axisY },
      { x: plot.x + plot.width, y: axisY },
      { type: 'arrow' },
      data,
    ),
    strokeSkeleton(
      { x: axisX, y: plot.y + plot.height },
      { x: axisX, y: plot.y },
      { type: 'arrow' },
      data,
    ),
  ];

  const ticks: unknown[] = [];
  for (const tick of xTicks) {
    const px = toPixelX(tick);
    ticks.push(
      strokeSkeleton(
        { x: px, y: axisY - TICK_LENGTH / 2 },
        { x: px, y: axisY + TICK_LENGTH / 2 },
        { strokeWidth: 1 },
        data,
      ),
    );
  }
  for (const tick of yTicks) {
    const py = toPixelY(tick);
    ticks.push(
      strokeSkeleton(
        { x: axisX - TICK_LENGTH / 2, y: py },
        { x: axisX + TICK_LENGTH / 2, y: py },
        { strokeWidth: 1 },
        data,
      ),
    );
  }

  const plotted: unknown[] = [];
  for (const entry of series) {
    const pixels = entry.points.map(([x, y]) => ({ x: toPixelX(x), y: toPixelY(y) }));
    if (pixels.length > 1) {
      plotted.push(polylineSkeleton(pixels, entry.strokeColor, data));
    }
    if (entry.showPoints || pixels.length === 1) {
      for (const pixel of pixels) {
        plotted.push(markerSkeleton(pixel, entry.strokeColor, data));
      }
    }
  }
  for (const marker of markers) {
    plotted.push(
      markerSkeleton({ x: toPixelX(marker.x), y: toPixelY(marker.y) }, marker.strokeColor, data),
    );
  }

  const texts: unknown[] = [];
  for (const tick of xTicks) {
    const px = toPixelX(tick);
    const metrics = measureText(xFormat(tick), TICK_FONT_SIZE, 12);
    texts.push(
      placeText(
        xFormat(tick),
        { x: px - metrics.width / 2, y: axisY + TICK_LENGTH },
        TICK_FONT_SIZE,
        TICK_COLOR,
      ),
    );
  }
  for (const tick of yTicks) {
    // The origin is labelled once, by the x axis.
    if (zeroInDomain && Math.abs(tick) < EPS) {
      continue;
    }
    const metrics = measureText(yFormat(tick), TICK_FONT_SIZE, 12);
    texts.push(
      placeText(
        yFormat(tick),
        { x: axisX - TICK_LENGTH - metrics.width, y: toPixelY(tick) - metrics.height / 2 },
        TICK_FONT_SIZE,
        TICK_COLOR,
      ),
    );
  }

  // Axis names hug the arrow tips, above the x axis and beside the y axis.
  const xLabelMetrics = measureText(options.xLabel, AXIS_FONT_SIZE, 12);
  texts.push(
    placeText(
      options.xLabel,
      { x: plot.x + plot.width - xLabelMetrics.width, y: axisY - xLabelMetrics.height - 2 },
      AXIS_FONT_SIZE,
      AXIS_COLOR,
    ),
  );
  texts.push(placeText(options.yLabel, { x: axisX + 6, y: plot.y }, AXIS_FONT_SIZE, AXIS_COLOR));

  // A compact legend in the reserved top margin, one row per labelled series.
  const legend: unknown[] = [];
  let legendY = box.y + LEGEND_TOP;
  for (const entry of series) {
    if (!entry.label) {
      continue;
    }
    const metrics = measureText(entry.label, LABEL_FONT_SIZE, 12);
    legend.push(
      strokeSkeleton(
        { x: box.x, y: legendY + metrics.height / 2 },
        { x: box.x + 18, y: legendY + metrics.height / 2 },
        { strokeColor: entry.strokeColor, strokeWidth: 2 },
        data,
      ),
      placeText(entry.label, { x: box.x + 24, y: legendY }, LABEL_FONT_SIZE, entry.strokeColor),
    );
    legendY += LEGEND_ROW;
  }

  for (const marker of markers) {
    if (!marker.label) {
      continue;
    }
    const metrics = measureText(marker.label, LABEL_FONT_SIZE, 12);
    texts.push(
      placeText(
        marker.label,
        {
          x: toPixelX(marker.x) + MARKER_RADIUS + 4,
          y: toPixelY(marker.y) - metrics.height / 2,
        },
        LABEL_FONT_SIZE,
        marker.strokeColor,
      ),
    );
  }

  return [...grid, ...axes, ...ticks, ...plotted, ...legend, ...texts];
};

/**
 * `whiteboard_draw_graph`: an editable coordinate plane with axes, ticks, grid,
 * native polyline series and labelled points. The model samples its own
 * functions; there is no expression evaluator here.
 */
export const executeWhiteboardDrawGraphTool = async (
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const domain = readDomain(args);
  if ('error' in domain) {
    return invalid(domain.error);
  }
  const series = readSeries(args.series, domain);
  if ('error' in series) {
    return invalid(series.error);
  }
  const markers = readMarkers(args.markers, domain);
  if ('error' in markers) {
    return invalid(markers.error);
  }

  const lookup = await ensureBoardOpen();
  if ('error' in lookup) {
    return invalid(lookup.error);
  }
  const context = lookup.board;

  const data = asCustomData(agentCustomData(TOOL_NAME));
  const layout = readLayout(args.layout ?? args.placement);
  const anchorId = anchoredElementId(layout, args.anchor_element_id);
  // An anchor group centred on the page is moved to the edge when the graph
  // needs the room beside it, so both blocks share one row.
  const shift = rebalanceAnchorForSideBySide(
    context,
    layout,
    args.anchor_element_id,
    MIN_SIDE_STRIP,
  );
  const board: BoardContext = shift ? { ...context, elements: shift.elements } : context;
  const anchor = shift?.anchor ?? findAnchorBox(board.elements, args.anchor_element_id, layout);

  const size = readSize(args, board.frame);
  // The whole plane is placed once, here; nothing inside it is moved again.
  const origin = resolveExplicitOrFreePlacement(
    sceneBoxes(board.elements, anchorId),
    board.frame,
    size,
    args.x,
    args.y,
    layout,
    anchor,
    { centered: true },
  );

  const skeletons = graphSkeletons(
    origin,
    size,
    domain,
    series.series,
    markers.markers,
    {
      showGrid: args.show_grid !== false,
      xStep: args.x_tick_step,
      yStep: args.y_tick_step,
      xLabel: readAxisLabel(args.x_axis_label, 'x'),
      yLabel: readAxisLabel(args.y_axis_label, 'y'),
    },
    data,
  );

  const elements: ExcalidrawElement[] = await toExcalidrawElements(skeletons, TOOL_NAME);
  if (
    !commitAgentElements(context, [...elements, ...(shift?.changes ?? [])], {
      toolName: TOOL_NAME,
    })
  ) {
    return invalid('The whiteboard refused the write.');
  }

  return drawnResult(elements, board.frame);
};
