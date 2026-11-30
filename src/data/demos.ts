// Each demo drives the whole showcase: the spec shown on screen, the mock app the
// "browser" renders, and the scripted steps the simulator replays.
// `line` is the 1-based line of `spec` that a step is executing.

export type MockElement =
  | { id: string; type: 'heading' | 'text' | 'button'; text: string }
  | { id: string; type: 'input'; label: string; mask?: boolean }
  | { id: string; type: 'alert' }
  /** preformatted block, e.g. a JSON request/response body */
  | { id: string; type: 'code'; text?: string };

export interface Step {
  line: number;
  kind: 'goto' | 'fill' | 'click' | 'expect' | 'request';
  /** request only: HTTP method shown in the address bar */
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  target?: string;
  /** goto/request: path; fill: text to type */
  value?: string;
  /** Human-readable step for the terminal/report */
  log: string;
  /** App changes applied after the step: switch screen and/or set element text */
  set?: { screen?: string; text?: Record<string, string> };
  /** expect only: the assertion fails */
  fail?: boolean;
  error?: string;
  /** first line of the failure message; defaults to "expect(locator) failed" */
  errorHeader?: string;
}

export interface DemoTest {
  name: string;
  /** line of the `test(` call in the spec */
  line: number;
  /** only run when "include a failing test" is ticked */
  optional?: boolean;
  steps: Step[];
}

export interface Demo {
  id: string;
  title: string;
  summary: string;
  tags: string[];
  file: string;
  describe?: string;
  baseUrl: string;
  spec: string;
  app: { screens: Record<string, MockElement[]> };
  tests: DemoTest[];
  highlights: string[];
}

const loginSpec = `import { test, expect } from '@playwright/test';

test.describe('Login', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('valid user reaches the dashboard', async ({ page }) => {
    await page.getByLabel('Email').fill('qa@example.com');
    await page.getByLabel('Password').fill('s3cret-pass');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('wrong password shows an error', async ({ page }) => {
    await page.getByLabel('Email').fill('qa@example.com');
    await page.getByLabel('Password').fill('wrong');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid credentials');
  });

  test('locked account shows a lock message', async ({ page }) => {
    await page.getByLabel('Email').fill('locked@example.com');
    await page.getByLabel('Password').fill('s3cret-pass');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText('Account locked');
  });
});`;

const checkoutSpec = `import { test, expect } from '@playwright/test';

test('adds an item to the cart', async ({ page }) => {
  await page.goto('/shop');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByTestId('cart-count')).toHaveText('Cart (1)');
});

test('completes checkout', async ({ page }) => {
  await page.goto('/shop');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByTestId('cart-count').click();
  await expect(page.getByText('Total: $12.00')).toBeVisible();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
});`;

const notesApiSpec = `import { test, expect } from '@playwright/test';

test.describe.serial('Notes API', () => {
  let noteId: string;

  test('POST creates a note', async ({ request }) => {
    const res = await request.post('/api/notes', {
      data: { title: 'Release 2.4', body: 'Smoke tests passed' },
    });
    expect(res.status()).toBe(201);
    noteId = (await res.json()).id;
  });

  test('GET returns the saved note', async ({ request }) => {
    const res = await request.get(\`/api/notes/\${noteId}\`);
    expect(res.ok()).toBeTruthy();
    expect(await res.json()).toMatchObject({ title: 'Release 2.4', body: 'Smoke tests passed' });
  });

  test('response matches the note signature', async ({ request }) => {
    const res = await request.get(\`/api/notes/\${noteId}\`);
    expect(await res.json()).toEqual({
      id: expect.any(String),
      title: expect.any(String),
      body: expect.any(String),
      createdAt: expect.stringMatching(/^\\d{4}-\\d{2}-\\d{2}T/),
    });
  });

  test('DELETE removes the note', async ({ request }) => {
    const del = await request.delete(\`/api/notes/\${noteId}\`);
    expect(del.status()).toBe(204);
    const res = await request.get(\`/api/notes/\${noteId}\`);
    expect(res.status()).toBe(404);
  });

  test('rejects a note without a title', async ({ request }) => {
    const res = await request.post('/api/notes', { data: { body: 'No title' } });
    expect(res.status()).toBe(400);
  });
});`;

