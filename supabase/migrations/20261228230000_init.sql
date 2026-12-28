-- Flugplaner: Profile, Garage, Gefechte, Nutzungszahlen.
-- Der Browser hat keinen Zugriff auf die Tabellen. Nur die Vercel-Funktionen rufen mit dem geheimen Schluessel die app_-Funktionen auf.

create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  name text check(name ~ '^[A-Za-z0-9ÄÖÜäöüß_. -]{3,24}$'),
  public boolean not null default false,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  check(not public or name is not null));
create unique index profiles_name on public.profiles(lower(name));

create table public.garage(
  user_id uuid not null references public.profiles(id) on delete cascade,
  plane text not null check(plane ~ '^[a-zA-Z0-9_.-]{2,80}$'),
  primary key(user_id,plane));

create table public.matches(
  id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  played_at timestamptz not null,
  map text not null check(map in('archipelago','city','kamchatka','islands')),
  plane text check(plane ~ '^[a-zA-Z0-9_.-]{2,80}$'),
  kills jsonb not null default '{}',
  deaths int not null default 0 check(deaths between 0 and 100),
  points int not null default 0,
  created_at timestamptz not null default now(),
  primary key(user_id,id));
create index matches_time on public.matches(user_id,played_at desc);
create index matches_played on public.matches(played_at);

-- Rohdaten der Besucherzaehlung: Kennung wechselt taeglich, keine IP. Nach 7 Tagen bleiben nur Tagessummen
create table public.usage_raw(day date not null,visitor text not null check(length(visitor)=32),event text not null,n int not null default 1,primary key(day,event,visitor));
create table public.usage_days(day date not null,event text not null,visitors int not null,n bigint not null,primary key(day,event));

alter table public.profiles enable row level security;
alter table public.garage enable row level security;
alter table public.matches enable row level security;
alter table public.usage_raw enable row level security;
alter table public.usage_days enable row level security;
revoke all on public.profiles,public.garage,public.matches,public.usage_raw,public.usage_days from anon,authenticated;
grant select,insert,update,delete on public.profiles,public.garage,public.matches,public.usage_raw,public.usage_days to service_role;

-- Punkte je Treffer. Muss zu CAT in js/garage.js passen
create function public.app_points(k jsonb) returns int language sql immutable set search_path='' as $$
  select coalesce(sum(least(200,greatest(0,(e.value)::int))*case e.key when 'radar' then 100 when 'launcher' then 30 when 'ewr' then 60 when 'ship' then 150 when 'depot' then 80 when 'aa' then 40 when 'arty' then 50 when 'tank' then 25 when 'veh' then 15 when 'air' then 100 else 0 end),0)::int
  from jsonb_each_text(k) e $$;

create function public.app_me(p_user uuid) returns jsonb language plpgsql set search_path='' as $$
begin
  insert into public.profiles(id) values(p_user) on conflict(id) do update set seen_at=now();
  return(select jsonb_build_object('name',p.name,'public',p.public,'since',p.created_at,
    'garage',coalesce((select jsonb_agg(g.plane order by g.plane) from public.garage g where g.user_id=p.id),'[]'),
    'points',coalesce((select sum(m.points) from public.matches m where m.user_id=p.id),0),
    'matches',coalesce((select jsonb_agg(to_jsonb(x)) from(select m.id,m.played_at,m.map,m.plane,m.kills,m.deaths,m.points from public.matches m where m.user_id=p.id order by m.played_at desc limit 200)x),'[]'))
    from public.profiles p where p.id=p_user);
end $$;

create function public.app_profile(p_user uuid,p_name text,p_public boolean) returns void language sql set search_path='' as $$
  insert into public.profiles(id,name,public) values(p_user,p_name,p_public) on conflict(id) do update set name=excluded.name,public=excluded.public $$;

create function public.app_garage(p_user uuid,p_planes text[]) returns void language plpgsql set search_path='' as $$
begin
  if coalesce(cardinality(p_planes),0)>600 then raise exception 'zu viele Flugzeuge'; end if;
  insert into public.profiles(id) values(p_user) on conflict do nothing;
  delete from public.garage where user_id=p_user and plane<>all(p_planes);
  insert into public.garage(user_id,plane) select p_user,x from unnest(p_planes) x on conflict do nothing;
