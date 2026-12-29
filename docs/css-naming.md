# Class names and shared components

Every app names its CSS classes the same way, so a reader who knows one app's styles can read another's. The naming is BEM (block, element, modifier). Each app still has its own look: the names are shared, the styles never are.

## The pattern

- A **block** is one component or one feature, in lowercase kebab-case: `card`, `roll-panel`.
- An **element** is a part of a block, written `block__element`: `card__title`. An element is one level deep. A part of a part is another element of the same block (`card__title-icon`), never `card__header__title`.
- A **modifier** is a fixed variation of a block or an element, written `block--modifier`: `card--unfinished`. The element or block keeps its base class too: `class="card card--unfinished"`.
- There is no app prefix. Each app ships its own CSS, so names cannot collide with another app's.
- Class names are never camelCase and have no single underscore.

## State and variants are attributes

A class names what a thing is. An attribute says what state it is in or which variant it is. This holds for every app, so the same job is written the same way everywhere.

- **State** is a `data-*` attribute, whether React Aria sets it (`data-pressed`, `data-selected`, `data-disabled`, `data-focus-visible`) or the app does. A yes-or-no state is a bare attribute named for the state: `data-active`, `data-open`, `data-dead`, set to `true` or left off. A state with several values is one attribute with a value: `data-status='available'`. Style `.block[data-open]`, not `.block--open`.
- **Variants** a component takes as a prop are `data-variant` and `data-size`: `.button[data-variant='primary']`. Another prop that picks a look is its own attribute, such as `data-gap` or `data-align`.
- A `--modifier` class is only for a variation fixed where the markup is written and never toggled at runtime: `card--unfinished`. If code adds or removes it, or builds its name from a prop, it is an attribute instead.

The app's CSS needs no more specificity for this: `.block[data-open]` weighs the same as `.block.block--open`.

## Shared components are headless

A component used by more than one app lives in `packages/` (`packages/browser` for controls, `packages/app` for the parts of the shared pages). It is headless, like React Aria itself:

- It brings behavior and markup: focus handling, keyboard use, ARIA roles, the element structure.
- It brings no CSS, no tokens and no colors. Each app styles it with its own look.
- It puts BEM classes and `data-*` attributes on its elements and accepts a `className` that is added to them. These names are the component's styling contract, so renaming one means updating every app that styles it.

## Plain face

`packages/app/structure.css` is the layout of the shared pages: no color, no font, no radius, no shadow. Every selector is in `:where()`, so any rule of an app wins. One rule is stronger on purpose: it stops all animations and transitions for a player who asks for less motion. An app writes no such rule for them.

`packages/app/contract.txt` is the HTML of the shared pages and controls, written by a test. A stylesheet uses the classes and attributes in it and no others. `--value` and `--max` on a `.counter`, and `--value` on a `.score`, hold the numbers: a stylesheet draws hearts, pips or a bar from them.

## Layout tokens

Layout tokens are the one kind of token that apps share. `packages/browser/layout.css` sets them, and every game app imports it in `main.tsx`. The Dice Jar landing page keeps its own layout. Today it has one token: `--page-w`, the width of the content column on every page, the home page included.

- Look tokens (colors, fonts, radii, shadows) stay in each app: at the top of `src/theme.css`, or in `styles/tokens.css` in Hearthfire.
- An app overrides a layout token with a plain `:root` rule in the same file. The line has a comment that says why. Stonetop does this for `--page-w`.
- A new layout token goes in `layout.css` only when two or more apps use the same value for the same job.

An app that needs a different look styles the same names differently. An app that needs different behavior or markup does not use the shared component for that part.

