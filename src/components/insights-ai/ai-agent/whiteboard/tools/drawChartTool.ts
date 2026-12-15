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
  wrapTextToWidth,
  type BoardContext,
} from '../agentElements';
import {
  EPS,
  asNumber,
  asText,
  clamp,
  dataValueFormatter,
  niceStep,
  tickFormatter,
  tickValues,
} from '../figureScale';
import {
  MIN_SIDE_STRIP,
  anchoredElementId,
  findAnchorBox,
  fitToA4Bounds,
  readLayout,
  resolveExplicitOrFreePlacement,
  sceneBoxes,
  sceneContainerBoxes,
  type BBox,
  type Size,
} from '../layoutEngine';
import { fitPieToContent, pieSkeletons, pieValueError, type PieOptions } from './pieChart';

const TOOL_NAME = 'whiteboard_draw_chart';
/** A categorical chart that stays readable on a projector. */
const DEFAULT_WIDTH = 520;
const DEFAULT_HEIGHT = 380;
const MIN_WIDTH = 320;
const MIN_HEIGHT = 260;
const MIN_ENTRIES = 2;
const MAX_ENTRIES = 12;
/** Categories are names, not sentences: longer labels stop reading as a category. */
const MAX_CATEGORY_LENGTH = 40;
const MAX_TITLE_LENGTH = 80;
const MAX_AXIS_LABEL_LENGTH = 40;
/** More value-axis labels than this crowd a short plot. */
const MAX_TICKS = 6;
const MAX_TICK_LINES = 40;
const MARGIN_RIGHT = 24;
const TICK_LENGTH = 4;
const TICK_FONT_SIZE = 14;
const AXIS_FONT_SIZE = 15;
const TITLE_FONT_SIZE = 18;
const VALUE_FONT_SIZE = 13;
/** Breathing room between a value label and the mark or axis it labels. */
const VALUE_LABEL_GAP = 4;
const CATEGORY_FONT_SIZE = 14;
/** Narrowest slot a category label may wrap in before the chart grows wider. */
const MIN_CATEGORY_SLOT = 40;
/** Breathing room between two category slots. */
const CATEGORY_SLOT_GAP = 6;
/** A plot shorter than this cannot show a scale at all. */
const MIN_PLOT_HEIGHT = 40;
/** Vertical space tick labels leave each other, so neighbours never touch. */
const TICK_LABEL_GAP = 2;
const MARKER_RADIUS = 4;
const BAR_SLOT_RATIO = 0.6;
const GRID_COLOR = '#ced4da';
const TICK_COLOR = '#495057';
const AXIS_COLOR = '#1e1e1e';

const CHART_TYPES = ['bar', 'line', 'pie'] as const;

type ChartType = (typeof CHART_TYPES)[number];
/** The two chart types that carry axes; a pie has neither. */
type AxisChartType = Exclude<ChartType, 'pie'>;
type Entry = { label: string; value: number };
type Point = { x: number; y: number };
type ValueDomain = { min: number; max: number };

const readChartType = (raw: unknown): ChartType | undefined =>
  (CHART_TYPES as readonly string[]).includes(String(raw)) ? (raw as ChartType) : undefined;

const readEntries = (raw: unknown): { entries: Entry[] } | { error: string } => {
  if (!Array.isArray(raw)) {
    return { error: 'data must be an array of { label, value } entries.' };
  }
  if (raw.length < MIN_ENTRIES || raw.length > MAX_ENTRIES) {
    return {
      error: `data holds ${MIN_ENTRIES}-${MAX_ENTRIES} categories, got ${raw.length}.`,
    };
  }

  const entries: Entry[] = [];
  for (const [index, entry] of raw.entries()) {
    const where = `Category ${index + 1}`;
    if (!entry || typeof entry !== 'object') {
      return { error: `${where} is not a { label, value } object.` };
    }
    const record = entry as Record<string, unknown>;
    const label = asText(record.label);
    if (!label) {
      return { error: `${where} needs a non-empty label.` };
    }
    if ([...label].length > MAX_CATEGORY_LENGTH) {
      return {
        error: `${where}'s label is ${[...label].length} characters; keep it to ${MAX_CATEGORY_LENGTH}.`,
      };
    }
    const value = asNumber(record.value);
    if (value === undefined) {
      return { error: `${where} needs a finite numeric value.` };
    }
    entries.push({ label: formatWhiteboardText(label), value });
  }
  return { entries };
};

