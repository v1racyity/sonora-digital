-- SONORA DIGITAL 0.5 — security hardening
drop policy if exists "Artists and admins update lyrics" on public.artist_lyrics;
create policy "Artists and admins update lyrics"
on public.artist_lyrics for update to authenticated
using (
  user_id = auth.uid()
  or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
)
with check (
  (
    user_id = auth.uid()
    and exists (
      select 1 from public.release_submissions r
      where r.id = release_id and r.user_id = auth.uid()
    )
  )
  or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

revoke all on function public.sonora_refresh_achievements(uuid)
from public, anon, authenticated;
