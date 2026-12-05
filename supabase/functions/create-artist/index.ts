import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const respond = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return respond({ error: "Требуется вход администратора." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!serviceRoleKey) return respond({ error: "На сервере не настроен service role key." }, 500);

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user || authData.user.app_metadata?.role !== "admin") {
    return respond({ error: "Доступ разрешён только администратору SONORA DIGITAL." }, 403);
  }

  let body: { application_id?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return respond({ error: "Некорректный запрос." }, 400);
  }

  const applicationId = body.application_id?.trim();
  const password = body.password ?? "";
  if (!applicationId || password.length < 8) {
    return respond({ error: "Укажи заявку и пароль длиной не менее 8 символов." }, 400);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: application, error: applicationError } = await adminClient
    .from("artist_applications")
    .select("id, artist_name, email, country, genre, music_links, about, status")
    .eq("id", applicationId)
    .maybeSingle();

  if (applicationError || !application) return respond({ error: "Заявка не найдена." }, 404);
  if (application.status !== "approved") {
    return respond({ error: "Сначала одобри эту заявку." }, 400);
  }

  const email = application.email.trim().toLowerCase();
  const { data: existingProfile } = await adminClient
    .from("artist_profiles")
    .select("user_id")
    .eq("application_id", application.id)
    .maybeSingle();
  if (existingProfile) return respond({ error: "Для этой заявки кабинет уже создан." }, 409);

  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { artist_name: application.artist_name, account_type: "sonora_artist" },
  });

  if (createError || !created.user) {
    return respond({ error: createError?.message ?? "Не удалось создать аккаунт." }, 400);
  }

  return respond({
    success: true,
    email,
    artist_name: application.artist_name,
    user_id: created.user.id,
  });
});
