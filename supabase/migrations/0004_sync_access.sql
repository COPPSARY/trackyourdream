-- This project doesn't grant new tables to signed-in users by default. Row security still limits them to their own rows.
-- No delete: removed things are kept as empty rows so other devices hear about it.
grant select, insert, update on public.items to authenticated;
