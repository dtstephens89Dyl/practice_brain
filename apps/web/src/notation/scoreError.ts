/** alphaTab's AlphaTexDiagnosticsSeverity.Error. Hints and warnings are left out. */
const ERROR_SEVERITY = 2;

interface Diagnostic {
  severity?: number;
  message: string;
  start?: { line: number };
}

type MaybeAlphaTexError = {
  iterateDiagnostics?: () => Iterable<Diagnostic>;
  cause?: unknown;
  inner?: unknown;
  message?: string;
};

/** The first alphaTex error diagnostic in an error or the errors it wraps. */
function firstDiagnostic(error: unknown, depth = 0): Diagnostic | undefined {
  if (depth > 5 || typeof error !== 'object' || error === null) return undefined;
  const e = error as MaybeAlphaTexError;
  if (typeof e.iterateDiagnostics === 'function') {
    for (const d of e.iterateDiagnostics()) if (d.severity === ERROR_SEVERITY) return d;
  }
  return firstDiagnostic(e.cause, depth + 1) ?? firstDiagnostic(e.inner, depth + 1);
}

/** alphaTab's error in plain words: the first diagnostic with its line, when there is one. */
export function plainScoreError(error: unknown): string {
  const d = firstDiagnostic(error);
  if (d !== undefined)
    return d.start === undefined ? d.message : `Line ${d.start.line}: ${d.message}`;
  return "That score couldn't be read. Check the alphaTex.";
}
