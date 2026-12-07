import { NATIONAL_LINES, NATIONAL_NODES } from './nlNetwork';
import { DEEP_DIVE_LINES, DEEP_DIVE_NODES } from './deepDiveRegions';
import { CONTEXT_OVERLAY_ITEMS, GRID_UPGRADE_PROJECTS } from './upgradesAndContext';
import type { GridLine, GridNode } from '../types/grid';

export const ALL_NODES: GridNode[] = [...NATIONAL_NODES, ...DEEP_DIVE_NODES];

export const ALL_LINES: GridLine[] = [...NATIONAL_LINES, ...DEEP_DIVE_LINES];

export const NODE_BY_ID: Record<string, GridNode> = Object.fromEntries(
  ALL_NODES.map((n) => [n.id, n]),
);

export { GRID_UPGRADE_PROJECTS, CONTEXT_OVERLAY_ITEMS };
export * from './personas';
