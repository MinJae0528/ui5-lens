import type { ConceptDoc } from '../src/types';
export function conceptErrors(doc: ConceptDoc, official?: { names: Set<string>; topics: Set<string>; docBase: string }): string[];
export function loadOfficial(dir: string): { names: Set<string>; topics: Set<string>; docBase: string };
export function runConceptCheck(dataDir?: string): void;
