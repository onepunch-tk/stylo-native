// Build only (the test tsconfig uses @types/node). Minimal declarations so library source can reference module/require without Node types.
declare const module: { hot?: unknown } | undefined;
// No eslint. The lazily loaded `require` result is annotated at the call site with `typeof import()`.
declare function require(id: string): any;
