/**
 * Published-site booking runtime (Marketplace Finding 3).
 * Versioned URL is immutable: never overwrite bytes at a released path.
 * Bump VERSION whenever public/embed/widget.js bytes change, then rebuild embed.
 */
export const SLOTWISE_WIDGET_SCRIPT_VERSION = "0.5.0";
export const SLOTWISE_WIDGET_SCRIPT_NAME = "Slotwise Widget";

/** Canonical unversioned build output (also mirrored to the versioned filename). */
export const SLOTWISE_WIDGET_FILE = "widget.js";

/** Immutable public path for Custom Code / SRI (never mutate after release). */
export function slotwiseWidgetVersionedFilename(version = SLOTWISE_WIDGET_SCRIPT_VERSION) {
  return `widget.${version}.js`;
}

export function slotwiseWidgetPublicPath(version = SLOTWISE_WIDGET_SCRIPT_VERSION) {
  return `/embed/${slotwiseWidgetVersionedFilename(version)}`;
}

export function slotwiseWidgetUrl(
  appOrigin: string,
  version = SLOTWISE_WIDGET_SCRIPT_VERSION,
) {
  return `${appOrigin.replace(/\/$/, "")}${slotwiseWidgetPublicPath(version)}`;
}

export function slotwiseWidgetMapPublicPath(version = SLOTWISE_WIDGET_SCRIPT_VERSION) {
  return `/embed/${slotwiseWidgetVersionedFilename(version)}.map`;
}
