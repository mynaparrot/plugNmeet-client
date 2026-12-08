import { AGENT_FONT_FAMILY, agentElementId, measureText, wrapTextToWidth } from '../agentElements';
import { clamp, dataValueFormatter } from '../figureScale';
import { fitToA4Bounds, type BBox, type Size } from '../layoutEngine';

/*
 * Pie geometry, percentages and legend layout for `whiteboard_draw_chart`. The
 * model supplies categories and values only; every pixel here is derived from
 * them, so a pie is reproducible and never hand-positioned.
 */

/** Solid categories, always in this order, so the same data always reads the same. */
const PIE_PALETTE = [
  '#1971c2',
  '#e03131',
  '#2f9e44',
  '#f08c00',
  '#6741d9',
  '#0c8599',
  '#c2255c',
  '#846358',
  '#5c940d',
  '#495057',
  '#4c6ef5',
  '#e8590c',
];

const PAD = 12;
const TITLE_FONT_SIZE = 18;
const LEGEND_FONT_SIZE = 14;
const DETAIL_FONT_SIZE = 13;
const SWATCH = 12;
const SWATCH_GAP = 8;
const DETAIL_GAP = 12;
const ROW_GAP = 6;
const PIE_LEGEND_GAP = 18;
/** A pie needs to stay big enough to read its slices. */
const MIN_PIE = 140;
const LABEL_COLUMN_RATIO = 0.32;
const MIN_LABEL_COLUMN = 80;
const MAX_LABEL_COLUMN = 220;
/** One arc point every 8 degrees: enough for a smooth edge, bounded in count. */
const ARC_SEGMENT_DEGREES = 8;
const MIN_ARC_STEPS = 4;
const MAX_ARC_STEPS = 48;
const TEXT_COLOR = '#1e1e1e';
const DETAIL_COLOR = '#495057';
/** 12 o'clock; sectors sweep clockwise in screen coordinates. */
const START_ANGLE = -Math.PI / 2;

type Entry = { label: string; value: number };
type Point = { x: number; y: number };
type Metrics = { width: number; height: number };

export type PieOptions = {
  title?: string;
  showValues: boolean;
  showPercentages: boolean;
};

type PieRow = { label: string; labelMetrics: Metrics; detail: string; detailMetrics: Metrics };

type PieMeasure = {
  titleText?: string;
  titleMetrics?: Metrics;
  rows: PieRow[];
  legendWidth: number;
  legendHeight: number;
  /** Top padding plus the title band. */
  headerHeight: number;
  bodyHeight: number;
  diameter: number;
};

/** Pie values are parts of one whole: non-negative, finite, and adding up. */
export const pieValueError = (entries: readonly Entry[]): string | undefined => {
  const negative = entries.find((entry) => entry.value < 0);
  if (negative) {
    return `A pie cannot hold the negative value ${dataValueFormatter(negative.value)} for "${negative.label}". Use chart_type "bar" for values below zero.`;
  }
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  if (!Number.isFinite(total)) {
    return 'The pie values add up to a number too large to draw. Use smaller values.';
  }
  if (total <= 0) {
    return 'The pie values add up to zero, so there are no slices to draw. Give at least one category a value above zero.';
  }
  return undefined;
};

/**
 * Percentages are allocated in tenths of a percent by largest remainder, so the
 * printed values always add up to exactly 100.0%. Ties keep the input order, and
 * a zero category always reads 0.0%.
 */
export const percentTenths = (entries: readonly Entry[], total: number): number[] => {
  const tenths = entries.map((entry) => Math.floor((entry.value / total) * 1000));
  const positive = entries
    .map((entry, index) => ({ index, exact: (entry.value / total) * 1000 }))
    .filter((item) => item.exact > 0)
    .sort((left, right) => {
      const byRemainder =
        right.exact - Math.floor(right.exact) - (left.exact - Math.floor(left.exact));
      return byRemainder !== 0 ? byRemainder : left.index - right.index;
    });
  if (positive.length === 0) {
    return tenths;
  }
  const missing = 1000 - tenths.reduce((sum, value) => sum + value, 0);
  for (let step = 0; step < missing; step++) {
    tenths[positive[step % positive.length].index] += 1;
  }
  return tenths;
};

const formatPercent = (tenths: number): string => `${(tenths / 10).toFixed(1)}%`;

/** A legend row reads `value (percent)`, or just the parts that were asked for. */
const rowDetail = (entry: Entry, tenths: number, options: PieOptions): string => {
  const printed = [
    options.showValues ? dataValueFormatter(entry.value) : '',
    options.showPercentages ? formatPercent(tenths) : '',
  ].filter(Boolean);
  return printed.length === 2 ? `${printed[0]} (${printed[1]})` : (printed[0] ?? '');
};

const labelColumn = (width: number): number =>
  clamp(Math.round((width - PAD * 2) * LABEL_COLUMN_RATIO), MIN_LABEL_COLUMN, MAX_LABEL_COLUMN);