An app that uses a shared component must style its classes, or the component shows in the browser's default look. `ErrorNote` is `.error-note`, `Loading` is `.loading` (with `.loading__lines` and `.loading__line` when it takes `lines`), `ConfirmDialog` is a `Modal` with `.confirm__title`, `.confirm__text`, `.confirm__actions` and the two buttons `.confirm__yes` (the confirm) and `.confirm__no` (Cancel); style the buttons as the app's primary and plain looks. `ToastEntry` (for `ToastProvider`) is `.toast` (with `data-exiting` while it leaves), `.toast__message` (a hook, no style needed) and `.toast__action`; an app with a richer toast keeps its own entry. `Tooltip` is `.tooltip` (React Aria sets `data-placement`, `data-entering` and `data-exiting`) with `.tooltip__arrow` (an svg that points down; rotate it for the other sides), and `.tooltip__wrapper` when it takes `plain`. `Check` is a React Aria checkbox with `.choice` (and `data-selected`, `data-hovered`, `data-focus-visible`, `data-disabled`) holding `.choice__mark`, the box the app draws, then the children. `StepNav` (in `packages/app`) is a nav named Creation steps that holds `ol.steps`. Each step is a React Aria button `.steps__step` (with `aria-current="step"` on the open step) holding `.steps__number`, `.steps__name` and the mark the app passes. Its buttons are plain React Aria buttons, so each app draws them in its own button look. `Counter` is `.counter` (with `data-noted` when it has a note, and the class you pass added), `.counter__label`, `.counter__roll` (the label as a button, with `onRoll`), `.counter__minus`, `.counter__plus`, `.counter__value` (with `data-warn`) and `.counter__note`. Its buttons are plain React Aria buttons, so each app draws them in its own button look. `Select` is a native `<select>` that takes `options` (or `groups`) as data: each option is `{ value, label, disabled? }`. It is `.select` (the root), `.select__control` (the box around the select, where an app draws a chevron with `::after`), `.select__input` (the `<select>`, with the class you pass added) and `.select__hint`. It is named by `aria-label` unless it takes `visible`; then `.select__label` shows the text, with `.select__required` after it when it is `required`. A `placeholder` draws a disabled first option, and the select has `data-placeholder` while it shows that option. An app that wants a bare select in a row sets `.select` and `.select__control` to `display: contents`. `Hint` is `.hint`, `EmptyState` is `.empty-state` (the box, with the class you pass added) with `.empty-state__icon`, `.empty-state__title` and `.empty-state__action`, each drawn only when its prop is given, and `SubList` (in `packages/app`) is `.sub-list__error` and `.sub-list__empty`. `Button` is `.btn`, styled by its `data-variant`, `data-size`, `data-full-width` and `data-icon-only` attributes, with `.btn__label` (the span around its content; `display: contents` keeps the old layout) and `.btn__spinner` when it takes `loading`. `CopyButton` is a `Button`, so it takes the same class and props. `Field` and `NumField` are `.field` (the React Aria text or number field, with the class you pass added, and `.field--bare` on a `NumField` with no label), `.field__label`, `.field__hint` and `.field__error` (the field also has `data-invalid` when it has an error), and `.field__control` (the row around the input and a `slot` control, drawn only when a `slot` is given). Style the input as `.field input` and `.field textarea`. A field that takes `clearable` (the content of the clear button) draws `.field__clear` after the input and sets `data-clearable` on the input. A required field has `data-required`, so show the star in CSS. `error={true}` marks the field invalid without text. Children mode (a React Aria `Input` you bring as the child) gives only the label, hint and error. `Tabs`, `TabList`, `Tab`, `TabPanels` and `TabPanel` are `.tabs` (the root, with the class you pass added), `.tabs__list`, `.tabs__tab`, `.tabs__panels` and `.tabs__panel`. A tab has `data-selected`, `data-hovered` and `data-focus-visible`. A `TabPanel` with `keepMounted` mounts when first shown, then stays in the page with the `hidden` attribute. Scope your tab styles with child selectors (`.page-tabs > .tabs__panel`), because a panel can hold another set of tabs.

`SupporterSection` (in `packages/app/Premium.tsx`, the premium section of a game page) is `.supporter` (a section, with `data-active` while premium is on), `.supporter__title` (an h2) with `.supporter__toggle` (the button that opens and closes the section, `aria-expanded`), then `.supporter__form`: `.supporter__status`, `.supporter__code` (a `Field`), `.supporter__submit` (a `Button`), an `ErrorNote`, then `.supporter__links` (Polar's checkout while premium is off, and its customer page). The section is open under "Premium" while premium is off, and closed under "Premium: Active" once it is on. The app places it last on the game page.

`ToastProvider` in `packages/browser/toast.tsx` is the model: it owns timing and announcements, and each app draws its own toast. Its `toast-region` and `toast-announcer` classes predate this page and stay as they are. `GlobalAlerts.css` is the one shared file with styles, and it uses system colors only so it is the same in every app.

## Adding a component

1. Check that two or more apps build the same thing today.
2. Put it in `packages/browser` without CSS, with a test next to it. A part that only the shared pages use goes in `packages/app`.
3. Switch every app that has its own copy to it and delete the copies.
4. In each app, rename the app's CSS selectors to the component's names, keeping the declarations.
