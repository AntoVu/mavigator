/**
 * Which map labels to show at the current zoom, the way Google and Apple Maps do it: labels keep
 * one size on screen, and where two would overlap only the more important one is drawn, so more
 * names appear as you zoom in.
 */

export type LabelCandidate = {
  id: string;
  /** Where the label is centered, in viewBox units. */
  x: number;
  y: number;
  lines: string[];
  /** Font size on screen, in pixels. */
  fontPx: number;
  /** Higher wins a collision. */
  priority: number;
  /** Always drawn (a route's start or destination). */
  force?: boolean;
};

// Inter's average glyph is about 0.58 of the font size wide; a little room around each label.
const CHAR_WIDTH = 0.58;
const LINE_HEIGHT = 1.2;
const GAP_PX = 4;

/** The order labels are placed in: a route's ends, then the most important. */
export const byImportance = (candidates: LabelCandidate[]) =>
  [...candidates].sort((a, b) => Number(!!b.force) - Number(!!a.force) || b.priority - a.priority);

/** Half a label's width and height on screen, in pixels, with a little room around it. */
export function labelSize(label: LabelCandidate) {
  const longest = Math.max(...label.lines.map((line) => line.length));
  return {
    halfWidth: (longest * label.fontPx * CHAR_WIDTH + GAP_PX) / 2,
    halfHeight: (label.lines.length * label.fontPx * LINE_HEIGHT + GAP_PX) / 2,
  };
}

/**
 * The ids of the labels to draw. `unitPx` is screen pixels per viewBox unit (zoom).
 * ponytail: greedy O(n^2) over ~200 labels, a grid index if that count grows tenfold.
 */
export function placeLabels(candidates: LabelCandidate[], unitPx: number): Set<string> {
  const placed: { left: number; right: number; top: number; bottom: number }[] = [];
  const shown = new Set<string>();
  for (const label of byImportance(candidates)) {
    const size = labelSize(label);
    const halfWidth = size.halfWidth / unitPx;
    const halfHeight = size.halfHeight / unitPx;
    const box = { left: label.x - halfWidth, right: label.x + halfWidth, top: label.y - halfHeight, bottom: label.y + halfHeight };
    const hits = placed.some((other) => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top);
    if (hits && !label.force) continue;
    placed.push(box);
    shown.add(label.id);
  }
  return shown;
}

/** A long name on two lines, split at the space nearest its middle; short names stay on one. */
export function wrapLabel(text: string, maxChars = 16): string[] {
  if (text.length <= maxChars) return [text];
  const middle = text.length / 2;
  let split = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ' ' && (split === -1 || Math.abs(i - middle) < Math.abs(split - middle))) split = i;
  }
  return split === -1 ? [text] : [text.slice(0, split), text.slice(split + 1)];
}
