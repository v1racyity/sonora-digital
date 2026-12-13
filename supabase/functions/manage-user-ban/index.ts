import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") || "";
  const callerClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
  if (authError || !caller || caller.app_metadata?.role !== "admin") {
    return json({ error: "Доступ только для администрации SONORA DIGITAL." }, 403);
  }

  const admin = createClient(url, serviceKey);
  const { action, user_id, artist_name, reason, duration } = await req.json();

  if (action === "list") {
    const [{ data: profiles, error: profileError }, { data: bans, error: banError }] = await Promise.all([
      admin.from("artist_profiles").select("user_id,artist_name,country,genre").order("artist_name"),
      admin.from("user_bans").select("*").order("banned_at", { ascending: false }).limit(200),
    ]);
    if (profileError || banError) return json({ error: "Не удалось загрузить список пользователей." }, 500);
    return json({ profiles, bans });
  }

  if (!user_id) return json({ error: "Не указан пользователь." }, 400);

  if (action === "ban") {
    if (!reason?.trim() || !["1d", "7d", "30d", "permanent"].includes(duration)) {
      return json({ error: "Укажите причину и корректный срок блокировки." }, 400);
    }
    const banDuration = duration === "permanent" ? "876000h" : duration === "1d" ? "24h" : duration === "7d" ? "168h" : "720h";
    const { error: updateError } = await admin.auth.admin.updateUserById(user_id, { ban_duration: banDuration });
    if (updateError) return json({ error: updateError.message }, 400);
    const expiresAt = duration === "permanent" ? null : new Date(Date.now() + (duration === "1d" ? 86400000 : duration === "7d" ? 604800000 : 2592000000)).toISOString();
    const { error: insertError } = await admin.from("user_bans").insert({
      user_id, artist_name: artist_name || null, reason: reason.trim(), duration,
      banned_by: caller.id, expires_at: expiresAt,
    });
    if (insertError) return json({ error: "Пользователь заблокирован, но запись в журнал не сохранена: " + insertError.message }, 500);
    return json({ success: true });
  }

  if (action === "unban") {
    const { error: updateError } = await admin.auth.admin.updateUserById(user_id, { ban_duration: "none" });
    if (updateError) return json({ error: updateError.message }, 400);
    const { error: logError } = await admin.from("user_bans").update({ lifted_at: new Date().toISOString(), lifted_by: caller.id })
      .eq("user_id", user_id).is("lifted_at", null);
    if (logError) return json({ error: logError.message }, 500);
    return json({ success: true });
  }

  return json({ error: "Неизвестное действие." }, 400);
});
