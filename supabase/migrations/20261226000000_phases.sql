-- The app writes the part of the game as Opening, Middlegame or Endgame; the warehouse and every
-- stats_* function count opening, middlegame and endgame. So mistakes per part, the plan and the
-- forecast counted none. From here on the name is stored in small letters, whoever writes it.
create or replace function warehouse.small_phase() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  new.phase := lower(new.phase);
  return new;
end $$;
revoke all on function warehouse.small_phase() from public, anon, authenticated;

drop trigger if exists small_phase on warehouse.mistakes;
create trigger small_phase before insert or update of phase on warehouse.mistakes
  for each row execute function warehouse.small_phase();

-- What is there already, and the daily table that is built from it.
update warehouse.mistakes set phase = lower(phase) where phase <> lower(phase);
select analytics.refresh();
