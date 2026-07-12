"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { addDaysStr, todayInTz } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

async function ownedClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return { supabase, userId: user.id };
}

const txnSchema = z.object({
  amount: z.coerce.number().positive("Amount must be positive"),
  direction: z.enum(["in", "out"]).default("out"),
  category: z.string().min(1).max(60),
  bucket: z
    .enum(["needs", "wants", "savings", "business", "personal", "investment"])
    .default("needs"),
  note: z.string().max(500).optional(),
  account_id: z.string().uuid().optional().or(z.literal("")),
  occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

/** The 10-second quick add. Amounts are rupees (stored as numeric). */
export async function addTransaction(formData: FormData) {
  const parsed = txnSchema.safeParse(
    Object.fromEntries([...formData.entries()].filter(([, v]) => v !== ""))
  );
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { supabase, userId } = await ownedClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .single();

  const { error } = await supabase.from("transactions").insert({
    user_id: userId,
    amount: v.amount,
    direction: v.direction,
    category: v.category.toLowerCase(),
    bucket: v.bucket,
    note: v.note ?? null,
    account_id: v.account_id || null,
    occurred_on: v.occurred_on || todayInTz(profile?.timezone ?? undefined),
  });
  if (error) return { error: error.message };

  // keep the account balance in sync when the txn is tied to an account
  if (v.account_id) {
    const { data: account } = await supabase
      .from("accounts")
      .select("balance")
      .eq("id", v.account_id)
      .single();
    if (account) {
      await supabase
        .from("accounts")
        .update({
          balance:
            Number(account.balance) + (v.direction === "in" ? v.amount : -v.amount),
        })
        .eq("id", v.account_id);
    }
  }

  revalidatePath("/money");
  return { ok: true };
}

export async function deleteTransaction(id: string) {
  const { supabase } = await ownedClient();
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/money");
  return { ok: true };
}

const accountSchema = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(["bank", "cash", "credit", "wallet", "investment"]).default("bank"),
  balance: z.coerce.number().default(0),
});

export async function createAccount(formData: FormData) {
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { supabase, userId } = await ownedClient();
  const { error } = await supabase
    .from("accounts")
    .insert({ user_id: userId, ...parsed.data });
  if (error) return { error: error.message };
  revalidatePath("/money");
  return { ok: true };
}

const subSchema = z.object({
  name: z.string().min(1).max(100),
  amount: z.coerce.number().positive(),
  cadence: z.enum(["weekly", "monthly", "quarterly", "yearly"]).default("monthly"),
  next_due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().max(60).optional(),
});

export async function createSubscription(formData: FormData) {
  const parsed = subSchema.safeParse(
    Object.fromEntries([...formData.entries()].filter(([, v]) => v !== ""))
  );
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { supabase, userId } = await ownedClient();
  const { error } = await supabase.from("subscriptions").insert({
    user_id: userId,
    ...parsed.data,
    category: parsed.data.category ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath("/money");
  return { ok: true };
}

/** Advance a due date one cadence period (month lengths handled properly). */
function advance(date: string, cadence: string): string {
  if (cadence === "weekly") return addDaysStr(date, 7);
  const [y, m, d] = date.split("-").map(Number);
  const months = cadence === "monthly" ? 1 : cadence === "quarterly" ? 3 : 12;
  const target = new Date(Date.UTC(y, m - 1 + months, 1, 12));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0, 12)
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

/** "Paid" — log the expense and roll next_due forward one period. */
export async function markSubscriptionPaid(id: string) {
  const { supabase, userId } = await ownedClient();
  const { data: sub, error: fetchError } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("id", id)
    .single();
  if (fetchError || !sub) return { error: "Subscription not found" };

  const due = sub.next_due ?? todayInTz();
  const { error } = await supabase
    .from("subscriptions")
    .update({ next_due: advance(due, sub.cadence) })
    .eq("id", id);
  if (error) return { error: error.message };

  await supabase.from("transactions").insert({
    user_id: userId,
    amount: sub.amount,
    direction: "out",
    category: sub.category ?? "subscriptions",
    bucket: "needs",
    note: `${sub.name} (${sub.cadence})`,
    occurred_on: due,
  });

  revalidatePath("/money");
  return { ok: true };
}

export async function deleteSubscription(id: string) {
  const { supabase } = await ownedClient();
  const { error } = await supabase.from("subscriptions").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/money");
  return { ok: true };
}
