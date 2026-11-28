import bcrypt from "bcryptjs";
import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { notFoundAs, ServiceError, uniqueOr } from "./errors";

export type SessionData = { adminId?: string; v?: number };
export type CurrentAdmin = { id: string; name: string; email: string };

export const SESSION_COOKIE = "so_session";

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 10);
}

export function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash);
}

export async function authenticate(email: string, password: string): Promise<{ id: string; name: string } | null> {
  const admin = await prisma.admin.findUnique({ where: { email: email.trim().toLowerCase() } });
  const ok = await verifyPassword(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !ok || !admin.active) return null;
  return { id: admin.id, name: admin.name };
}

export function loadActiveAdmin(id: string): Promise<CurrentAdmin | null> {
  return prisma.admin.findFirst({ where: { id, active: true }, select: { id: true, name: true, email: true } });
}

/** What gets stored in the session cookie at login. */
export async function sessionFor(adminId: string): Promise<SessionData> {
  const a = await prisma.admin.findUniqueOrThrow({ where: { id: adminId }, select: { sessionVersion: true } });
  return { adminId, v: a.sessionVersion };
}

/** The admin for a session, or null if they're inactive or their password was reset since login. */
export async function loadSessionAdmin(data: SessionData): Promise<CurrentAdmin | null> {
  if (!data.adminId) return null;
  return prisma.admin.findFirst({
    where: { id: data.adminId, active: true, sessionVersion: data.v ?? 0 },
    select: { id: true, name: true, email: true },
  });
}

function sessionOptions(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters");
  return {
    password,
    cookieName: SESSION_COOKIE,
    ttl: 8 * 60 * 60,
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
  };
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions());
}

/** The logged-in, still-active admin, or null. Checked against the database on every call. */
export async function currentAdmin(): Promise<CurrentAdmin | null> {
  return loadSessionAdmin(await getSession());
}

/** Use in every admin page and action. Redirects to the login page when not allowed. */
export async function requireAdmin(): Promise<CurrentAdmin> {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export function listAdmins() {
  return prisma.admin.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, active: true, createdAt: true },
  });
}

export async function createAdmin(input: { name: string; email: string; password: string }) {
  const passwordHash = await hashPassword(input.password);
  return uniqueOr("An admin with that email already exists", () =>
    prisma.admin.create({
      data: { name: input.name, email: input.email.trim().toLowerCase(), passwordHash },
      select: { id: true, name: true, email: true },
    }),
  );
}

export async function setAdminActive(id: string, active: boolean, actingAdminId: string): Promise<void> {
  if (!active && id === actingAdminId) throw new ServiceError("You can't deactivate yourself");
  await notFoundAs("Admin not found", () => prisma.admin.update({ where: { id }, data: { active } }));
}

export async function resetAdminPassword(id: string, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  await notFoundAs("Admin not found", () =>
    prisma.admin.update({ where: { id }, data: { passwordHash, sessionVersion: { increment: 1 } } }),
  );
}
