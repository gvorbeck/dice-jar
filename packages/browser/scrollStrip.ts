/** Scrolls a strip of tabs sideways until `item` shows whole. The page itself never moves. */
export const scrollStrip = (list: Element, item: Element) => {
  const l = list.getBoundingClientRect();
  const t = item.getBoundingClientRect();
  if (t.left < l.left) list.scrollLeft -= l.left - t.left;
  else if (t.right > l.right) list.scrollLeft += t.right - l.right;
};
