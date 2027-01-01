# TypeScript — Conventions (Behavioral Rules)

> These are the **behavioral conventions** read by the build execution session (execute.py) — they contain only idioms · enforceable rules · stack-specific edge cases · anti-patterns. Directory structure / layers / file locations / aliases are owned by ARCHITECTURE.md and are not duplicated here.
>
> These are **cross-cutting rules** applied together with other stack conventions — they almost always come alongside framework stack names (`["nestjs", "typescript"]`).

## Idioms

- **Validate at the boundary and trust inside.** Parse external input (HTTP body, `JSON.parse`, env, IPC arg) once at the entry boundary with a runtime schema (Zod etc.), and trust static types inside it. Types are erased at runtime, so types alone cannot guarantee the shape of external data.
- **Model state as a discriminated union** — `{ kind: "ok"; value: T } | { kind: "err"; error: E }`. Block impossible states with types and narrow with `switch (s.kind)`.
- **Use `satisfies` for object literal validation** — check type conformance without forcing a cast with `as`, while retaining narrow inference.
- **Use `as const` to pin literals; for enumerations, use union literals + an `as const` object instead of `enum`.**
- **Enforce exhaustiveness with `never` in the `switch` default** — `const _exhaustive: never = x`. When a new variant is added, the compile error catches the omission.
- **Use `import type` for type-only imports** — avoid runtime side effects and circular dependencies, and let them be removed from the bundle.
- **Mark immutable data with `readonly`/`ReadonlyArray`.** Prevent accidental mutation at compile time.
- **Use `??` (nullish) for defaults and `||` for short-circuiting** — when `0`/`""`/`false` are valid values, `||` overwrites them.
- **Narrow and handle errors** — catch with `catch (e: unknown)`, narrow with `instanceof`/type guards, then use.

## Enforceable Behavioral Rules

> Enforcement is done by the project linter (ESLint, Biome, etc.) and the type checker (`tsc`), and the phase `acceptance` should run lint and typecheck — no specific tool is mandated (nor a custom hook). The `[machine-check]` marker is the candidate for that automated verification.

- **Do not use `any`.** Reason: it disables type checking from that point on, so runtime bugs cannot be caught at compile time. If unavoidable, receive it as `unknown` and narrow. [machine-check] (grep for `: any` / `as any`, `noImplicitAny`)
- **Do not add `@ts-ignore`/`@ts-expect-error` without an explanatory comment.** Reason: suppressed errors rot silently. If you must suppress, use `@ts-expect-error` (which warns when unused) and leave a one-line reason. [machine-check]
- **Do not use the non-null assertion `!` on external, asynchronous, or optional values.** Reason: it hides `undefined` and turns it into a "cannot read property of undefined" runtime crash. Narrow with an explicit guard.
- **Do not use `const enum`.** Reason: inlining breaks in `isolatedModules` (Vite/esbuild/SWC) builds. Plain `enum` is fine, but for simple constant sets union literals + `as const` are lighter.
- **Do not create floating promises** — `await` calls that return a Promise or handle them explicitly with `void`/`.catch`. Reason: unhandled rejections are silently lost. [machine-check] (`no-floating-promises`)
- **Do not trust `JSON.parse`/network responses via type assertion (`as T`).** Reason: the runtime shape is not guaranteed — validate with a schema and derive the type from it.
- **Do not use broad types such as `Function`·`Object`·`{}`·`any[]` in signatures.** Reason: they are effectively `any` and lose call safety. Narrow to a concrete signature/generic.

## Common Stack-specific Edge Cases

- **Empty array `.reduce()`** — calling without an initial value throws `TypeError`. Always provide an initial value.
- **`Number()` / `parseInt()`** — invalid input returns `NaN`, and every comparison with `NaN` is `false`. Check explicitly with `Number.isNaN`.
- **Index access** — `arr[i]` is inferred as `T` without `noUncheckedIndexedAccess`, but may be `undefined` at runtime. Do not assume out-of-bounds access.
- **`JSON.parse("")`** — an empty string throws. Wrap empty fetch body and missing file cases.
- **Floating point/time zones** — `0.1 + 0.2 !== 0.3`, local/UTC interpretation differences in `new Date("...")`. Use integer minor units for money and explicit time zones for dates.
- **Falsy branching** — `if (count)` / `value || default` treat `0`·`""` as absent. Distinguish with nullish checks.

## Anti-patterns

- **Persuading the compiler with `as`** — piling on assertions is like turning off the type system. Narrow with guards.
- **Swallowing errors with deep optional chaining** — `a?.b?.c ?? fallback` hides real bugs (upstream null).
- **Unrequested generics/abstraction** — adding type parameters when there is only one call site is overengineering.
