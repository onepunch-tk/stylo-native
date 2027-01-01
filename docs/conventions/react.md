# React (Component Authoring) — Conventions (Behavioral Rules)

> These are the **behavioral conventions** read by the build execution session (execute.py) — they contain only idioms · enforceable rules · stack-specific edge cases · anti-patterns. Directory structure / layers / file locations / aliases are owned by ARCHITECTURE.md and are not duplicated here.
>
> These are **cross-cutting rules** applied together with other stack conventions — they come alongside framework stack names (`["expo", "react", "typescript"]`).
>
> The target is **component authoring** (`.tsx`/`.jsx`) common to React DOM · React Native · Expo. Navigation and data flow are owned by expo/nextjs/react-router, and language rules by typescript.md.

## Idioms

- **Handlers follow state ownership** — logic that changes state owned by an ancestor lives with that owner and is passed down as a callback prop. Conversely, component-local UI state (toggle, focus, animation), event adapters, and `useCallback` wrappers stay in the child. The criterion is not "is it a callback" but **who owns that state**.
- **Event adapters convert to domain values in the child** — `onPress={() => onSelect(item.id)}`. That way the parent does not import platform types such as `GestureResponderEvent`.
- **Props and context type names follow the owner function name exactly** — the props of `export default function SomeComponent()` are `type SomeComponent = { ... }`, and the context is `type SomeContext = { ... }` + `const SomeContext = createContext<SomeContext | undefined>(undefined)`. Types and values occupy different namespaces so the same name coexists — the contract and implementation are bound to one symbol. If a file has multiple components, each takes its own name.
- **Declare props types with `type`** — `type Button = { ... }`.
- **Extending base props explicitly uses `ComponentPropsWithRef`/`ComponentPropsWithoutRef`** — after `import type { ComponentPropsWithRef } from 'react'`, use `type Button = { label: string } & ComponentPropsWithRef<typeof Pressable>`. The same approach works even when a library does not export its props type, so the extension syntax is unified.
- **When names collide, `Omit` first** — `Omit<ComponentPropsWithRef<typeof Pressable>, 'onPress'> & { onPress: (id: string) => void }`.
- **If you extend, actually pass it down with `...rest`** — widening only the type without forwarding makes the contract a lie.
- **Open `children` only when a slot is actually rendered** — wrappers, panels, cards, layout containers. Required: `{ children: ReactNode }`; optional: `PropsWithChildren<P>`.

## Enforceable Behavioral Rules

> Enforcement is done by the project linter (ESLint, Biome, etc.) and the type checker (`tsc`), and the phase `acceptance` should run lint and typecheck — no specific tool is mandated (nor a custom hook). The `[machine-check]` marker is the candidate for that automated verification.

- **Do not declare props types with `interface`.** Reason: same-named interfaces silently merge declarations, while `type` is a compile error on duplication — props are a closed contract and must fail loudly. Per-variant unions and `Omit<...> & {...}` can only be expressed with `type`. [machine-check] (grep for `interface \w+` in `.tsx`)
- **Do not add suffixes like `Props`·`Type` to props/context types.** Reason: the suffix is repetition with zero information, and once it diverges (`ButtonProps` vs `ButtonProperties`) search cannot narrow down which is the component's contract. Making the name identical to the function binds contract, implementation, and consumers to one symbol. [machine-check] (grep for `type \w+Props\s*=`)
- **Do not override a prop with the same name as the base using `&`.** Reason: an intersection type merges the two signatures into `never`/an uncallable type — React Native itself uses `Omit<ViewProps, 'children'|'style'|'hitSlop'>`. Remove with `Omit` first, then intersect. [machine-check]
- **Do not use `ComponentProps<typeof X>` on generic components.** Reason: type arguments collapse to their defaults (`ComponentProps<typeof FlatList>` = `FlatListProps<any>`), making `data`·`renderItem` all `any`. Write the generic props type directly, such as `FlatListProps<Item>`. [machine-check]
- **Do not use bare `ComponentProps`.** Reason: it includes `ref` for intrinsic/forwardRef targets but omits it for class component targets, so it is inconsistent. State the intent explicitly with `WithRef`/`WithoutRef`.
- **Do not write logic inside a child that changes state owned by the parent.** Reason: the same component cannot be reused in other contexts and state ownership becomes unclear. Receive a callback prop instead.
- **Do not layer `PropsWithChildren` on top when the base already provides `children`.** Reason: it is redundant on `ViewProps`, and on `Pressable` the intersection destroys the render-prop union `({ pressed }) => ReactNode`.
- **Do not open `children` on leaf components that do not render a slot (Icon·Avatar·Badge·Input).** Reason: it advertises a slot that does not exist and passed values are silently discarded. To block it, use `children?: never`.

## Common Stack-specific Edge Cases

- **Same-named types and values can be declared but collide on import** — if a consumer imports a component (value) and its props type in one declaration, it is a `Duplicate identifier` (`import SomeComponent, { type SomeComponent }`). Giving one side an `as` alias resolves it — do not revert the name.
- **`never` produced by `&` intersection** — no error at declaration time; it blows up at the call site. Prevent prop name collisions with `Omit` **when declaring**, not when using the type.
- **`PropsWithChildren` is always optional** — its definition is `P & { children?: ReactNode }`. Required children must be declared directly as `{ children: ReactNode }`.
- **`children: ReactNode` also admits `null`·`false`·`''`** — "non-empty" is a runtime concern, not a type concern.
- **React 19 ref-as-prop** — for function components `ComponentProps` and `ComponentPropsWithRef` converge, but class components (RN's `View`/`Text`/`Image`/`FlatList` types) keep ref separate from props permanently.
- **`Pressable`'s `children`·`style` are render-prop unions** (`({ pressed }) => ...`) — narrowing them removes functionality.
- **Cost of controlled transitions** — lifting all local state to the parent increases flexibility but also the parent's configuration burden. It is a trade-off, not a rule.

## Anti-patterns

- **Dogmatic presentational/container separation** — the original author withdrew it in 2019. Separate logic with custom hooks.
- **Extending but not passing `...rest`** — the props type is wide but does nothing in practice, a ghost contract.
- **Copy-pasting library props to redeclare them** — they silently drift when upstream changes.
- **Defaulting `PropsWithChildren` onto every component** — mistaking a migration shim for a design default.
