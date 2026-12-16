-- Names for custom mountains on the owner's stats page (Dec 16, 2026). Resorts only record a custom mountain's id
-- (c:m… for ones made in the editor, c:<digits> for the older generated ones), so the "Mountains picked" chart showed
-- them all as one "Custom mountain" bar. This gives each id its name: the shared list's name when it's shared,
-- otherwise the name saved with the resort's map. Counts resorts with at least one lift (the 40 most-played), like by_mountain_built.
-- Owner only, read only. Run once in the Supabase SQL Editor.
create or replace function public.admin_mountain_names()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'phildbs@gmail.com' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'admin_mountain_names: not allowed' using errcode = '42501';
  end if;
  -- the 40 most-played by name (reading one save each: reading every save took 6 s), plus totals for the rest
  return jsonb_build_object(
    'total', (select count(*) from mountains where summary ->> 'mt' like 'c:%' and coalesce((summary ->> 'lifts')::int, 0) > 0),
    'kinds', (select count(distinct summary ->> 'mt') from mountains where summary ->> 'mt' like 'c:%' and coalesce((summary ->> 'lifts')::int, 0) > 0),
    'top', coalesce((select jsonb_agg(t order by t.n desc) from (
      select c.mt, c.n, s.id is not null as shared,
        coalesce(s.name, (select y.save -> 'map' ->> 'name' from mountains y where y.summary ->> 'mt' = c.mt and y.save -> 'map' ->> 'name' is not null limit 1)) as name
      from (select summary ->> 'mt' as mt, count(*) as n from mountains
            where summary ->> 'mt' like 'c:%' and coalesce((summary ->> 'lifts')::int, 0) > 0 group by 1 order by 2 desc limit 40) c
      left join shared_mountains s on s.id = c.mt) t), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_mountain_names() from public, anon;
grant execute on function public.admin_mountain_names() to authenticated;
