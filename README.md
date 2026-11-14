# Cashatk

A personal budget tracker for one currency, Egyptian pounds (EGP). The Angular client and Express API run together on a local server. Node's built-in SQLite driver stores accounts and entries on disk.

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
