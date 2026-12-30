/**
 * An iPhone zooms the page in when a text box under 16px gets the focus. This limit stops only that: iOS lets a player pinch past it.
 * Other browsers obey the limit for the player too, so they never get it. Only iOS knows the property in the check.
 */
export const noFocusZoom = () => {
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (viewport && CSS.supports('-webkit-touch-callout', 'none')) viewport.content += ', maximum-scale=1';
};
