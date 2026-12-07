export interface FormState {
  error?: string;
  ok?: string;
}

export interface ImportRow {
  line: number;
  badge: string;
  name?: string;
  year: string;
  period: string;
  kpi: string;
  grade: string;
  error?: string;
}

export interface ImportState {
  error?: string;
  ok?: string;
  rows?: ImportRow[];
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MIN_JUSTIFICATION = 50;

/** Justifikasi dan rencana pengembangan untuk kandidat Partial Match alternatif (FR-29). */
export const MIN_ALTERNATIVE_JUSTIFICATION = 100;

/** A proposal sent to the parallel reviewers must carry between 2 and 5 candidates. */
export const MIN_CANDIDATES = 2;
export const MAX_CANDIDATES = 5;