/** Everything a pie prints, measured at the size it will draw at. */
const measurePie = (size: Size, entries: readonly Entry[], options: PieOptions): PieMeasure => {
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  const tenths = percentTenths(entries, total);

  const titleText = options.title
    ? wrapTextToWidth(options.title, TITLE_FONT_SIZE, size.width - PAD * 2)
    : undefined;
  const titleMetrics = titleText ? measureText(titleText, TITLE_FONT_SIZE, 12) : undefined;
  const headerHeight = PAD + (titleMetrics ? titleMetrics.height + 12 : 0);

  const details = entries.map((entry, index) => rowDetail(entry, tenths[index], options));
  const detailMetrics = details.map((text) => measureText(text, DETAIL_FONT_SIZE, 12));
  const detailWidth = detailMetrics.reduce((widest, current) => Math.max(widest, current.width), 0);
  const column = labelColumn(size.width);

  const rows = entries.map((entry, index) => {
    const label = wrapTextToWidth(entry.label, LEGEND_FONT_SIZE, column);
    return {
      label,
      labelMetrics: measureText(label, LEGEND_FONT_SIZE, 12),
      detail: details[index],
      detailMetrics: detailMetrics[index],
    };
  });

  const legendWidth = SWATCH + SWATCH_GAP + column + (detailWidth ? DETAIL_GAP + detailWidth : 0);
  const legendHeight =
    rows.reduce(
      (height, row) =>
        height + Math.max(SWATCH, row.labelMetrics.height, row.detailMetrics.height) + ROW_GAP,
      0,
    ) - ROW_GAP;

  const bodyHeight = size.height - headerHeight - PAD;
  const diameter = Math.min(size.width - PAD * 2 - legendWidth - PIE_LEGEND_GAP, bodyHeight);

  return {
    titleText,
    titleMetrics,
    rows,
    legendWidth,
    legendHeight,
    headerHeight,
    bodyHeight,
    diameter,
  };
};

/** Width and height a pie of these categories needs before any clamping. */
const requiredBox = (measured: PieMeasure): Size => ({
  width: PAD * 2 + MIN_PIE + PIE_LEGEND_GAP + measured.legendWidth,
  height: measured.headerHeight + Math.max(MIN_PIE, measured.legendHeight) + PAD,
});

/** What a pie needs when it is measured at exactly `size`, so a fit can be checked. */
export const pieRequiredBox = (size: Size, entries: readonly Entry[], options: PieOptions): Size =>
  requiredBox(measurePie(size, entries, options));

/** Growth passes: the label column grows with the width, so they converge quickly. */
const MAX_FIT_PASSES = 10;

/**
 * The size the pie draws at: wide enough for a readable pie beside its legend
 * and tall enough for the taller of the two. A wider pie holds a wider label
 * column, so growing the box can raise the size it needs again: the box is
 * remeasured until it fits at its own size, and A4 bounds the growth. A legend
 * no page can hold is refused before the write instead of being clamped into
 * overlapping rows.
 */
export const fitPieToContent = (
  requested: Size,
  entries: readonly Entry[],
  options: PieOptions,
  frame: BBox,
): { size: Size } | { error: string } => {
  let size = requested;
  let measured = measurePie(size, entries, options);
  for (let pass = 0; pass < MAX_FIT_PASSES; pass++) {
    const need = requiredBox(measured);
    if (size.width >= need.width && size.height >= need.height) {
      break;
    }
    const roomy = fitToA4Bounds(
      { width: Math.max(size.width, need.width), height: Math.max(size.height, need.height) },
      frame,
    );
    // A4 refuses to grow it any further: the guard below names the shortfall.
    if (roomy.width === size.width && roomy.height === size.height) {
      break;
    }
    size = roomy;
    measured = measurePie(size, entries, options);
  }

  // Measured at the size that is returned, never at an earlier pass.
  const need = requiredBox(measured);
  if (size.width < need.width || size.height < need.height) {
    return {
      error:
        `This pie chart needs about ${Math.round(need.width)}x${Math.round(need.height)}px for ` +
        `${entries.length} categories and their legend, but the page holds ` +
        `${size.width}x${size.height}. Use fewer categories or shorter labels.`,
    };
  }
  return { size };
};

/** A closed wedge: the centre, the sampled arc, and back to the centre. */
const sectorPoints = (
  centre: Point,
  radius: number,
  startFraction: number,
  sweepFraction: number,
): Point[] => {
  const steps = clamp(
    Math.ceil(sweepFraction * (360 / ARC_SEGMENT_DEGREES)),
    MIN_ARC_STEPS,
    MAX_ARC_STEPS,
  );
  const at = (fraction: number): Point => {
    const angle = START_ANGLE + fraction * Math.PI * 2;
    return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
  };

  const points: Point[] = [centre];
  for (let step = 0; step <= steps; step++) {
    points.push(at(startFraction + (sweepFraction * step) / steps));
  }
  points.push(centre);
  return points;
};

