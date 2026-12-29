import { createServerFn } from "@tanstack/react-start";

export const ensureInitialUser = createServerFn({ method: "POST" }).handler(async () => {
  const password = process.env["INITIAL_USER_PASSWORD"];
  if (!password) throw new Error("A senha inicial não está configurada.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const email = "eduardo@plantoes.local";
  const { data } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 100 });
  const existing = data.users.find((user) => user.email === email);
  if (!existing) {
    const { error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
  }
  return { ok: true };
});

// Initial passwords come only from server secrets, never from source: this repository is public.
async function ensureUser(email: string, secretName: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error: listError } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 100,
  });
  if (listError) throw new Error(listError.message);
  if (data.users.some((user) => user.email === email)) return { ok: true };
  const password = process.env[secretName];
  if (!password) throw new Error("A senha inicial não está configurada.");
  const { error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw new Error(error.message);
  return { ok: true };
}

export const ensureAtilioUser = createServerFn({ method: "POST" }).handler(() =>
  ensureUser("atilio@plantoes.local", "INITIAL_ATILIO_PASSWORD"),
);

export const ensureBernardoUser = createServerFn({ method: "POST" }).handler(() =>
  ensureUser("bernardo@plantoes.local", "INITIAL_BERNARDO_PASSWORD"),
);
