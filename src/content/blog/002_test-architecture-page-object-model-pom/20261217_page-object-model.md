---
title: "The Page Object Model in Playwright"
description: "Move locators and page actions into page objects, inject them with fixtures, and keep assertions where they belong: in the test."
date: 2026-12-17
series: "Test Architecture - Page Object Model (POM)"
draft: true
---

Good locators make a single test stable. Once you have dozens of tests, a new problem appears: the same locators are copied into every file. The Page Object Model (POM) fixes that by giving each page one place in the code that knows how it works.

## The problem: copy-pasted locators

Here are two login tests using the role and label locators from [Playwright from zero, part 2](/blog/playwright-from-zero/locators/):

```ts
test('valid user reaches the dashboard', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('qa@example.com');
  await page.getByLabel('Password').fill('s3cret-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('wrong password shows an error', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('qa@example.com');
  await page.getByLabel('Password').fill('wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Invalid credentials');
});
```

The locators are good, but they're repeated. If the button is renamed from "Sign in" to "Log in", you fix it in every test that logs in. With 40 such tests, that's a morning gone.

## A first page object

A page object is a class that wraps one page. It holds the page's locators and the actions a user can take there:

```ts
// pages/LoginPage.ts
import type { Page, Locator } from '@playwright/test';

export class LoginPage {
  readonly page: Page;
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly alert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.email = page.getByLabel('Email');
    this.password = page.getByLabel('Password');
    this.submit = page.getByRole('button', { name: 'Sign in' });
    this.alert = page.getByRole('alert');
  }

  async goto() {
    await this.page.goto('/login');
  }

  async login(email: string, password: string) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}
```

Two details matter:

- **Locators are created in the constructor, but nothing is searched yet.** A Playwright locator is lazy: it finds the element only when you act on it or assert on it. That's why it's safe to define them all up front.
- **Methods describe what a user does, not how.** `login(email, password)` reads like a sentence in a test case. The steps inside can change without touching any test.

The dashboard gets its own, much smaller, page object:

```ts
// pages/DashboardPage.ts
import type { Page, Locator } from '@playwright/test';

export class DashboardPage {
  readonly heading: Locator;

  constructor(page: Page) {
    this.heading = page.getByRole('heading', { name: 'Dashboard' });
  }
}
```

## Using it in a test

```ts
import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { DashboardPage } from '../pages/DashboardPage';

test('valid user reaches the dashboard', async ({ page }) => {
  const loginPage = new LoginPage(page);
  const dashboard = new DashboardPage(page);

  await loginPage.goto();
  await loginPage.login('qa@example.com', 's3cret-pass');
  await expect(dashboard.heading).toBeVisible();
});
```

The test now says *what* is being checked. *How* to log in lives in one file. Renaming the button is a one-line change.

## Keep assertions in the test

It's tempting to add a method like `expectLoggedIn()` to the page object. Avoid it as a default:

- **The test should show what it verifies.** Someone reading `login.spec.ts` should see the expected outcome without opening another file.
- **Different tests check different things.** One test wants the dashboard heading, another wants the alert text. Expose the locators and let each test assert what it cares about.
- **Failures point to the right place.** When an assertion lives in the test, the report shows the line of the test that failed, not a line buried inside a helper.

A rule of thumb: **page objects do things and find things; tests check things.**

## Inject page objects with fixtures

Creating page objects with `new` at the top of every test is repetitive too. Playwright's fixtures can build them for you:

```ts
// fixtures.ts
import { test as base } from '@playwright/test';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';

type Pages = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
};

export const test = base.extend<Pages>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
});

export { expect } from '@playwright/test';
```

Tests import `test` from your fixtures file instead of from `@playwright/test`, then ask for the page objects by name:

```ts
// tests/login.spec.ts
import { test, expect } from '../fixtures';

test.beforeEach(async ({ loginPage }) => {
  await loginPage.goto();
});

test('valid user reaches the dashboard', async ({ loginPage, dashboardPage }) => {
  await loginPage.login('qa@example.com', 's3cret-pass');
  await expect(dashboardPage.heading).toBeVisible();
});

test('wrong password shows an error', async ({ loginPage }) => {
  await loginPage.login('qa@example.com', 'wrong');
  await expect(loginPage.alert).toHaveText('Invalid credentials');
});
```

Fixtures are created only for the tests that use them, every test gets fresh instances, and TypeScript autocompletes `loginPage.` in your editor.

## Project layout

```
pages/
  DashboardPage.ts
  LoginPage.ts
tests/
  login.spec.ts
fixtures.ts
playwright.config.ts
```

`page.goto('/login')` works with a relative path because `baseURL` is set once in `playwright.config.ts`, as covered in [Playwright from zero, part 1](/blog/playwright-from-zero/setup/).

## Common mistakes

- **Waits inside page objects.** `waitForTimeout(2000)` in a shared method slows down every test that calls it. Actions and web-first assertions already wait.
- **One giant page object.** If a class has 60 locators, it's probably several pages. Split it.
- **Methods for every click.** `clickSubmitButton()` adds a layer without adding meaning. Expose the locator, or write a method for a real user task like `login()`.
- **Hidden assertions.** A method called `login()` that also checks the dashboard makes it impossible to reuse for the wrong-password test.
- **Page objects for API tests.** API tests don't have pages. A small typed client, for example `notesApi.create(note)`, plays the same role there.

## Takeaway

One page, one class, one place to change. Page objects own locators and user actions, fixtures hand them to your tests, and tests keep the assertions. The [UI - Login flow demo](/projects/login-flow) runs the same login tests you've seen in this chapter.
