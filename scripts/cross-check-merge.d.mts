import type { CheckItem, KoDoc } from '../src/types';
export const REVIEW_DIR: string;
export const MODELS: readonly string[];
export function textHash(s: string): string;
export function officialUrl(u: unknown): string | null;
export function textAt(ko: unknown, field: string): string | undefined;
export function crossChecked(r: { m: string; v: string; q?: string }[]): boolean;
export function mergeReview(ko: Partial<KoDoc> & { basedOn?: { officialHash?: string } }, file: unknown): { check: Record<string, CheckItem> | null; dropped: string[] };
