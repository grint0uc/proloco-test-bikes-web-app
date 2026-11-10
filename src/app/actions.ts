"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { currentUser, endSession, requireUser, startSession } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { isDay } from "@/lib/dates";
import { notifyGroup } from "@/lib/email";
import { BookingError, cancelLoan, reserve } from "@/server/booking";
import type { ActionState } from "@/components/action-form";

const str = (data: FormData, key: string) => String(data.get(key) ?? "").trim();

export async function login(_: ActionState, data: FormData): Promise<ActionState> {
  const email = str(data, "email").toLowerCase();
  const password = String(data.get("password") ?? "");
  const [user] = await db.select().from(users).where(sql`lower(${users.email}) = ${email}`).limit(1);
  // Same message for unknown e-mail and wrong password.
  if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) return { error: "E-naslov ali geslo ni pravilno." };
  await startSession(user);
  redirect(user.role === "admin" ? "/admin" : "/");
}

export async function logout() {
  await endSession();
  redirect("/prijava");
}

export async function changePassword(_: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  const current = String(data.get("current") ?? ""), next = String(data.get("next") ?? "");
  if (!(await verifyPassword(current, user.passwordHash))) return { error: "Trenutno geslo ni pravilno." };
  if (next.length < 10) return { error: "Novo geslo naj ima vsaj 10 znakov." };
  const [updated] = await db.update(users).set({ passwordHash: await hashPassword(next), sessionVersion: user.sessionVersion + 1 }).where(eq(users.id, user.id)).returning();
  await startSession(updated);
  return { ok: "Geslo je spremenjeno. Druge naprave so odjavljene." };
}

const reserveSchema = z.object({
  startDay: z.string().refine(isDay, "Izberite veljaven datum prevzema."),
  endDay: z.string().refine(isDay, "Izberite veljaven zadnji dan."),
  lines: z.array(z.object({ itemId: z.string().uuid(), quantity: z.number().int().min(1).max(500) })).min(1, "Izberite vsaj en artikel.").max(40),
  company: z.string().min(1, "Vpišite naziv trgovine.").max(200),
  contact: z.string().min(1, "Vpišite kontaktno osebo.").max(200),
  phone: z.string().min(6, "Vpišite telefon.").max(60),
  email: z.string().email("Vpišite veljaven e-naslov.").max(200),
  notes: z.string().max(2000),
  deliveryMode: z.enum(["pickup", "post", "self"]),
  deliveryAddress: z.string().max(500),
  expectedPenaltyRateCents: z.number().int().min(0),
  accepted: z.literal(true, { message: "Za rezervacijo potrdite pogoje izposoje." }),
});

export async function reserveAction(_: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  const lines = String(data.get("lines") ?? "").split(",").filter(Boolean).map((part) => {
    const [itemId, q] = part.split(":");
    return { itemId, quantity: Number(q || 1) };
  });
  const parsed = reserveSchema.safeParse({
    startDay: str(data, "startDay"), endDay: str(data, "endDay"), lines,
    company: str(data, "company"), contact: str(data, "contact"), phone: str(data, "phone"), email: str(data, "email"),
    notes: str(data, "notes"), deliveryMode: str(data, "deliveryMode") || "pickup", deliveryAddress: str(data, "deliveryAddress"),
    expectedPenaltyRateCents: Number(data.get("expectedPenaltyRateCents")), accepted: data.get("accepted") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  let groupId: string;
  try {
    groupId = await reserve({ ...parsed.data, dealerId: user.id });
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    throw e;
  }
  // Keep the dealer's details for the next booking.
  if (user.role === "dealer") await db.update(users).set({ company: parsed.data.company, contact: parsed.data.contact, phone: parsed.data.phone }).where(eq(users.id, user.id));
  await notifyGroup(groupId, "confirmed");
  revalidatePath("/", "layout");
  redirect(`/rezervacije?potrjeno=${groupId}`);
}

export async function cancelOwnLoan(_: ActionState, data: FormData): Promise<ActionState> {
  const user = await currentUser();
  if (!user) return { error: "Prijava je potekla. Prijavite se znova." };
  try {
    const groupId = await cancelLoan(str(data, "loanId"), user.id);
    await notifyGroup(groupId, "cancelled");
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Rezervacija je preklicana." };
}
