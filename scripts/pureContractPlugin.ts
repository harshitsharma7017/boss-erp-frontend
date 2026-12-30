import { parseAst, type Plugin } from 'vite';

interface Node {
  type: string;
  start: number;
  end: number;
  declaration?: Node | null;
  declarations?: { init: Node | null }[];
}

/**
 * Marks every top-level contract declaration as free of side effects, so schemas nobody in a chunk uses
 * (and zod with them) drop out of it. The bundler cannot see this itself: `name.optional()` or
 * `gymSchema.pick(...)` could do anything. The contract is only constants, schemas and pure helpers.
 */
export function markPure(code: string, lang: 'ts' | 'js' = 'ts'): string {
  const inits = (parseAst(code, { lang }).body as unknown as Node[])
    .map((n) => (n.type === 'ExportNamedDeclaration' ? n.declaration : n))
    .flatMap((n) => (n?.type === 'VariableDeclaration' ? (n.declarations ?? []) : []))
    .flatMap((d) => (d.init && !/Function/.test(d.init.type) ? [d.init] : []));
  // Last first, so the earlier positions stay right.
  return inits.reduceRight(
    (out, { start, end }) =>
      `${out.slice(0, start)}/* @__PURE__ */ (() => (${out.slice(start, end)}))()${out.slice(end)}`,
    code,
  );
}

export function pureContractPlugin(): Plugin {
  return {
    name: 'boss-pure-contract',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('/src/contract/') || !id.endsWith('.ts')) return null;
      return { code: markPure(code), map: null };
    },
  };
}