/** One filled native polygon, no stroke of its own colour showing between slices. */
const sectorSkeleton = (points: readonly Point[], color: string, data: unknown) => {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const x = Math.round(Math.min(...xs));
  const y = Math.round(Math.min(...ys));
  return {
    id: agentElementId(),
    type: 'line',
    x,
    y,
    width: Math.round(Math.max(...xs) - x),
    height: Math.round(Math.max(...ys) - y),
    points: points.map((point) => [point.x - x, point.y - y]),
    strokeColor: color,
    backgroundColor: color,
    fillStyle: 'solid',
    strokeWidth: 1,
    polygon: true,
    customData: data,
  };
};

const swatchSkeleton = (at: Point, color: string, data: unknown) => ({
  id: agentElementId(),
  type: 'rectangle',
  x: Math.round(at.x),
  y: Math.round(at.y),
  width: SWATCH,
  height: SWATCH,
  strokeColor: color,
  backgroundColor: color,
  fillStyle: 'solid',
  strokeWidth: 1,
  roughness: 0,
  customData: data,
});

const textSkeleton = (
  text: string,
  at: Point,
  fontSize: number,
  textColor: string,
  data: unknown,
) => {
  const metrics = measureText(text, fontSize, 12);
  return {
    id: agentElementId(),
    type: 'text',
    x: Math.round(at.x),
    y: Math.round(at.y),
    width: metrics.width,
    height: metrics.height,
    text,
    fontSize,
    fontFamily: AGENT_FONT_FAMILY,
    strokeColor: textColor,
    textAlign: 'left' as const,
    verticalAlign: 'top' as const,
    customData: data,
  };
};

/**
 * Every element of the pie figure inside one outer box: the title, the pie
 * beside its legend, and the legend rows last so their text stays on top.
 */
export const pieSkeletons = (
  origin: Point,
  size: Size,
  entries: readonly Entry[],
  options: PieOptions,
  data: unknown,
): unknown[] => {
  const {
    titleText,
    titleMetrics,
    rows,
    legendWidth,
    legendHeight,
    headerHeight,
    bodyHeight,
    diameter,
  } = measurePie(size, entries, options);

  const box: BBox = { x: origin.x, y: origin.y, width: size.width, height: size.height };
  const bodyTop = box.y + headerHeight;
  const pieLeft = box.x + PAD;
  const pieTop = bodyTop + (bodyHeight - diameter) / 2;
  const centre = { x: pieLeft + diameter / 2, y: pieTop + diameter / 2 };
  const radius = diameter / 2;
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  const colorOf = (index: number) => PIE_PALETTE[index % PIE_PALETTE.length];

  const slices: unknown[] = [];
  const positive = entries.reduce((count, entry) => count + (entry.value > 0 ? 1 : 0), 0);
  if (positive === 1) {
    // One category holds the whole circle: a native ellipse reads better than a
    // sampled polygon that has to close on itself.
    const index = entries.findIndex((entry) => entry.value > 0);
    const color = colorOf(index);
    slices.push({
      id: agentElementId(),
      type: 'ellipse',
      x: Math.round(pieLeft),
      y: Math.round(pieTop),
      width: Math.round(diameter),
      height: Math.round(diameter),
      strokeColor: color,
      backgroundColor: color,
      fillStyle: 'solid',
      strokeWidth: 1,
      customData: data,
    });
  } else {
    let swept = 0;
    for (const [index, entry] of entries.entries()) {
      const sweep = entry.value / total;
      const start = swept;
      swept += sweep;
      if (!(entry.value > 0)) {
        // A zero category keeps its legend row but has no sector.
        continue;
      }
      slices.push(sectorSkeleton(sectorPoints(centre, radius, start, sweep), colorOf(index), data));
    }
  }

  const legend: unknown[] = [];
  const legendLeft = pieLeft + diameter + PIE_LEGEND_GAP;
  const detailRight = legendLeft + legendWidth;
  let rowTop = bodyTop + (bodyHeight - legendHeight) / 2;
  for (const [index, row] of rows.entries()) {
    const rowHeight = Math.max(SWATCH, row.labelMetrics.height, row.detailMetrics.height);
    legend.push(
      swatchSkeleton({ x: legendLeft, y: rowTop + (rowHeight - SWATCH) / 2 }, colorOf(index), data),
      textSkeleton(
        row.label,
        {
          x: legendLeft + SWATCH + SWATCH_GAP,
          y: rowTop + (rowHeight - row.labelMetrics.height) / 2,
        },
        LEGEND_FONT_SIZE,
        TEXT_COLOR,
        data,
      ),
    );
    if (row.detail) {
      legend.push(
        textSkeleton(
          row.detail,
          {
            x: detailRight - row.detailMetrics.width,
            y: rowTop + (rowHeight - row.detailMetrics.height) / 2,
          },
          DETAIL_FONT_SIZE,
          DETAIL_COLOR,
          data,
        ),
      );
    }
    rowTop += rowHeight + ROW_GAP;
  }

  const title: unknown[] = [];
  if (titleText && titleMetrics) {
    title.push(
      textSkeleton(
        titleText,
        { x: box.x + (box.width - titleMetrics.width) / 2, y: box.y + PAD },
        TITLE_FONT_SIZE,
        TEXT_COLOR,
        data,
      ),
    );
  }

  return [...title, ...slices, ...legend];
};
