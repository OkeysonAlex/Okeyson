import { beforeEach, expect, test } from "vitest";
import { ServiceError } from "@/server/errors";
import {
  createClass,
  createItemType,
  getSettings,
  listClasses,
  listItemTypes,
  updateClass,
  updateItemType,
  updateSettings,
} from "@/server/settings";
import { resetDb } from "../setup/db";

beforeEach(resetDb);

test("returns defaults on an empty database", async () => {
  expect(await getSettings()).toEqual({ currentTerm: "2026/2027 First Term", currency: "₦" });
});

test("settings round-trip", async () => {
  await updateSettings({ currentTerm: "2026/2027 Second Term", currency: "$" });
  expect(await getSettings()).toEqual({ currentTerm: "2026/2027 Second Term", currency: "$" });
});

test("duplicate class names are refused", async () => {
  await createClass({ name: "JSS1", feePerTerm: 100 });
  await expect(createClass({ name: "JSS1", feePerTerm: 200 })).rejects.toThrow(
    new ServiceError("A class with that name already exists"),
  );
});

test("inactive classes are hidden unless asked for", async () => {
  const c = await createClass({ name: "JSS1", feePerTerm: 100 });
  await createClass({ name: "JSS2", feePerTerm: 100 });
  await updateClass(c.id, { name: "JSS1", feePerTerm: 100, active: false });
  expect((await listClasses()).map((x) => x.name)).toEqual(["JSS2"]);
  expect((await listClasses({ includeInactive: true })).map((x) => x.name)).toEqual(["JSS1", "JSS2"]);
});

test("item types: duplicates refused, inactive hidden", async () => {
  const t = await createItemType({ name: "Uniform" });
  await expect(createItemType({ name: "Uniform" })).rejects.toBeInstanceOf(ServiceError);
  await updateItemType(t.id, { name: "Uniform", active: false });
  expect(await listItemTypes()).toEqual([]);
  expect(await listItemTypes({ includeInactive: true })).toHaveLength(1);
});

test("editing a class or item type that no longer exists gives a clear error", async () => {
  await expect(updateClass("missing", { name: "X", feePerTerm: 1, active: true })).rejects.toThrow(new ServiceError("Class not found"));
  await expect(updateItemType("missing", { name: "X", active: true })).rejects.toThrow(new ServiceError("Item not found"));
});
