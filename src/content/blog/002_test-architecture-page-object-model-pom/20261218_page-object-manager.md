---
title: "The Page Object Manager: one entry point for every page"
description: "Group your page objects behind one class, create them lazily, and hand it to tests as a fixture instead of building it in beforeEach."
date: 2026-12-18
series: "Test Architecture - Page Object Model (POM)"
---

In [the previous chapter](/blog/test-architecture-page-object-model-pom/page-object-model/) every page object got its own fixture. That works for two pages. Once a suite covers login, dashboard, shop, cart and checkout, `fixtures.ts` grows a block per page, and an end-to-end test starts with a long list of arguments. A Page Object Manager fixes that: one class that knows every page object, and one fixture that hands it to the test.

## The problem: a fixture per page

Here's a checkout journey, written with one fixture per page:

```ts
test('completes checkout', async ({ loginPage, shopPage, cartPage, confirmationPage }) => {
  await loginPage.goto();
  await loginPage.login('qa@example.com', 's3cret-pass');
  await shopPage.goto();
  await shopPage.addToCart('Blue Notebook');
  await shopPage.openCart();
  await cartPage.checkout();
  await expect(confirmationPage.heading).toBeVisible();
});
```

Nothing is wrong with it, but every new page means a new type, a new fixture and a new import in `fixtures.ts`. The argument list keeps growing, and it's easy to forget which fixture names exist.

## A Page Object Manager

The manager is a small class that takes the `page` and exposes one property per page object:

```ts
// pages/PageManager.ts
import type { Page } from '@playwright/test';
import { LoginPage } from './LoginPage';
import { DashboardPage } from './DashboardPage';
import { ShopPage } from './ShopPage';
import { CartPage } from './CartPage';
import { ConfirmationPage } from './ConfirmationPage';

export class PageManager {
  constructor(private readonly page: Page) {}

  private _loginPage?: LoginPage;
  private _dashboardPage?: DashboardPage;
  private _shopPage?: ShopPage;
  private _cartPage?: CartPage;
  private _confirmationPage?: ConfirmationPage;

  get loginPage() {
    return (this._loginPage ??= new LoginPage(this.page));
  }
  get dashboardPage() {
    return (this._dashboardPage ??= new DashboardPage(this.page));
  }
  get shopPage() {
    return (this._shopPage ??= new ShopPage(this.page));
  }
  get cartPage() {
    return (this._cartPage ??= new CartPage(this.page));
  }
  get confirmationPage() {
    return (this._confirmationPage ??= new ConfirmationPage(this.page));
  }
}
```

The same test now asks for one thing:

```ts
test('completes checkout', async ({ pom }) => {
  await pom.loginPage.goto();
  await pom.loginPage.login('qa@example.com', 's3cret-pass');
  await pom.shopPage.goto();
  await pom.shopPage.addToCart('Blue Notebook');
  await pom.shopPage.openCart();
  await pom.cartPage.checkout();
  await expect(pom.confirmationPage.heading).toBeVisible();
});
```

Type `pom.` and the editor lists every page in the app. A new page is one getter in one file, and no test signature changes.

## Lazy loading with getters

Each getter creates its page object the first time it's read and keeps it for the rest of the test. `??=` assigns only when the field is still `undefined`.

Why not create everything in the constructor?

- **A test pays only for what it uses.** The login test never builds `CartPage`. With five pages it doesn't matter; with fifty, or with page objects whose constructors do real work (building component objects, reading test data), it does.
- **The same instance every time.** `pom.cartPage` returns the same object on every read, so any state a page object keeps, like a selected row, survives between steps.
- **No order problems.** Nothing is built until it's needed, so adding a page object never breaks the others.

Be clear about what laziness doesn't do: it doesn't make locators lazier. Playwright locators already find elements only when you act on them, as covered in the previous chapter. The getters delay *creating the object*, not finding the element.

## Set it up as a fixture

Register the manager once in `fixtures.ts`:

```ts
// fixtures.ts
import { test as base } from '@playwright/test';
import { PageManager } from './pages/PageManager';

export const test = base.extend<{ pom: PageManager }>({
  pom: async ({ page }, use) => {
    await use(new PageManager(page));
  },
});

export { expect } from '@playwright/test';
```

