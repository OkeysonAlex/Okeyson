import path from "node:path";
import { type Page, expect, test } from "@playwright/test";
import { E2E_ADMIN } from "../playwright.config";

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function login(page: Page, email = E2E_ADMIN.email, password = E2E_ADMIN.password) {
  await page.goto("/admin/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

function yearsAgo(n: number) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d.toISOString().slice(0, 10);
}

test("apply → approve → record payment and item", async ({ page }) => {
  const firstName = `Ada${unique()}`;

  // Applicant
  await page.goto("/apply");
  await page.locator('input[name="firstName"]').fill(firstName);
  await page.locator('input[name="lastName"]').fill("Obi");
  await page.locator('input[name="dateOfBirth"]').fill(yearsAgo(7));
  await page.locator('select[name="gender"]').selectOption("FEMALE");
  await page.locator('select[name="requestedClassId"]').selectOption({ label: "Primary 1" });
  await page.locator('input[name="contacts.0.name"]').fill("Ngozi Obi");
  await page.locator('input[name="contacts.0.relationship"]').fill("Mother");
  await page.locator('input[name="contacts.0.phone"]').fill("08012345678");
  await page.getByLabel("No known medical issues").check();
  await page.locator('input[name="birthCertificate"]').setInputFiles(path.join(__dirname, "fixtures", "birth-cert.pdf"));

  // Submitting without confirming keeps what was typed and shows the error
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Please confirm the information is correct")).toBeVisible();
  await expect(page.locator('input[name="firstName"]')).toHaveValue(firstName);

  await page.locator('input[name="confirm"]').check();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page).toHaveURL(/\/apply\/submitted/);
  await expect(page.getByTestId("reference")).toHaveText(/^APP-\d{4}-\d{4,}$/);

  // Admin reviews
  await login(page);
  await page.goto("/admin/applications?status=PENDING");
  await page.getByRole("row", { name: new RegExp(firstName) }).getByRole("link").click();

  const certLink = page.getByRole("link", { name: /View birth certificate/ });
  const certResponse = await page.request.get((await certLink.getAttribute("href"))!);
  expect(certResponse.status()).toBe(200);
  expect(certResponse.headers()["content-type"]).toBe("application/pdf");

  await page.getByRole("button", { name: "Approve and enrol" }).click();
  await expect(page).toHaveURL(/\/admin\/students\/.+/);
  await expect(page.getByTestId("admission-number")).toHaveText(/^STU-\d{4}-\d{4,}$/);
  await expect(page.getByTestId("fee-status")).toHaveText("Unpaid");

  // Payment of 200.00 against a 500.00 fee
  await page.locator('input[name="amount"]').first().fill("200");
  await page.locator('input[name="receiptNumber"]').first().fill("RCPT-1");
  await page.getByRole("button", { name: "Add payment" }).click();
  await expect(page.getByTestId("fee-status")).toHaveText("Part-paid");
  await expect(page.getByTestId("payment-row")).toHaveCount(1);

  // Item given
  await page.locator('select[name="itemTypeId"]').first().selectOption({ label: "Uniform" });
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page.getByTestId("item-row").filter({ hasText: "Uniform" })).toHaveCount(1);

  // Void the payment with a reason → back to unpaid, row kept
  await page.getByTestId("payment-row").getByRole("button", { name: "Void" }).click();
  await page.getByLabel("Reason for voiding").fill("Entered by mistake");
  await page.getByTestId("payment-row").getByRole("button", { name: "Void" }).click();
  await expect(page.getByTestId("fee-status")).toHaveText("Unpaid");
  await expect(page.getByText("Voided: Entered by mistake")).toBeVisible();
});

test("birth certificates are not served without a login", async ({ request }) => {
  const res = await request.get("/api/files/00000000-0000-0000-0000-000000000000.pdf");
  expect(res.status()).toBe(401);
});

test("a class added in settings appears on the application form", async ({ page }) => {
  const className = `E2E Class ${unique()}`;
  await login(page);
  await page.goto("/admin/settings");
  await page.getByPlaceholder("Class name, e.g. Primary 1").fill(className);
  await page.getByPlaceholder("Fee per term, e.g. 50,000").fill("15,000");
  await page.getByRole("button", { name: "Add class" }).click();
  await expect(page.getByText(className)).toBeVisible();

  await page.goto("/apply");
  await expect(page.locator('select[name="requestedClassId"] option', { hasText: className })).toHaveCount(1);
});

test("a deactivated admin is locked out on their next request", async ({ page, browser }) => {
  const email = `staff${unique()}@school.test`;
  await login(page);
  await page.goto("/admin/settings");
  await page.locator("#admin-name").fill("Temp Staff");
  await page.locator("#admin-email").fill(email);
  await page.locator("#admin-password").fill("temp-password-1");
  await page.getByRole("button", { name: "Add admin" }).click();
  await expect(page.getByText(email)).toBeVisible();

  const other = await browser.newContext();
  const staff = await other.newPage();
  await login(staff, email, "temp-password-1");

  await page.getByRole("listitem").filter({ hasText: email }).getByRole("button", { name: "Deactivate" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: email })).toContainText("(deactivated)");

  await staff.goto("/admin/students");
  await expect(staff).toHaveURL(/\/admin\/login/);
  await other.close();
});

test("a 6 MB birth certificate shows a field error and keeps what was typed", async ({ page }) => {
  await page.goto("/apply");
  await page.locator('input[name="firstName"]').fill("Big");
  await page.locator('input[name="confirm"]').check();
  const big = Buffer.alloc(6 * 1024 * 1024 + 1000);
  Buffer.from("%PDF-1.4\n").copy(big);
  await page.locator('input[name="birthCertificate"]').setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: big });
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("File must be 5 MB or smaller")).toBeVisible();
  await expect(page.locator('input[name="firstName"]')).toHaveValue("Big");
});