const readLabel = (
  raw: unknown,
  fallback: string | undefined,
  maxLength: number,
  where: string,
): { label?: string } | { error: string } => {
  const text = asText(raw);
  if (!text) {
    return { label: fallback };
  }
  if ([...text].length > maxLength) {
    return { error: `${where} is ${[...text].length} characters; keep it to ${maxLength}.` };
  }
  return { label: formatWhiteboardText(text) };
};

/**
 * Bars read against a zero baseline, so their range always includes zero; a line
 * shows the data's own range. A flat range is padded so the marks and their
 * ticks still show a scale instead of one collapsed line.
 */
const valueDomain = (type: AxisChartType, entries: readonly Entry[]): ValueDomain => {
  const values = entries.map((entry) => entry.value);
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const min = type === 'bar' ? Math.min(0, lowest) : lowest;
  const max = type === 'bar' ? Math.max(0, highest) : highest;
  if (max - min > EPS) {
    return { min, max };
  }
  if (type === 'bar') {
    // Every value is zero: keep the baseline at the bottom of a 0..1 scale.
    return { min: 0, max: 1 };
  }
  const pad = Math.abs(min) > 0 ? Math.abs(min) * 0.1 : 0.5;
  return { min: min - pad, max: max + pad };
};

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

/** One native stroke between two absolute points. */
const strokeSkeleton = (
  from: Point,
  to: Point,
  strokeColor: string,
  strokeWidth: number,
  data: unknown,
  props: Record<string, unknown> = {},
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
    strokeColor,
    strokeWidth,
    customData: data,
    ...props,
  };
};