And use it like any built-in fixture, including in hooks:

```ts
// tests/login.spec.ts
import { test, expect } from '../fixtures';

test.beforeEach(async ({ pom }) => {
  await pom.loginPage.goto();
});

test('valid user reaches the dashboard', async ({ pom }) => {
  await pom.loginPage.login('qa@example.com', 's3cret-pass');
  await expect(pom.dashboardPage.heading).toBeVisible();
});

test('wrong password shows an error', async ({ pom }) => {
  await pom.loginPage.login('qa@example.com', 'wrong');
  await expect(pom.loginPage.alert).toHaveText('Invalid credentials');
});
```

`pom` is test-scoped, like `page`: every test gets a fresh manager for its own browser page, so tests stay independent and can run in parallel.

## The beforeEach alternative

Without fixtures, you build the manager in a hook and keep it in a variable:

```ts
// tests/login.spec.ts
import { test, expect } from '@playwright/test';
import { PageManager } from '../pages/PageManager';

let pom: PageManager;

test.beforeEach(async ({ page }) => {
  pom = new PageManager(page);
  await pom.loginPage.goto();
});

test('valid user reaches the dashboard', async () => {
  await pom.loginPage.login('qa@example.com', 's3cret-pass');
  await expect(pom.dashboardPage.heading).toBeVisible();
});
```

It works, and it's a fine first step in a suite that has no fixtures file yet. It has costs that grow with the suite:

- **Repeated in every spec file.** The `let` and the hook are copied into each file, which is the duplication the manager was meant to remove.
- **A shared variable between tests.** `pom` is reassigned before each test. Playwright runs each file's tests one at a time per worker, so it's safe, but a test that reads `pom` outside the hook's reach, for example at the top of a `describe`, gets `undefined` or the previous test's manager.
- **Hidden dependencies.** A test that takes no arguments doesn't say what it uses. With the fixture, `async ({ pom })` does.
- **Doesn't compose.** Other fixtures can depend on `pom`, such as a `loggedIn` fixture that signs in first. A variable set in a hook can't be used that way.

The recommendation: **make the manager a fixture**, and keep `beforeEach` for steps the tests share, like `pom.loginPage.goto()`.

## Building on the manager fixture

Because `pom` is a fixture, other fixtures can use it. A signed-in starting point for every shop test:

```ts
// fixtures.ts
export const test = base.extend<{ pom: PageManager; loggedIn: PageManager }>({
  pom: async ({ page }, use) => {
    await use(new PageManager(page));
  },
  loggedIn: async ({ pom }, use) => {
    await pom.loginPage.goto();
    await pom.loginPage.login('qa@example.com', 's3cret-pass');
    await use(pom);
  },
});
```

```ts
test('adds an item to the cart', async ({ loggedIn: pom }) => {
  await pom.shopPage.goto();
  await pom.shopPage.addToCart('Blue Notebook');
  await expect(pom.shopPage.cartCount).toHaveText('Cart (1)');
});
```

The test still shows what it checks; how it got signed in lives in one place.

## More than one tab

A manager belongs to one `page`. When a test opens a second tab or a second user, give that page its own manager:

```ts
test('order shows up for the admin', async ({ pom, browser }) => {
  const adminContext = await browser.newContext();
  const admin = new PageManager(await adminContext.newPage());

  // ...customer checks out with `pom`, admin verifies with `admin`

  await adminContext.close();
});
```

## Common mistakes

- **Flows in the manager.** `pom.loginAndCheckout()` turns the manager into a second layer of page objects. The manager only creates page objects; actions belong on them, and journeys belong in tests or fixtures.
- **Assertions in the manager.** Same rule as for page objects: tests check things.
- **Giving page objects the manager.** If `CartPage` takes a `PageManager` to return `pom.confirmationPage` after checkout, the classes depend on each other in a circle. Let the test pick the next page.
- **A worker-scoped manager.** `page` is created per test, so a manager shared across a worker would point at a closed page. Keep `pom` test-scoped.
- **Building every page in the constructor.** It works until a constructor does real work. Getters cost nothing and keep the option open.

## What's next

The manager answers "which page am I on?". Real pages repeat pieces, though: the header with the cart count, a product card, a date picker. The next chapter splits those into component objects that page objects share.
