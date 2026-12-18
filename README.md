# Cashatk

A personal budget tracker for one currency, Egyptian pounds (EGP). The Angular client and Express API run together on a local server. Node's built-in SQLite driver stores accounts and entries on disk.

## Figma prototype

Import [Cashatk.fig](figma/Cashatk.fig) into Figma to explore the linked screens. For working forms and calculations, open [the offline demo](figma/plugin/ui.html) locally or follow the [Figma plugin guide](figma/README.md).

## Run locally

Use Node.js 22.18 or later in the 22.x series and npm. Tested with Node.js 22.24.0. This release prints an experimental SQLite warning.

```sh
npm ci
npm run build
npm start
```

Open [Cashatk](http://127.0.0.1:4200). Sign in with `nour.hassan@example.com` and `Cairo2026!` for a disposable preview, or **Create account** for an empty persistent ledger. Use synthetic data for demonstrations. Sign out of a preview to delete its records. Preview accounts with expired sessions are cleaned up on a subsequent sign-in. Registration and login are local. There is no email verification or password recovery service.

For a working practice account, sign in with username `test` and password `test`. It starts empty. SQLite keeps edits after logout and restart. A separate browser cookie identifies the practice ledger for up to one year after sign-in. Clearing cookies or switching browsers starts a new ledger. Anyone using the same browser profile can reopen it. Use fictional information only. Pip answers locally in this mode. Register a personal account for cross-browser access.

The server defaults to loopback. For an external demo, set CASHATK_HOST=0.0.0.0 and CASHATK_HTTP_DEMO=1 on separate lines in a local .env file before running npm start. Remove both lines and restart to restore local-only access. Plain HTTP is unencrypted. Use only sample data and disposable credentials. Set PORT to change the port and DB_FILE to change the path to the database. The default is data/cashatk.sqlite. Keep that folder private. Back up the database while the server is stopped. Rebuild after changing client code. Internet access is needed for dependency installation, then the app runs locally with bundled assets.

## Language and appearance

Use **العربية** or **English** at sign-in or in the workspace. The language, motion and palette preferences stay in this browser. Switching language preserves the active account and month. Amounts accept Arabic or Western digits, including ١٢٣٫٥٠. Stored amounts are always integer piastres. In Arabic the interface runs right to left, with dates localized and signed amounts kept together. The system date input follows your browser.

The three palettes are Folio, Blueprint and Botanical. The opening screen follows route readiness. Changing language or palette uses a short circular transition in browsers supporting the [View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition). Unsupported browsers switch instantly. The motion switch and operating system reduced-motion setting disable these effects.

## Using the app

- The date in the header selects a month across all six pages. Use the arrows to step through adjacent months or select a month and year directly.
- Dashboard shows monthly net cash flow, cumulative daily net, category totals, budget warnings and goal progress. Hover or tap the chart for details. The spending chart segments and category names open filtered expenses. The keyboard-accessible daily text view follows the chart.
- Enter the expense amount first. If you skip the description, Cashatk displays the category as the title.
- Click a transaction to correct it or request deletion. Expenses and Income support category and text filters. A recurring flag identifies repeated bills for manual entry. It never schedules a second charge.
- Budgets sets a spending limit per category per calendar month. Uncapped categories remain visible. Review your income, planned limits and actual spending together.
- Goals keeps contributions separate from spending. Expand a goal's contribution history to edit it. Deleting a goal removes its contributions after confirmation.
- Reports shows income versus expenses, category variance and savings progress. Use Print / PDF for the selected month.

- Press Ctrl+K or ⌘ K to find a page, action or transaction. Click a date or amount heading to sort. Choose a scene in the sidebar and turn animations off if desired. The browser’s reduced motion preference takes priority.
- Click Pip or the status under the balance to try hypothetical spending. The preview has no save action. At least 50% of income left shows Strong, 20% to under 50% shows On track, 0% to under 20% shows Running low. Negative net shows a shortfall. No income and no spending produces a neutral state. These are display choices independent of individual category limits.

## Ask Pip

Click **Ask Pip** on any finance page. Each question uses the selected month. Local mode uses deterministic rules and needs no external API. Try **Check budgets** or **Compare last month**. It cannot change records. The thread resets when you switch months or leave the page.

To enable [DeepSeek Flash](https://api-docs.deepseek.com/) locally, create a private .env file using .env.example as a guide. Set DEEPSEEK_API_KEY to a fresh key there and restart the Node server. Keep this file outside version control. Refresh or sign in again to see the **Use DeepSeek Flash** checkbox. The public HTTP demo should stay in local mode. If enabled on a public server, anyone who can open a preview or register could spend API credits. Requests are limited to 12 per minute per IP.

Cloud mode is off by default. When selected, the server sends the question, month, totals including recurring expenses, previous month totals, category names with expenses and limits, and goal names with progress to DeepSeek. Avoid personal details in these fields. The server omits account identifiers and individual transaction descriptions. It sends each question independently. Check generated answers against Reports. If a cloud request fails or times out, the interface labels the local fallback. No conversation is saved to SQLite.

## Calculation rules

Store amounts in integer piastres. Entries must be positive, have at most two decimal places and be below EGP 100 million. Correct a refund by editing or removing the original entry. Dates use the calendar day entered, including future dates. A future record counts in its selected month. Net equals income minus expenses, even when negative. No balances roll over. Category variance equals limit minus spending. Negative variance is shown as an amount over budget. Each goal shows the cumulative contributions through the selected month divided by its target, rounded down to a whole percent. Contributions beyond the target are rejected. The month is a local preference per account. Financial records and sessions live on the server. Refresh after changing data in another browser.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
```

If Chromium is already installed, set CHROMIUM_PATH to its executable to skip the Playwright download. Browser tests start an isolated in-memory server on port 4262. The API integration test restarts a temporary file-backed database. The tests cover the expense lifecycle, goal math, dates, validation, write failures, screen sizes, automated accessibility rules and separate account ownership.

## Code map

| Location | Responsibility |
| --- | --- |
| src/main.ts | Standalone app, routes, authentication guard |
| src/core/store.ts | Shared month observable, typed HTTP calls and server-confirmed updates |
| src/core/finance.ts | Integer amounts and monthly aggregates |
| src/core/transition.ts | Circular transitions, loading and motion preferences |
| src/core/i18n/ | Language selection, text direction, Arabic labels and preview names |
| src/features/auth/ | Account forms and sample preview |
| src/features/workspace/ | Shared month navigation, filters, budgets, goals and ledger views |
| src/features/dashboard/, src/features/reports/ | Interactive overview and printable summaries |
| src/features/assistant/, server/assistant.js | Questions, local answers and optional DeepSeek requests |
| src/features/editor/ | Validated financial entry dialog and confirmations |
| src/features/pip/, src/features/appearance/ | Spending simulator, scenes, reduced motion and goal celebrations |
| src/features/search/ | Keyboard navigation and transaction lookup |
| src/shared/ | Reusable rows, panels, icons and Chart.js lifecycle |
| src/styles/ | Base styles, desktop layout, palettes, motion and Pip styles |
| server/arabic-answers.js | Arabic local replies using the selected month |
| server/app.js | SQLite schema, salted scrypt passwords, session cookies, ownership and CRUD |
| server/sample.js | Isolated preview entries |
| test/ | Node integration and calculations, browser flows and axe checks |

## Design references and credits

The interface uses [Angular Material](https://material.angular.dev/), [Chart.js](https://www.chartjs.org/), [Manrope](https://fontsource.org/fonts/manrope), [Phosphor Duotone](https://github.com/phosphor-icons/core), [Lucide](https://lucide.dev/) and [canvas-confetti](https://github.com/catdad/canvas-confetti). The favicon adapts Lucide Layers. Icon and font licenses are in public. The four illustrated otter poses were generated with ImageGen. [Newsreader](https://fontsource.org/fonts/newsreader) and [IBM Plex Sans Arabic](https://fontsource.org/fonts/ibm-plex-sans-arabic) are bundled locally. Visual and layout references include [Awwwards minimalist websites](https://www.awwwards.com/websites/minimalist/) and [W3C directionality guidance](https://www.w3.org/International/questions/qa-html-dir). Motion design references include [Animate](https://github.com/emilkowalski/skill/tree/main/skills/animate) and [Choreograph](https://github.com/emilkowalski/skill/tree/main/skills/choreograph).

Interaction references include [Monzo Trends](https://monzo.com/help/budgeting-overdrafts-savings/trends-spending-and-balance-web), [Actual Budget's manual transactions](https://actualbudget.org/docs/transactions/importing/) and [YNAB targets](https://support.ynab.com/how-to-use-targets-rk5kkI9ks). The design review used [Frontend Design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) and [Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines).