end $$;

-- Gefechte eintragen. Punkte rechnet die Datenbank, nie der Browser. Hoechstens 60 neue Gefechte am Tag
create function public.app_matches(p_user uuid,p_list jsonb) returns int language plpgsql set search_path='' as $$
declare q jsonb; n int:=0; have int;
begin
  insert into public.profiles(id) values(p_user) on conflict do nothing;
  perform 1 from public.profiles where id=p_user for update;
  select count(*) into have from public.matches where user_id=p_user and created_at>now()-interval '1 day';
  for q in select value from jsonb_array_elements(p_list) limit 200 loop
    if not exists(select 1 from public.matches where user_id=p_user and id=(q->>'id')::uuid) then
      if have>=60 then continue; end if; have:=have+1;
    end if;
    insert into public.matches(id,user_id,played_at,map,plane,kills,deaths,points)
      values((q->>'id')::uuid,p_user,least(now(),(q->>'at')::timestamptz),q->>'map',q->>'plane',q->'kills',(q->>'deaths')::int,public.app_points(q->'kills'))
      on conflict(user_id,id) do update set played_at=excluded.played_at,plane=excluded.plane,kills=excluded.kills,deaths=excluded.deaths,points=excluded.points
      where public.matches.points<=excluded.points and public.matches.deaths<=excluded.deaths;
    n:=n+1;
  end loop;
  return n;
end $$;

create function public.app_reset(p_user uuid) returns void language sql set search_path='' as $$ delete from public.matches where user_id=p_user $$;

-- Rangliste: nur wer zugestimmt hat
create function public.app_board(p_days int) returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.points desc,x.name),'[]') from(
    select p.name,sum(m.points)::int points,count(*)::int matches
    from public.profiles p join public.matches m on m.user_id=p.id
    where p.public and(p_days is null or m.played_at>now()-make_interval(days=>p_days))
    group by p.id,p.name having sum(m.points)>0 order by sum(m.points) desc,p.name limit 100)x $$;

create function public.app_track(p_visitor text,p_event text) returns void language sql set search_path='' as $$
  insert into public.usage_raw(day,visitor,event) values(current_date,p_visitor,p_event)
  on conflict(day,event,visitor) do update set n=least(500,public.usage_raw.n+1) $$;

create function public.app_cleanup() returns void language plpgsql set search_path='' as $$
begin
  insert into public.usage_days(day,event,visitors,n) select day,event,count(*),sum(n) from public.usage_raw where day<current_date group by day,event
    on conflict(day,event) do update set visitors=excluded.visitors,n=excluded.n;
  delete from public.usage_raw where day<current_date-7;
end $$;

create function public.app_stats() returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('users',(select count(*) from public.profiles),'active7',(select count(*) from public.profiles where seen_at>now()-interval '7 days'),
    'new7',(select count(*) from public.profiles where created_at>now()-interval '7 days'),'matches',(select count(*) from public.matches),
    'days',coalesce((select jsonb_agg(to_jsonb(x) order by x.day desc,x.event) from(
      select day,event,count(*)::int visitors,sum(n)::int n from public.usage_raw group by day,event
      union all select d.day,d.event,d.visitors,d.n::int from public.usage_days d where d.day>current_date-60 and not exists(select 1 from public.usage_raw r where r.day=d.day and r.event=d.event))x),'[]'),
    'planes',coalesce((select jsonb_agg(to_jsonb(x)) from(select plane,count(*)::int n from public.matches where plane is not null group by plane order by 2 desc limit 10)x),'[]')) $$;

revoke execute on function public.app_points(jsonb),public.app_me(uuid),public.app_profile(uuid,text,boolean),public.app_garage(uuid,text[]),public.app_matches(uuid,jsonb),public.app_reset(uuid),public.app_board(int),public.app_track(text,text),public.app_cleanup(),public.app_stats() from public,anon,authenticated;
grant execute on function public.app_points(jsonb),public.app_me(uuid),public.app_profile(uuid,text,boolean),public.app_garage(uuid,text[]),public.app_matches(uuid,jsonb),public.app_reset(uuid),public.app_board(int),public.app_track(text,text),public.app_cleanup(),public.app_stats() to service_role;
