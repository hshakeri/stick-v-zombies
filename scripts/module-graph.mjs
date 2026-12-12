// ============================================================================
// Static ES-module import graph of an entry file (relative imports only), with
// the exact specifier each module is imported by (path plus ?v=). Used to keep
// 3d/index.html's modulepreload list equal to what the page really loads.
// ============================================================================
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';

const IMPORT_RE = /(?:^|\n)\s*(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g;

/**
 * @param {string} entry absolute path of the entry module
 * @returns {Array<{file: string, query: string, bytes: number}>} entry first, then every
 *   module it reaches through static imports (dynamic import() is not followed)
 */
export function staticImportGraph(entry) {
  const out = new Map();
  const visit = (file, query) => {
    if (out.has(file)) return;
    const src = readFileSync(file, 'utf8');
    out.set(file, { file, query, bytes: src.length });
    IMPORT_RE.lastIndex = 0;
    const found = [];
    let m;
    while ((m = IMPORT_RE.exec(src))) found.push(m[1] || m[2]);
    for (const spec of found) {
      if (!spec.startsWith('.')) continue;
      const [path, q = ''] = spec.split('?');
      visit(resolve(dirname(file), path), q ? `?${q}` : '');
    }
  };
  visit(entry, '');
  return [...out.values()];
}

/** The href a page in `pageDir` uses to reach `file` (forward slashes). */
export function hrefFrom(pageDir, file, query = '') {
  return relative(pageDir, file).split(sep).join('/') + query;
}
