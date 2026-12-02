import { NextResponse } from "next/server";
import { createServiceRoleClient, getAuthenticatedSession } from "@/lib/supabase/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { UserProfile } from "@/types";

export type AdminAuthResult =
  | {
      authorized: true;
      user: User;
      profile: UserProfile;
      db: SupabaseClient;
    }
  | {
      authorized: false;
      response: NextResponse;
    };

/**
 * Strictly authorizes admin API calls using verified Supabase session + DB role lookup.
 * Uses service role client for cross-user admin operations only AFTER verifying admin role.
 */
export async function requireAdmin(): Promise<AdminAuthResult> {
  const { user, profile, supabase } = await getAuthenticatedSession();

  if (!supabase) {
    return {
      authorized: false,
      response: NextResponse.json({ error: "Supabase is not configured." }, { status: 503 }),
    };
  }

  if (!user) {
    return {
      authorized: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  if (!profile || profile.role !== "admin" || !profile.is_active) {
    return {
      authorized: false,
      response: NextResponse.json(
        { error: "Forbidden: Administrator privileges required." },
        { status: 403 }
      ),
    };
  }

  const serviceClient = createServiceRoleClient();
  return {
    authorized: true,
    user,
    profile,
    db: serviceClient ?? supabase,
  };
}
