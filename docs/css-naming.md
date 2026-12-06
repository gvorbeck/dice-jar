# Class names and shared components

Every app names its CSS classes the same way, so a reader who knows one app's styles can read another's. The naming is BEM (block, element, modifier). Each app still has its own look: the names are shared, the styles never are.

## The pattern

- A **block** is one component or one feature, in lowercase kebab-case: `card`, `roll-panel`.
- An **element** is a part of a block, written `block__element`: `card__title`. An element is one level deep. A part of a part is another element of the same block (`card__title-icon`), never `card__header__title`.
- A **modifier** is a fixed variation of a block or an element, written `block--modifier`: `card--unfinished`. The element or block keeps its base class too: `class="card card--unfinished"`.
- There is no app prefix. Each app ships its own CSS, so names cannot collide with another app's.
- Class names are never camelCase and have no single underscore.

## State and variants are attributes

React Aria Components set `data-*` attributes for state: `data-pressed`, `data-selected`, `data-disabled`, `data-focus-visible`. Style those, not a class that repeats them.

For a variant a component takes as a prop, use `data-variant` and `data-size`: `.button[data-variant='primary']`. Use a `--modifier` class only for a variation that is fixed where the markup is written.

## Shared components are headless

A component used by more than one app lives in `packages/` (`packages/browser` for browser components). It is headless, like React Aria itself:

- It brings behavior and markup: focus handling, keyboard use, ARIA roles, the element structure.
- It brings no CSS, no tokens and no colors. Each app styles it with its own look.
- It puts BEM classes and `data-*` attributes on its elements and accepts a `className` that is added to them. These names are the component's styling contract, so renaming one means updating every app that styles it.

An app that needs a different look styles the same names differently. An app that needs different behavior or markup does not use the shared component for that part.

`ToastProvider` in `packages/browser/toast.tsx` is the model: it owns timing and announcements, and each app draws its own toast. Its `toast-region` and `toast-announcer` classes predate this page and stay as they are. `GlobalAlerts.css` is the one shared file with styles, and it uses system colors only so it is the same in every app.

## Adding a component

1. Check that two or more apps build the same thing today.
2. Put it in `packages/browser` without CSS, with a test next to it.
3. Switch every app that has its own copy to it and delete the copies.
4. In each app, rename the app's CSS selectors to the component's names, keeping the declarations.