/** One native polyline for the whole series, with explicit points. */
const polylineSkeleton = (
  pixels: readonly Point[],
  strokeColor: string,
  data: unknown,
): Record<string, unknown> => {
  const xs = pixels.map((point) => point.x);
  const ys = pixels.map((point) => point.y);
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

type ChartOptions = {
  title?: string;
  xLabel?: string;
  yLabel?: string;
  showValues: boolean;
  showGrid: boolean;
};

type Metrics = { width: number; height: number };

/** Everything the chart prints, measured from the size it will draw at. */
type ChartMeasure = {
  domain: ValueDomain;
  formatTick: (value: number) => string;
  ticks: number[];
  tickMetrics: Metrics[];
  /** Left edge of the plot before it is clamped to a share of the box width. */
  tickLeft: number;
  left: number;
  plotWidth: number;
  slot: number;
  categoryLabels: string[];
  categoryMetrics: Metrics[];
  categoryHeight: number;
  titleText?: string;
  titleMetrics?: Metrics;
  yLabelMetrics?: Metrics;
  xLabelMetrics?: Metrics;
  valueTexts: string[];
  valueMetrics: Metrics[];
  topValueBand: number;
  bottomValueBand: number;
  top: number;
  bottom: number;
  /** Shortest plot in which the value ticks still keep apart. */
  minPlotHeight: number;
};

const measureChart = (
  size: Size,
  type: AxisChartType,
  entries: readonly Entry[],
  options: ChartOptions,
): ChartMeasure => {
  const domain = valueDomain(type, entries);
  const step = niceStep(domain.max - domain.min, MAX_TICKS);
  const formatTick = tickFormatter(step);
  const ticks = tickValues(domain.min, domain.max, step, MAX_TICK_LINES);
  if (ticks.length === 0) {
    // A domain narrower than one step still gets its own endpoints.
    ticks.push(domain.min, domain.max);
  }

  const tickMetrics = ticks.map((tick) => measureText(formatTick(tick), TICK_FONT_SIZE, 12));
  const tickLeft = Math.max(...tickMetrics.map((metrics) => metrics.width)) + TICK_LENGTH + 8;
  // A very wide tick label clamps inside the box instead of squeezing the plot away.
  const left = Math.min(tickLeft, Math.round(size.width * 0.45));
  const plotWidth = Math.max(60, size.width - left - MARGIN_RIGHT);
  const slot = plotWidth / entries.length;
  // Category labels wrap inside their own slot, so neighbours never overlap.
  const categoryWidth = Math.max(MIN_CATEGORY_SLOT, Math.floor(slot) - CATEGORY_SLOT_GAP);
  const categoryLabels = entries.map((entry) =>
    wrapTextToWidth(entry.label, CATEGORY_FONT_SIZE, categoryWidth),
  );
  const categoryMetrics = categoryLabels.map((label) => measureText(label, CATEGORY_FONT_SIZE, 12));
  const categoryHeight = Math.max(...categoryMetrics.map((metrics) => metrics.height));

  const titleText = options.title
    ? wrapTextToWidth(options.title, TITLE_FONT_SIZE, size.width)
    : undefined;
  const titleMetrics = titleText ? measureText(titleText, TITLE_FONT_SIZE, 12) : undefined;
  const yLabelMetrics = options.yLabel
    ? measureText(options.yLabel, AXIS_FONT_SIZE, 12)
    : undefined;
  const xLabelMetrics = options.xLabel
    ? measureText(options.xLabel, AXIS_FONT_SIZE, 12)
    : undefined;

  // Value labels get their own band: above the plot for a mark on its top edge,
  // below it for a negative bar, so neither lands in the header or the category
  // row. A zero bar on a top baseline (e.g. [-5, 0]) carries a label too.
  const valueTexts = options.showValues
    ? entries.map((entry) => dataValueFormatter(entry.value))
    : [];
  const valueMetrics = valueTexts.map((text) => measureText(text, VALUE_FONT_SIZE, 12));
  const valueBand = valueMetrics.length
    ? Math.max(...valueMetrics.map((metrics) => metrics.height)) + VALUE_LABEL_GAP
    : 0;
  const dataMax = Math.max(...entries.map((entry) => entry.value));
  const dataMin = Math.min(...entries.map((entry) => entry.value));
  const hasTopLabel =
    type === 'line' || (type === 'bar' && dataMax >= 0 && Math.abs(dataMax - domain.max) <= EPS);
  const topValueBand = hasTopLabel ? valueBand : 0;
  const bottomValueBand = type === 'bar' && dataMin < 0 ? valueBand : 0;

  const top =
    10 +
    (titleMetrics ? titleMetrics.height + 10 : 0) +
    (yLabelMetrics ? yLabelMetrics.height + 6 : 0) +
    topValueBand;
  const bottom =
    TICK_LENGTH +
    2 +
    bottomValueBand +
    categoryHeight +
    (xLabelMetrics ? xLabelMetrics.height + 4 : 0) +
    10;

  return {
    domain,
    formatTick,
    ticks,
    tickMetrics,
    tickLeft,
    left,
    plotWidth,
    slot,
    categoryLabels,
    categoryMetrics,
    categoryHeight,
    titleText,
    titleMetrics,
    yLabelMetrics,
    xLabelMetrics,
    valueTexts,
    valueMetrics,
    topValueBand,
    bottomValueBand,
    top,
    bottom,
    minPlotHeight: Math.max(
      MIN_PLOT_HEIGHT,
      (ticks.length - 1) *
        (Math.max(...tickMetrics.map((metrics) => metrics.height)) + TICK_LABEL_GAP),
    ),
  };
};

/**
 * Every element of the chart, positioned inside one outer box: grid, axes and
 * ticks behind the data, then the bars or line, then all of the text.
 */
const chartSkeletons = (
  origin: Point,
  size: Size,
  type: AxisChartType,
  entries: readonly Entry[],
  options: ChartOptions,
  color: string,
  data: unknown,
): unknown[] => {
  const {
    domain,
    formatTick,
    ticks,
    tickMetrics,
    left,
    plotWidth,
    slot,
    categoryLabels,
    categoryMetrics,
    categoryHeight,
    titleText,
    titleMetrics,
    yLabelMetrics,
    xLabelMetrics,
    valueTexts,
    valueMetrics,
    topValueBand,
    bottomValueBand,
    top,
    bottom,
    minPlotHeight,
  } = measureChart(size, type, entries, options);

  const box: BBox = { x: origin.x, y: origin.y, width: size.width, height: size.height };
  const plot: BBox = {
    x: box.x + left,
    y: box.y + top,
    width: plotWidth,
    height: Math.max(minPlotHeight, size.height - top - bottom),
  };
  const plotBottom = plot.y + plot.height;

  const toPixelY = (value: number) =>
    plotBottom - ((value - domain.min) / (domain.max - domain.min)) * plot.height;
  // Bars hang from zero; a line's axis is the bottom of its own range.
  const baseline = type === 'bar' ? toPixelY(0) : plotBottom;
  const centreOf = (index: number) => plot.x + slot * (index + 0.5);

  const placeText = (text: string, at: Point, fontSize: number, textColor: string) => {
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
      strokeColor: textColor,
      textAlign: 'left',
      verticalAlign: 'top',
      customData: data,
    };
  };

  const grid: unknown[] = [];
  if (options.showGrid) {
    for (const tick of ticks) {
      const py = toPixelY(tick);
      if (Math.abs(py - baseline) < 1) {
        continue;
      }
      grid.push(
        strokeSkeleton(
          { x: plot.x, y: py },
          { x: plot.x + plot.width, y: py },
          GRID_COLOR,
          1,
          data,
          { roughness: 0 },
        ),
      );
    }
  }

  const axes = [
    strokeSkeleton({ x: plot.x, y: plotBottom }, { x: plot.x, y: plot.y }, AXIS_COLOR, 1, data),
    strokeSkeleton(
      { x: plot.x, y: baseline },
      { x: plot.x + plot.width, y: baseline },
      AXIS_COLOR,
      1,
      data,
    ),
  ];

  const ticksAndLabels: unknown[] = [];
  for (const [index, tick] of ticks.entries()) {
    const py = toPixelY(tick);
    ticksAndLabels.push(
      strokeSkeleton({ x: plot.x - TICK_LENGTH, y: py }, { x: plot.x, y: py }, AXIS_COLOR, 1, data),
      placeText(
        formatTick(tick),
        {
          x: plot.x - TICK_LENGTH - 2 - tickMetrics[index].width,
          y: py - tickMetrics[index].height / 2,
        },
        TICK_FONT_SIZE,
        TICK_COLOR,
      ),
    );
  }
  for (const [index, metrics] of categoryMetrics.entries()) {
    const centre = centreOf(index);
    ticksAndLabels.push(
      strokeSkeleton(
        { x: centre, y: plotBottom },
        { x: centre, y: plotBottom + TICK_LENGTH },
        AXIS_COLOR,
        1,
        data,
      ),
      placeText(
        categoryLabels[index],
        { x: centre - metrics.width / 2, y: plotBottom + TICK_LENGTH + 2 + bottomValueBand },
        CATEGORY_FONT_SIZE,
        TICK_COLOR,
      ),
    );
  }

  const plotted: unknown[] = [];
  const valueLabels: unknown[] = [];
  if (type === 'bar') {
    const barWidth = Math.max(6, Math.round(slot * BAR_SLOT_RATIO));
    for (const [index, entry] of entries.entries()) {
      const centre = centreOf(index);
      const valueY = toPixelY(entry.value);
      const from = Math.round(Math.min(baseline, valueY));
      const to = Math.round(Math.max(baseline, valueY));
      plotted.push({
        id: agentElementId(),
        type: 'rectangle',
        x: Math.round(centre - barWidth / 2),
        y: from,
        width: barWidth,
        height: Math.max(1, to - from),
        strokeColor: color,
        backgroundColor: color,
        fillStyle: 'solid',
        strokeWidth: 1,
        customData: data,
      });
      if (options.showValues) {
        const metrics = valueMetrics[index];
        valueLabels.push(
          placeText(
            valueTexts[index],
            {
              x: centre - metrics.width / 2,
              y: entry.value >= 0 ? from - metrics.height - VALUE_LABEL_GAP : to + VALUE_LABEL_GAP,
            },
            VALUE_FONT_SIZE,
            TICK_COLOR,
          ),
        );
      }
    }
  } else {
    const pixels = entries.map((entry, index) => ({
      x: Math.round(centreOf(index)),
      y: Math.round(toPixelY(entry.value)),
    }));
    plotted.push(polylineSkeleton(pixels, color, data));
    for (const pixel of pixels) {
      plotted.push(markerSkeleton(pixel, color, data));
    }
    if (options.showValues) {
      for (const [index, pixel] of pixels.entries()) {
        const metrics = valueMetrics[index];
        valueLabels.push(
          placeText(
            valueTexts[index],
            {
              x: pixel.x - metrics.width / 2,
              y: pixel.y - metrics.height - VALUE_LABEL_GAP,
            },
            VALUE_FONT_SIZE,
            TICK_COLOR,
          ),
        );
      }
    }
  }

  const texts: unknown[] = [];
  if (titleText && titleMetrics) {
    texts.push(
      placeText(
        titleText,
        { x: box.x + (box.width - titleMetrics.width) / 2, y: box.y + 10 },
        TITLE_FONT_SIZE,
        AXIS_COLOR,
      ),
    );
  }
  if (options.yLabel && yLabelMetrics) {
    texts.push(
      placeText(
        options.yLabel,
        { x: plot.x, y: plot.y - topValueBand - yLabelMetrics.height - 2 },
        AXIS_FONT_SIZE,
        AXIS_COLOR,
      ),
    );
  }
  if (options.xLabel && xLabelMetrics) {
    texts.push(
      placeText(
        options.xLabel,
        {
          x: plot.x + (plot.width - xLabelMetrics.width) / 2,
          y: plotBottom + TICK_LENGTH + 2 + bottomValueBand + categoryHeight + 4,
        },
        AXIS_FONT_SIZE,
        AXIS_COLOR,
      ),
    );
  }

  return [...grid, ...axes, ...ticksAndLabels, ...plotted, ...valueLabels, ...texts];
};

