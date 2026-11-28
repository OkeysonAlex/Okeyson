"use server";

import { redirect } from "next/navigation";
import { authenticate, getSession, sessionFor } from "@/server/auth";
import { loginSchema } from "@/server/validation";

export type LoginState = { message?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { message: "Enter your email and password" };

  const admin = await authenticate(parsed.data.email, parsed.data.password);
  if (!admin) return { message: "Email or password is incorrect" };

  const session = await getSession();
  Object.assign(session, await sessionFor(admin.id));
  await session.save();
  redirect("/admin");
}

export async function logout(): Promise<void> {
  const session = await getSession();
  session.destroy();
  redirect("/admin/login");
}
