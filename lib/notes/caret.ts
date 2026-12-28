export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CaretPlace {
  caret: Box;
  selection: Box[];
}

const COPIED = [
  "direction",
  "fontFamily",
  "fontFeatureSettings",
  "fontKerning",
  "fontSize",
  "fontStretch",
  "fontStyle",
  "fontVariant",
  "fontWeight",
  "letterSpacing",
  "lineHeight",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "tabSize",
  "textAlign",
  "textIndent",
  "textTransform",
  "wordSpacing",
] as const;

/**
 * Where a range of a textarea is on screen, relative to its top left corner.
 * Browsers do not say, so this lays out the same text in an element that does.
 */
export function locate(
  area: HTMLTextAreaElement,
  start: number,
  end: number,
): CaretPlace {
  const mirror = document.createElement("div");
  const style = getComputedStyle(area);
  for (const name of COPIED) mirror.style[name] = style[name];
  Object.assign(mirror.style, {
    position: "fixed",
    top: "0",
    left: "0",
    visibility: "hidden",
    boxSizing: "border-box",
    width: `${area.clientWidth}px`,
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
  });

  const text = area.value;
  const [from, to] = start < end ? [start, end] : [end, start];
  const before = document.createElement("span");
  const after = document.createElement("span");
  // The last character makes a final empty line take up space.
  mirror.append(
    text.slice(0, from),
    before,
    text.slice(from, to),
    after,
    `${text.slice(to)}\u200b`,
  );
  document.body.append(mirror);

  const origin = mirror.getBoundingClientRect();
  const toBox = ({ left, top, width, height }: DOMRect): Box => ({
    left: left - origin.left + area.clientLeft - area.scrollLeft,
    top: top - origin.top + area.clientTop - area.scrollTop,
    width,
    height,
  });
  const range = document.createRange();
  range.setStartAfter(before);
  range.setEndBefore(after);
  const place = {
    caret: toBox((end < start ? before : after).getBoundingClientRect()),
    selection: from === to ? [] : [...range.getClientRects()].map(toBox),
  };
  mirror.remove();
  return place;
}
