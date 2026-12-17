import { withSupabase } from "npm:@supabase/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

const handler = withSupabase({ auth: "user" }, async (req, ctx) => {
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (ctx.jwtClaims?.app_metadata?.role !== "admin") return json({ error: "Доступ разрешён только администратору SonoraLab." }, 403);
  try {
    const body = await req.json();
    const applicationId = String(body.application_id ?? "").trim();
    const password = String(body.password ?? "");
    if (!applicationId) return json({ error: "Не указана заявка." }, 400);
    if (password.length < 8) return json({ error: "Пароль должен содержать не менее 8 символов." }, 400);

    const admin = ctx.supabaseAdmin;
    const { data: application, error: applicationError } = await admin.from("artist_applications")
      .select("id,artist_name,email,country,genre,music_links,about,status").eq("id", applicationId).maybeSingle();
    if (applicationError) return json({ error: applicationError.message }, 500);
    if (!application) return json({ error: "Заявка не найдена." }, 404);
    if (application.status !== "approved") return json({ error: "Сначала одобри заявку." }, 400);

    const email = String(application.email ?? "").trim().toLowerCase();
    if (!email) return json({ error: "В заявке не указан email." }, 400);

    const { data: existingProfile, error: lookupError } = await admin.from("artist_profiles")
      .select("user_id").eq("application_id", application.id).maybeSingle();
    if (lookupError) return json({ error: lookupError.message }, 500);

    let userId: string;
    const isExisting = Boolean(existingProfile?.user_id);
    if (isExisting) {
      userId = existingProfile!.user_id;
      const { error } = await admin.auth.admin.updateUserById(userId, { password, app_metadata: { role: "artist" } });
      if (error) return json({ error: "Не удалось обновить пароль: " + error.message }, 400);
    } else {
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { artist_name: application.artist_name, account_type: "sonora_artist" },
      });
      if (createError || !created.user) return json({ error: createError?.message ?? "Не удалось создать пользователя." }, 400);
      userId = created.user.id;

      const rollback = async () => {
        await admin.from("artist_profiles").delete().eq("user_id", userId);
        await admin.from("user_roles").delete().eq("user_id", userId);
        await admin.from("profiles").delete().eq("id", userId);
        await admin.auth.admin.deleteUser(userId);
      };

      const { error: artistError } = await admin.from("artist_profiles").insert({
        user_id: userId, application_id: application.id, artist_name: application.artist_name,
        country: application.country, genre: application.genre, music_links: application.music_links, about: application.about,
      });
      if (artistError) { await rollback(); return json({ error: "Не удалось создать профиль артиста: " + artistError.message }, 500); }

      const { error: roleError } = await admin.from("user_roles").insert({ user_id: userId, role: "artist" });
      if (roleError) { await rollback(); return json({ error: "Не удалось назначить роль артиста: " + roleError.message }, 500); }

      const { error: legacyError } = await admin.from("profiles").insert({ id: userId, artist_name: application.artist_name });
      if (legacyError) { await rollback(); return json({ error: "Не удалось создать базовый профиль: " + legacyError.message }, 500); }
    }

    return json({ success: true, email, artist_name: application.artist_name, user_id: userId, account_created: !isExisting, password_updated: isExisting, invitation_sent: false });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Внутренняя ошибка сервера." }, 500);
  }
});

Deno.serve((req: Request) => req.method === "OPTIONS" ? new Response("ok", { headers: corsHeaders }) : handler(req));
