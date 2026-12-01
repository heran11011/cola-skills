/**
 * Unified Registry for the 6 Upgraded UI Moments B-Roll Components
 * Based on guanmo-ai/ui-moments (MIT License).
 */

import * as pullCord from './pull-cord.mjs';
import * as jellyPad from './jelly-pad.mjs';
import * as mergeDrops from './merge-drops.mjs';
import * as magnetGrid from './magnet-grid.mjs';
import * as detentDial from './detent-dial.mjs';
import * as hueOrbit from './hue-orbit.mjs';

export const COMPONENTS = [
  pullCord,
  jellyPad,
  mergeDrops,
  magnetGrid,
  detentDial,
  hueOrbit,
];

export const COMPONENT_MAP = Object.fromEntries(COMPONENTS.map((mod) => [mod.meta.id, mod]));

export {
  pullCord,
  jellyPad,
  mergeDrops,
  magnetGrid,
  detentDial,
  hueOrbit,
};

/**
 * Helper to resolve each component's calibrated signature accent for a given theme preset.
 */
export function resolveSignatureAccent(meta, theme = 'dark-color') {
  if (theme === 'mono') return meta.monoAccent || '#FAFAFA';
  if (theme === 'porcelain' && meta.porcelainAccent) return meta.porcelainAccent;
  return meta.defaultAccent;
}
