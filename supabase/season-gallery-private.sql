-- People's Choice photos of private resorts stay private (4.63.1, outside audit, Dec 15). The gallery list already left
-- private resorts out, but the photos table could be read by anyone. Now a photo is readable by its owner, or by anyone
-- while its resort is public; making a resort private hides its photo and note again, and the owner can still take it
-- out. On live Dec 15 with no gallery rows and no private entries, so nothing visible changed. seasons.sql matches.
-- Safe to run again.
begin;
drop policy if exists "read gallery" on public.season_gallery;
create policy "read gallery" on public.season_gallery for select using (
  auth.uid() = owner or exists (select 1 from public.mountains m where m.id = season_gallery.mountain_id and m.public));
commit;