/** The widest a category label gets once it is wrapped in the narrowest slot. */
const widestCategoryLabel = (entries: readonly Entry[]): number =>
  Math.max(
    ...entries.map(
      (entry) =>
        measureText(
          wrapTextToWidth(entry.label, CATEGORY_FONT_SIZE, MIN_CATEGORY_SLOT),
          CATEGORY_FONT_SIZE,
          12,
        ).width,
    ),
  );

/** The widest value label that is actually printed, so an unprinted one costs nothing. */
const widestValueLabel = (metrics: readonly { width: number }[]): number =>
  metrics.reduce((widest, current) => Math.max(widest, current.width), 0);

/**
 * The size the chart draws at: wide enough that one slot holds both the wrapped
 * category label under its mark and the unwrapped value label over it, and tall
 * enough for the header, the footer and a plot whose ticks still keep apart.
 * Growth stays inside A4; content no page can hold is refused before the write
 * instead of being squeezed into overlapping text.
 */
const fitChartToContent = (
  requested: Size,
  type: AxisChartType,
  entries: readonly Entry[],
  options: ChartOptions,
  frame: BBox,
): { size: Size } | { error: string } => {
  const measured = measureChart(requested, type, entries, options);
  // Value labels are centred on their mark and never wrap, so their own width
  // sets the slot floor alongside the category label.
  const slotWidth =
    Math.max(widestCategoryLabel(entries), widestValueLabel(measured.valueMetrics)) +
    CATEGORY_SLOT_GAP;
  const requiredWidth = Math.max(
    requested.width,
    measured.tickLeft + MARGIN_RIGHT + entries.length * slotWidth,
  );
  const roomy = fitToA4Bounds({ width: requiredWidth, height: requested.height }, frame);
  // Text wraps to the width it is given, so a grown width is measured again.
  const atWidth =
    roomy.width === requested.width ? measured : measureChart(roomy, type, entries, options);
  const requiredHeight = atWidth.top + atWidth.bottom + atWidth.minPlotHeight;
  const size = fitToA4Bounds(
    { width: requiredWidth, height: Math.max(roomy.height, requiredHeight) },
    frame,
  );
  if (size.width < requiredWidth || size.height < requiredHeight) {
    return {
      error:
        `This chart needs about ${Math.round(requiredWidth)}x${Math.round(requiredHeight)}px ` +
        `for its labels and plot, but the page holds ${size.width}x${size.height}. ` +
        'Use fewer categories or shorter labels.',
    };
  }
  return { size };
};

