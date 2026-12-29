-- Gemeinsame Zaehlung aller Fluege: je Karte, Startseite und Rasterfeld nur Summen. Keine Namen, keine einzelnen Wege, keine Uhrzeiten.
-- v: 1 tief, 2 hoeher, 3 Verlust tief, 4 Verlust hoeher, 5 Mitspieler, 6 Verlust Mitspieler, 7 Gegner, 8/9 Richtung Gegner, 10/11 Richtung Mitspieler
create table public.flight_cells(map text not null,side smallint not null check(side in(0,1)),cell smallint not null check(cell between 0 and 2303),v real[] not null check(array_length(v,1)=11),primary key(map,side,cell));
create table public.flight_maps(map text not null,side smallint not null,matches real not null default 0,faded date not null default current_date,primary key(map,side));
-- Obergrenze je Besucher und Tag, damit niemand allein die Zaehlung verbiegt. Die Kennung gilt nur einen Tag
create table public.flight_quota(day date not null,visitor text not null check(length(visitor)=32),passes real not null default 0,losses real not null default 0,matches int not null default 0,primary key(day,visitor));
alter table public.flight_cells enable row level security;
alter table public.flight_maps enable row level security;
alter table public.flight_quota enable row level security;
revoke all on public.flight_cells,public.flight_maps,public.flight_quota from anon,authenticated;
grant select,insert,update,delete on public.flight_cells,public.flight_maps,public.flight_quota to service_role;

-- p_cells: [[Feld, 11 Werte], ...], schon in der Funktion auf dem Server geprueft
create function public.app_flights_add(p_visitor text,p_map text,p_side int,p_matches int,p_cells jsonb) returns boolean language plpgsql set search_path='' as $$
declare pa real; lo real; ok boolean;
begin
  select coalesce(sum((c->>1)::real+(c->>2)::real+(c->>5)::real+(c->>7)::real),0),coalesce(sum((c->>3)::real+(c->>4)::real+(c->>6)::real),0) into pa,lo from jsonb_array_elements(p_cells) c;
  insert into public.flight_quota as q(day,visitor,passes,losses,matches) values(current_date,p_visitor,pa,lo,p_matches)
    on conflict(day,visitor) do update set passes=q.passes+excluded.passes,losses=q.losses+excluded.losses,matches=q.matches+excluded.matches returning passes<=60000 and losses<=400 and matches<=60 into ok;
  if not ok then return false; end if;
  insert into public.flight_maps as m(map,side,matches) values(p_map,p_side,p_matches) on conflict(map,side) do update set matches=m.matches+excluded.matches;
  insert into public.flight_cells as f(map,side,cell,v)
    select p_map,p_side,(c->>0)::smallint,array(select x::real from jsonb_array_elements_text(c) with ordinality t(x,i) where i>1 order by i) from jsonb_array_elements(p_cells) c order by 3
    on conflict(map,side,cell) do update set v=array(select a+b from unnest(f.v,excluded.v) with ordinality t(a,b,i) order by i);
  return true;
end $$;
create function public.app_flights(p_map text) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('sides',coalesce((select jsonb_agg(jsonb_build_object('side',m.side,'m',round(m.matches::numeric,1),
    'c',(select coalesce(jsonb_agg(to_jsonb(array[f.cell::numeric]||array(select round(x::numeric,1) from unnest(f.v) with ordinality t(x,i) order by i))),'[]') from public.flight_cells f where f.map=m.map and f.side=m.side)) order by m.side)
    from public.flight_maps m where m.map=p_map),'[]')) $$;
-- Taeglich 1 % weniger: Altes verliert nach gut zwei Monaten die Haelfte, weil Updates das Spiel aendern
create function public.app_flights_fade() returns void language plpgsql set search_path='' as $$
declare r record; k real;
begin
  delete from public.flight_quota where day<current_date-1;
  for r in select * from public.flight_maps where faded<current_date for update loop
    k:=power(0.99,current_date-r.faded);
    update public.flight_cells set v=array(select x*k from unnest(v) with ordinality t(x,i) order by i) where map=r.map and side=r.side;
    delete from public.flight_cells where map=r.map and side=r.side and v[1]+v[2]+v[3]+v[4]+v[5]+v[6]+v[7]<0.2;
    update public.flight_maps set matches=matches*k,faded=current_date where map=r.map and side=r.side;
  end loop;
end $$;
revoke execute on function public.app_flights_add(text,text,int,int,jsonb),public.app_flights(text),public.app_flights_fade() from public,anon,authenticated;
grant execute on function public.app_flights_add(text,text,int,int,jsonb),public.app_flights(text),public.app_flights_fade() to service_role;
