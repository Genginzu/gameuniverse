interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface NaturalSize {
  width: number;
  height: number;
}

/**
 * Tells whether a point falls on the visible pixels of an `object-fit: contain`
 * image, excluding the empty bands the browser adds around it. Before the
 * image has loaded its size is unknown, so the whole box counts as image.
 */
export function isPointOnContainedImage(
  box: Box,
  natural: NaturalSize,
  x: number,
  y: number
): boolean {
  if (natural.width === 0 || natural.height === 0) return true;
  const scale = Math.min(box.width / natural.width, box.height / natural.height);
  const renderedWidth = natural.width * scale;
  const renderedHeight = natural.height * scale;
  const left = box.left + (box.width - renderedWidth) / 2;
  const top = box.top + (box.height - renderedHeight) / 2;
  return x >= left && x <= left + renderedWidth && y >= top && y <= top + renderedHeight;
}