const noteJson = JSON.stringify(
  { id: 'n_8f3a2c', title: 'Release 2.4', body: 'Smoke tests passed', createdAt: '2026-11-27T10:15:00Z' },
  null,
  2
);
const notePath = '/api/notes/n_8f3a2c';
const getNote = (line: number) => ({
  line,
  kind: 'request' as const,
  method: 'GET' as const,
  value: notePath,
  log: `request.get('${notePath}')`,
  set: { screen: 'console', text: { reqline: `GET ${notePath}`, reqbody: '', status: '200 OK', resbody: noteJson } },
});

const authoritiesSpec = `import { test, expect } from '@playwright/test';

test.describe.serial('Authorities', () => {
  test('reports are blocked without the authority', async ({ browser }) => {
    const admin = await browser.newPage({ storageState: '.auth/admin.json' });
    await admin.goto('/admin/roles/viewer');
    await admin.getByRole('checkbox', { name: 'View reports' }).setChecked(false);
    await expect(admin.getByRole('checkbox', { name: 'View reports' })).not.toBeChecked();

    const viewer = await browser.newPage({ storageState: '.auth/viewer.json' });
    await viewer.goto('/reports');
    await expect(viewer.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  });

  test('reports are reachable with the authority', async ({ browser }) => {
    const admin = await browser.newPage({ storageState: '.auth/admin.json' });
    await admin.goto('/admin/roles/viewer');
    await admin.getByRole('checkbox', { name: 'View reports' }).setChecked(true);
    await expect(admin.getByRole('checkbox', { name: 'View reports' })).toBeChecked();

    const viewer = await browser.newPage({ storageState: '.auth/viewer.json' });
    await viewer.goto('/reports');
    await expect(viewer.getByRole('heading', { name: 'Reports' })).toBeVisible();
  });
});`;

const emailsSpec = `import { test, expect } from '@playwright/test';

test('checkout sends an order received email', async ({ page }) => {
  await page.goto('/shop');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByTestId('cart-count').click();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();

  // Test mailbox (Mailpit) catches every email the app sends
  await page.goto('http://localhost:8025');
  await page.getByRole('link', { name: /Order received/ }).click();
  await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
  await expect(page.getByText('To: qa@example.com')).toBeVisible();
  await expect(page.getByText('Order #1042')).toBeVisible();
});`;

const apiUiSpec = `import { test, expect } from '@playwright/test';

test('order created via API can be cancelled in the UI', async ({ page, request }) => {
  const res = await request.post('/api/orders', {
    data: { item: 'Blue Notebook', quantity: 2 },
  });
  expect(res.status()).toBe(201);
  const { id } = await res.json();

  await page.goto(\`/orders/\${id}\`);
  await expect(page.getByText('Blue Notebook × 2')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await expect(page.getByRole('status')).toHaveText('Order cancelled');

  const check = await request.get(\`/api/orders/\${id}\`);
  expect((await check.json()).status).toBe('cancelled');
});`;

const orderJson = (status: string) =>
  JSON.stringify({ id: 'ord_1042', item: 'Blue Notebook', quantity: 2, status }, null, 2);