/**
 * `whiteboard_draw_chart`: one native, editable categorical chart of one data
 * series. The model supplies the categories and values, never pixels; the client
 * owns the axes, the ticks, the bar and sector proportions, and the placement.
 */
export const executeWhiteboardDrawChartTool = async (
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const chartType = readChartType(args.chart_type);
  if (!chartType) {
    return invalid('chart_type must be "bar", "line" or "pie".');
  }
  const entries = readEntries(args.data);
  if ('error' in entries) {
    return invalid(entries.error);
  }
  if (chartType === 'pie') {
    const pieError = pieValueError(entries.entries);
    if (pieError) {
      return invalid(pieError);
    }
  }
  const title = readLabel(args.title, undefined, MAX_TITLE_LENGTH, 'title');
  if ('error' in title) {
    return invalid(title.error);
  }
  const yLabel = readLabel(args.y_axis_label, undefined, MAX_AXIS_LABEL_LENGTH, 'y_axis_label');
  if ('error' in yLabel) {
    return invalid(yLabel.error);
  }
  const xLabel = readLabel(args.x_axis_label, undefined, MAX_AXIS_LABEL_LENGTH, 'x_axis_label');
  if ('error' in xLabel) {
    return invalid(xLabel.error);
  }

  const lookup = await ensureBoardOpen({ requireLock: true });
  if ('error' in lookup) {
    return invalid(lookup.error);
  }
  const context = lookup.board;

  const data = asCustomData(agentCustomData(TOOL_NAME));
  const layout = readLayout(args.layout ?? args.placement);
  const anchorId = anchoredElementId(layout, args.anchor_element_id);
  const shift = rebalanceAnchorForSideBySide(
    context,
    layout,
    args.anchor_element_id,
    MIN_SIDE_STRIP,
  );
  const board: BoardContext = shift ? { ...context, elements: shift.elements } : context;
  const anchor = shift?.anchor ?? findAnchorBox(board.elements, args.anchor_element_id, layout);

  const options: ChartOptions = {
    title: title.label,
    xLabel: xLabel.label,
    yLabel: yLabel.label,
    // Bars and pies read best with their numbers; a line cluttered with every value does not.
    showValues: typeof args.show_values === 'boolean' ? args.show_values : chartType !== 'line',
    showGrid: args.show_grid !== false,
  };
  // A pie's numbers belong in its legend, which is why it also carries a share.
  const pieOptions: PieOptions = {
    title: title.label,
    showValues: options.showValues,
    showPercentages: args.show_percentages !== false,
  };
  const requested = readSize(args, board.frame);
  const fitted =
    chartType === 'pie'
      ? fitPieToContent(requested, entries.entries, pieOptions, board.frame)
      : fitChartToContent(requested, chartType, entries.entries, options, board.frame);
  if ('error' in fitted) {
    return invalid(fitted.error);
  }
  const size = fitted.size;

  // The whole chart is placed once, here; nothing inside it is moved again.
  const origin = resolveExplicitOrFreePlacement(
    sceneBoxes(board.elements, anchorId),
    board.frame,
    size,
    args.x,
    args.y,
    layout,
    anchor,
    { centered: true, containerBoxes: sceneContainerBoxes(board.elements) },
  );

  const skeletons =
    chartType === 'pie'
      ? pieSkeletons(origin, size, entries.entries, pieOptions, data)
      : chartSkeletons(
          origin,
          size,
          chartType,
          entries.entries,
          options,
          resolveStrokeColor(args.color),
          data,
        );

  const elements: ExcalidrawElement[] = await toExcalidrawElements(skeletons, TOOL_NAME);
  if (
    !commitAgentElements(context, [...elements, ...(shift?.changes ?? [])], { toolName: TOOL_NAME })
  ) {
    return invalid('The whiteboard refused the write.');
  }

  return drawnResult(elements, board.frame);
};
