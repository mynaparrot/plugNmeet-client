/** Tolerances shared by the numeric axes of the graph and chart figures. */
export const EPS = 1e-9;
/** Safety cap on how many tick lines one axis may ever produce. */
export const MAX_TICK_LINES = 60;

/** A finite number from a tool argument; booleans, blanks and junk are not. */
export const asNumber = (value: unknown): number | undefined => {
  if (typeof value === 'boolean' || value === null || value === '') {
    return undefined;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
};

export const asText = (value: unknown): string | undefined => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text || undefined;
};

export const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(value, Math.max(low, high)));

/** The conventional 1/2/5 step that keeps `maxTicks` labels on a span. */
export const niceStep = (span: number, maxTicks: number): number => {
  const rough = span / Math.max(1, maxTicks);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalised = rough / magnitude;
  const factor = normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10;
  return factor * magnitude;
};

/** A requested step is honoured unless it would crowd the axis. */
export const readTickStep = (raw: unknown, span: number, maxTicks: number): number => {
  const minStep = niceStep(span, maxTicks);
  const requested = asNumber(raw);
  return requested !== undefined && requested > 0 ? Math.max(requested, minStep) : minStep;
};

/** Multiples of `step` inside the range, computed from the index so they stay exact. */
export const tickValues = (
  min: number,
  max: number,
  step: number,
  maxLines = MAX_TICK_LINES,
): number[] => {
  const values: number[] = [];
  const first = Math.ceil(min / step - EPS);
  const last = Math.floor(max / step + EPS);
  for (let index = first; index <= last && values.length < maxLines; index++) {
    values.push(index * step);
  }
  return values;
};

/** Labels keep at most two digits more than the step needs, so 0.30000000000000004 reads 0.3. */
export const tickFormatter = (step: number): ((value: number) => string) => {
  const decimals = Math.min(6, Math.max(0, Math.ceil(-Math.log10(step)) + 1));
  return (value: number) => {
    const rounded = Number(value.toFixed(decimals));
    return String(Object.is(rounded, -0) ? 0 : rounded);
  };
};

/**
 * A data value as the board should read it: the number exactly as it came in,
 * never rounded to the tick step or to a precision of its own. Only `-0` is
 * normalised, so a label never reads "-0".
 */
export const dataValueFormatter = (value: number): string =>
  String(Object.is(value, -0) ? 0 : value);