export const demos: Demo[] = [
  {
    id: 'login-flow',
    title: 'UI - Login flow',
    summary:
      'Authentication coverage with role-based locators: the happy path, a rejected password and a locked account, with one deliberately failing check to show how failures are reported.',
    tags: ['Playwright', 'TypeScript', 'Locators', 'Assertions'],
    file: 'login.spec.ts',
    describe: 'Login',
    baseUrl: 'https://demo.example.com',
    spec: loginSpec,
    highlights: [
      'Accessible, role-based locators instead of brittle CSS selectors',
      'A beforeEach hook keeps every test independent',
      'Web-first assertions that auto-wait, with no manual sleeps',
      'The failing test shows what a useful failure report looks like',
    ],
    app: {
      screens: {
        login: [
          { id: 'title', type: 'heading', text: 'Sign in' },
          { id: 'email', type: 'input', label: 'Email' },
          { id: 'password', type: 'input', label: 'Password', mask: true },
          { id: 'alert', type: 'alert' },
          { id: 'submit', type: 'button', text: 'Sign in' },
        ],
        dashboard: [
          { id: 'heading', type: 'heading', text: 'Dashboard' },
          { id: 'welcome', type: 'text', text: 'Welcome back, qa@example.com' },
        ],
      },
    },
    tests: [
      {
        name: 'valid user reaches the dashboard',
        line: 8,
        steps: [
          { line: 5, kind: 'goto', value: '/login', log: "page.goto('/login')", set: { screen: 'login' } },
          { line: 9, kind: 'fill', target: 'email', value: 'qa@example.com', log: "getByLabel('Email').fill()" },
          { line: 10, kind: 'fill', target: 'password', value: 's3cret-pass', log: "getByLabel('Password').fill()" },
          { line: 11, kind: 'click', target: 'submit', log: "getByRole('button', { name: 'Sign in' }).click()", set: { screen: 'dashboard' } },
          { line: 12, kind: 'expect', target: 'heading', log: "expect(heading 'Dashboard').toBeVisible()" },
        ],
      },
      {
        name: 'wrong password shows an error',
        line: 15,
        steps: [
          { line: 5, kind: 'goto', value: '/login', log: "page.goto('/login')", set: { screen: 'login' } },
          { line: 16, kind: 'fill', target: 'email', value: 'qa@example.com', log: "getByLabel('Email').fill()" },
          { line: 17, kind: 'fill', target: 'password', value: 'wrong', log: "getByLabel('Password').fill()" },
          { line: 18, kind: 'click', target: 'submit', log: "getByRole('button', { name: 'Sign in' }).click()", set: { text: { alert: 'Invalid credentials' } } },
          { line: 19, kind: 'expect', target: 'alert', log: "expect(alert).toHaveText('Invalid credentials')" },
        ],
      },
      {
        name: 'locked account shows a lock message',
        line: 22,
        optional: true,
        steps: [
          { line: 5, kind: 'goto', value: '/login', log: "page.goto('/login')", set: { screen: 'login' } },
          { line: 23, kind: 'fill', target: 'email', value: 'locked@example.com', log: "getByLabel('Email').fill()" },
          { line: 24, kind: 'fill', target: 'password', value: 's3cret-pass', log: "getByLabel('Password').fill()" },
          { line: 25, kind: 'click', target: 'submit', log: "getByRole('button', { name: 'Sign in' }).click()", set: { text: { alert: 'Invalid credentials' } } },
          {
            line: 26,
            kind: 'expect',
            target: 'alert',
            log: "expect(alert).toHaveText('Account locked')",
            fail: true,
            error: 'Expected string: "Account locked"\nReceived string: "Invalid credentials"',
          },
        ],
      },
    ],
  },
  {
    id: 'checkout-flow',
    title: 'UI - Shop checkout',
    summary:
      'A multi-page purchase journey: add to cart, review the cart total and confirm the order. Shows navigation across screens and assertions on state that changes between pages.',
    tags: ['Playwright', 'E2E', 'Test IDs', 'Multi-page'],
    file: 'checkout.spec.ts',
    baseUrl: 'https://demo.example.com',
    spec: checkoutSpec,
    highlights: [
      'End-to-end journey across three screens',
      'Stable data-testid hooks for elements without an accessible name',
      'Assertions after every state change, not only at the end',
      'Each test sets up its own state, so tests can run in parallel',
    ],
    app: {
      screens: {
        shop: [
          { id: 'title', type: 'heading', text: 'Shop' },
          { id: 'item', type: 'text', text: 'Blue Notebook · $12.00' },
          { id: 'add', type: 'button', text: 'Add to cart' },
          { id: 'cartcount', type: 'button', text: 'Cart (0)' },
        ],
        cart: [
          { id: 'carttitle', type: 'heading', text: 'Your cart' },
          { id: 'line', type: 'text', text: 'Blue Notebook × 1' },
          { id: 'total', type: 'text', text: 'Total: $12.00' },
          { id: 'checkout', type: 'button', text: 'Checkout' },
        ],
        done: [
          { id: 'confirmed', type: 'heading', text: 'Order confirmed' },
          { id: 'receipt', type: 'text', text: 'A receipt was sent to qa@example.com' },
        ],
      },
    },
    tests: [
      {
        name: 'adds an item to the cart',
        line: 3,
        steps: [
          { line: 4, kind: 'goto', value: '/shop', log: "page.goto('/shop')", set: { screen: 'shop' } },
          { line: 5, kind: 'click', target: 'add', log: "getByRole('button', { name: 'Add to cart' }).click()", set: { text: { cartcount: 'Cart (1)' } } },
          { line: 6, kind: 'expect', target: 'cartcount', log: "expect(cart-count).toHaveText('Cart (1)')" },
        ],
      },
      {
        name: 'completes checkout',
        line: 9,
        steps: [
          { line: 10, kind: 'goto', value: '/shop', log: "page.goto('/shop')", set: { screen: 'shop' } },
          { line: 11, kind: 'click', target: 'add', log: "getByRole('button', { name: 'Add to cart' }).click()", set: { text: { cartcount: 'Cart (1)' } } },
          { line: 12, kind: 'click', target: 'cartcount', log: "getByTestId('cart-count').click()", set: { screen: 'cart' } },
          { line: 13, kind: 'expect', target: 'total', log: "expect(text 'Total: $12.00').toBeVisible()" },
          { line: 14, kind: 'click', target: 'checkout', log: "getByRole('button', { name: 'Checkout' }).click()", set: { screen: 'done' } },
          { line: 15, kind: 'expect', target: 'confirmed', log: "expect(heading 'Order confirmed').toBeVisible()" },
        ],
      },
    ],
  },
{
    id: 'notes-api',
    title: 'API - Notes',
    summary:
      'API tests without a browser: create a note with POST, read it back with GET, check the response signature (fields and types), then DELETE it and confirm it is gone. One test catches a validation bug.',
    tags: ['Playwright', 'API testing', 'REST', 'Schema assertions'],
    file: 'notes-api.spec.ts',
    describe: 'Notes API',
    baseUrl: 'https://api.example.com',
    spec: notesApiSpec,
    highlights: [
      "Playwright's request fixture for fast API tests with no browser",
      'A full CRUD lifecycle: create, read, verify the signature, delete',
      'Signature checks with asymmetric matchers (expect.any, expect.stringMatching)',
      'Asserts the side effect of DELETE with a follow-up GET returning 404',
      'The failing test shows a missing validation (201 instead of 400)',
    ],
    app: {
      screens: {
        console: [
          { id: 'reqh', type: 'heading', text: 'Request' },
          { id: 'reqline', type: 'text', text: 'No request sent' },
          { id: 'reqbody', type: 'code' },
          { id: 'resh', type: 'heading', text: 'Response' },
          { id: 'status', type: 'text', text: '—' },
          { id: 'resbody', type: 'code' },
        ],
      },
    },
    tests: [
      {
        name: 'POST creates a note',
        line: 6,
        steps: [
          {
            line: 7,
            kind: 'request',
            method: 'POST',
            value: '/api/notes',
            log: "request.post('/api/notes')",
            set: {
              screen: 'console',
              text: {
                reqline: 'POST /api/notes',
                reqbody: JSON.stringify({ title: 'Release 2.4', body: 'Smoke tests passed' }, null, 2),
                status: '201 Created',
                resbody: noteJson,
              },
            },
          },
          { line: 10, kind: 'expect', target: 'status', log: 'expect(res.status()).toBe(201)' },
        ],
      },
      {
        name: 'GET returns the saved note',
        line: 14,
        steps: [
          getNote(15),
          { line: 16, kind: 'expect', target: 'status', log: 'expect(res.ok()).toBeTruthy()' },
          { line: 17, kind: 'expect', target: 'resbody', log: 'expect(body).toMatchObject({ title, body })' },
        ],
      },
      {
        name: 'response matches the note signature',
        line: 20,
        steps: [
          getNote(21),
          { line: 22, kind: 'expect', target: 'resbody', log: 'expect(body).toEqual({ id, title, body, createdAt })' },
        ],
      },
      {
        name: 'DELETE removes the note',
        line: 30,
        steps: [
          {
            line: 31,
            kind: 'request',
            method: 'DELETE',
            value: notePath,
            log: `request.delete('${notePath}')`,
            set: { screen: 'console', text: { reqline: `DELETE ${notePath}`, status: '204 No Content' } },
          },
          { line: 32, kind: 'expect', target: 'status', log: 'expect(del.status()).toBe(204)' },
          {
            line: 33,
            kind: 'request',
            method: 'GET',
            value: notePath,
            log: `request.get('${notePath}')`,
            set: {
              text: {
                reqline: `GET ${notePath}`,
                status: '404 Not Found',
                resbody: JSON.stringify({ error: 'Note not found' }, null, 2),
              },
            },
          },
          { line: 34, kind: 'expect', target: 'status', log: 'expect(res.status()).toBe(404)' },
        ],
      },
      {
        name: 'rejects a note without a title',
        line: 37,
        optional: true,
        steps: [
          {
            line: 38,
            kind: 'request',
            method: 'POST',
            value: '/api/notes',
            log: "request.post('/api/notes')",
            set: {
              screen: 'console',
              text: {
                reqline: 'POST /api/notes',
                reqbody: JSON.stringify({ body: 'No title' }, null, 2),
                status: '201 Created',
                resbody: JSON.stringify(
                  { id: 'n_91b7d0', title: null, body: 'No title', createdAt: '2026-11-27T10:15:04Z' },
                  null,
                  2
                ),
              },
            },
          },
          {
            line: 39,
            kind: 'expect',
            target: 'status',
            log: 'expect(res.status()).toBe(400)',
            fail: true,
            errorHeader: 'expect(received).toBe(expected) // Object.is equality',
            error: 'Expected: 400\nReceived: 201',
          },
        ],
      },
    ],
  },
{
    id: 'authorities',
    title: 'UI - Authorities',
    summary:
      'Permission checks across two users: an admin switches the "View reports" authority off and the viewer gets Access denied, then switches it back on and the viewer can open the page.',
    tags: ['Playwright', 'Permissions', 'Multi-user', 'storageState'],
    file: 'authorities.spec.ts',
    describe: 'Authorities',
    baseUrl: 'https://demo.example.com',
    spec: authoritiesSpec,
    highlights: [
      'Two signed-in users in one test, each with its own saved session (storageState)',
      'setChecked() is idempotent, so the test sets state instead of blindly toggling',
      'Asserts both sides: blocked without the authority, reachable with it',
      'Serial mode, because both tests change the same shared role',
    ],
    app: {
      screens: {
        roles: [
          { id: 'rtitle', type: 'heading', text: 'Role · Viewer' },
          { id: 'rsub', type: 'text', text: 'Signed in as admin@example.com' },
          { id: 'perm', type: 'button', text: '☑ View reports' },
          { id: 'perm2', type: 'text', text: '☐ Export data' },
        ],
        denied: [
          { id: 'denied', type: 'heading', text: 'Access denied' },
          { id: 'dsub', type: 'text', text: '403 · Your role is missing the "View reports" authority.' },
        ],
        reports: [
          { id: 'reports', type: 'heading', text: 'Reports' },
          { id: 'rsum', type: 'text', text: 'Q3 summary · 214 runs · 98% pass rate' },
        ],
      },
    },
    tests: [
      {
        name: 'reports are blocked without the authority',
        line: 4,
        steps: [
          { line: 6, kind: 'goto', value: '/admin/roles/viewer', log: "admin.goto('/admin/roles/viewer')", set: { screen: 'roles' } },
          { line: 7, kind: 'click', target: 'perm', log: "getByRole('checkbox', { name: 'View reports' }).setChecked(false)", set: { text: { perm: '☐ View reports' } } },
          { line: 8, kind: 'expect', target: 'perm', log: 'expect(checkbox).not.toBeChecked()' },
          { line: 11, kind: 'goto', value: '/reports', log: "viewer.goto('/reports')", set: { screen: 'denied' } },
          { line: 12, kind: 'expect', target: 'denied', log: "expect(heading 'Access denied').toBeVisible()" },
        ],
      },
      {
        name: 'reports are reachable with the authority',
        line: 15,
        steps: [
          { line: 17, kind: 'goto', value: '/admin/roles/viewer', log: "admin.goto('/admin/roles/viewer')", set: { screen: 'roles', text: { perm: '☐ View reports' } } },
          { line: 18, kind: 'click', target: 'perm', log: "getByRole('checkbox', { name: 'View reports' }).setChecked(true)", set: { text: { perm: '☑ View reports' } } },
          { line: 19, kind: 'expect', target: 'perm', log: 'expect(checkbox).toBeChecked()' },
          { line: 22, kind: 'goto', value: '/reports', log: "viewer.goto('/reports')", set: { screen: 'reports' } },
          { line: 23, kind: 'expect', target: 'reports', log: "expect(heading 'Reports').toBeVisible()" },
        ],
      },
    ],
  },
  {
    id: 'emails',
    title: 'UI - Emails',
    summary:
      'Checks a side effect the user never sees in the app: after checkout, the test opens a test mailbox and confirms the "Order received" email arrived with the right recipient and order number.',
    tags: ['Playwright', 'E2E', 'Email testing', 'Mailpit'],
    file: 'emails.spec.ts',
    baseUrl: 'https://demo.example.com',
    spec: emailsSpec,
    highlights: [
      'Verifies outgoing email, not just the on-screen confirmation',
      'A local test mailbox (Mailpit) catches mail, so nothing reaches real inboxes',
      'Asserts the recipient and the order number, not only that some email exists',
      'One journey across two apps: the shop and the mailbox',
    ],
    app: {
      screens: {
        shop: [
          { id: 'title', type: 'heading', text: 'Shop' },
          { id: 'item', type: 'text', text: 'Blue Notebook · $12.00' },
          { id: 'add', type: 'button', text: 'Add to cart' },
          { id: 'cartcount', type: 'button', text: 'Cart (0)' },
        ],
        cart: [
          { id: 'carttitle', type: 'heading', text: 'Your cart' },
          { id: 'line', type: 'text', text: 'Blue Notebook × 1' },
          { id: 'total', type: 'text', text: 'Total: $12.00' },
          { id: 'checkout', type: 'button', text: 'Checkout' },
        ],
        done: [
          { id: 'confirmed', type: 'heading', text: 'Order confirmed' },
          { id: 'receipt', type: 'text', text: 'Order #1042 · a receipt was sent to qa@example.com' },
        ],
        inbox: [
          { id: 'inboxtitle', type: 'heading', text: 'Inbox' },
          { id: 'mail', type: 'button', text: 'Order received · Order #1042 · just now' },
          { id: 'oldmail', type: 'text', text: 'Welcome to the shop · 2 days ago' },
        ],
        email: [
          { id: 'subject', type: 'heading', text: 'Order received' },
          { id: 'from', type: 'text', text: 'From: shop@demo.example.com' },
          { id: 'to', type: 'text', text: 'To: qa@example.com' },
          { id: 'order', type: 'text', text: 'Order #1042' },
          { id: 'mailbody', type: 'text', text: 'Thanks! Blue Notebook × 1 · $12.00 is on its way.' },
        ],
      },
    },
    tests: [
      {
        name: 'checkout sends an order received email',
        line: 3,
        steps: [
          { line: 4, kind: 'goto', value: '/shop', log: "page.goto('/shop')", set: { screen: 'shop' } },
          { line: 5, kind: 'click', target: 'add', log: "getByRole('button', { name: 'Add to cart' }).click()", set: { text: { cartcount: 'Cart (1)' } } },
          { line: 6, kind: 'click', target: 'cartcount', log: "getByTestId('cart-count').click()", set: { screen: 'cart' } },
          { line: 7, kind: 'click', target: 'checkout', log: "getByRole('button', { name: 'Checkout' }).click()", set: { screen: 'done' } },
          { line: 8, kind: 'expect', target: 'confirmed', log: "expect(heading 'Order confirmed').toBeVisible()" },
          { line: 11, kind: 'goto', value: 'http://localhost:8025', log: "page.goto('http://localhost:8025')", set: { screen: 'inbox' } },
          { line: 12, kind: 'click', target: 'mail', log: "getByRole('link', { name: /Order received/ }).click()", set: { screen: 'email' } },
          { line: 13, kind: 'expect', target: 'subject', log: "expect(heading 'Order received').toBeVisible()" },
          { line: 14, kind: 'expect', target: 'to', log: "expect(text 'To: qa@example.com').toBeVisible()" },
          { line: 15, kind: 'expect', target: 'order', log: "expect(text 'Order #1042').toBeVisible()" },
        ],
      },
    ],
  },
  {
    id: 'api-ui-order',
    title: 'API + UI - Order cancellation',
    summary:
      'Fast setup through the API, real behaviour through the UI: the test creates an order with POST, opens it in the browser and cancels it, then confirms the new status with a GET.',
    tags: ['Playwright', 'API testing', 'E2E', 'Test data'],
    file: 'order-cancel.spec.ts',
    baseUrl: 'https://demo.example.com',
    spec: apiUiSpec,
    highlights: [
      'Test data created through the API in milliseconds instead of clicking through the UI',
      'The UI is used only for the behaviour under test: cancelling an order',
      'The final GET checks the backend state, not just the on-screen message',
      'page and request share the same baseURL and config',
    ],
    app: {
      screens: {
        console: [
          { id: 'reqh', type: 'heading', text: 'Request' },
          { id: 'reqline', type: 'text', text: 'No request sent' },
          { id: 'reqbody', type: 'code' },
          { id: 'resh', type: 'heading', text: 'Response' },
          { id: 'status', type: 'text', text: '—' },
          { id: 'resbody', type: 'code' },
        ],
        order: [
          { id: 'otitle', type: 'heading', text: 'Order #ord_1042' },
          { id: 'oline', type: 'text', text: 'Blue Notebook × 2' },
          { id: 'ostatus', type: 'text', text: 'Status: placed' },
          { id: 'cancel', type: 'button', text: 'Cancel order' },
        ],
      },
    },
    tests: [
      {
        name: 'order created via API can be cancelled in the UI',
        line: 3,
        steps: [
          {
            line: 4,
            kind: 'request',
            method: 'POST',
            value: '/api/orders',
            log: "request.post('/api/orders')",
            set: {
              screen: 'console',
              text: {
                reqline: 'POST /api/orders',
                reqbody: JSON.stringify({ item: 'Blue Notebook', quantity: 2 }, null, 2),
                status: '201 Created',
                resbody: orderJson('placed'),
              },
            },
          },
          { line: 7, kind: 'expect', target: 'status', log: 'expect(res.status()).toBe(201)' },
          { line: 10, kind: 'goto', value: '/orders/ord_1042', log: "page.goto('/orders/ord_1042')", set: { screen: 'order' } },
          { line: 11, kind: 'expect', target: 'oline', log: "expect(text 'Blue Notebook × 2').toBeVisible()" },
          { line: 12, kind: 'click', target: 'cancel', log: "getByRole('button', { name: 'Cancel order' }).click()", set: { text: { ostatus: 'Order cancelled' } } },
          { line: 13, kind: 'expect', target: 'ostatus', log: "expect(status).toHaveText('Order cancelled')" },
          {
            line: 15,
            kind: 'request',
            method: 'GET',
            value: '/api/orders/ord_1042',
            log: "request.get('/api/orders/ord_1042')",
            set: {
              screen: 'console',
              text: { reqline: 'GET /api/orders/ord_1042', reqbody: '', status: '200 OK', resbody: orderJson('cancelled') },
            },
          },
          { line: 16, kind: 'expect', target: 'resbody', log: "expect(body.status).toBe('cancelled')" },
        ],
      },
    ],
  },
];
