-- Zusammen spielen: Teams, Mitspieler, Auftraege. Alles ist fluechtig und nach spaetestens 15 Minuten ohne Kontakt weg.
-- Wie bei den anderen Tabellen hat der Browser keinen Zugriff, nur /api/team ruft app_team auf.
create table public.team_rooms(
  code text primary key check(code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  lead uuid, auto boolean not null default false, plan jsonb, rev int not null default 0, seen_at timestamptz not null default now());
create table public.team_members(
  id uuid primary key, key text not null, room text references public.team_rooms(code) on delete set null,
  name text not null, map text not null, side int not null, open boolean not null default false,
  marks text[] not null default '{}', state jsonb not null default '{}', joined_at timestamptz not null default now(), seen_at timestamptz not null default now());
create index team_members_room on public.team_members(room);
create index team_members_near on public.team_members(map,side,seen_at) where open;
alter table public.team_rooms enable row level security;
alter table public.team_members enable row level security;
revoke all on public.team_rooms,public.team_members from public,anon,authenticated;
grant select,insert,update,delete on public.team_rooms,public.team_members to service_role;

create function public.app_team_code() returns text language sql volatile set search_path='' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',1+(get_byte(b,i)%32),1),'') from (select decode(replace(gen_random_uuid()::text,'-',''),'hex') b) x,generate_series(0,5) i $$;

-- p_op: sync, new, join (p_arg Code), with (p_arg Mitspieler in der Naehe), leave, lead (p_arg neuer Commander)
create function public.app_team(p_id uuid,p_key text,p_op text,p_arg text,p_name text,p_map text,p_side int,p_open boolean,p_marks text[],p_state jsonb,p_plan jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare me public.team_members; r public.team_rooms; o public.team_members; err text; c text;
begin
  insert into public.team_members as t(id,key,name,map,side,open,marks,state) values(p_id,p_key,p_name,p_map,p_side,p_open,p_marks,p_state)
    on conflict(id) do update set name=excluded.name,map=excluded.map,side=excluded.side,open=excluded.open,marks=excluded.marks,state=excluded.state,seen_at=now() where t.key=p_key
    returning * into me;
  if me.id is null then raise exception 'schluessel' using errcode='22023'; end if;
  if p_op<>'sync' or (p_open and me.room is null) then
    perform pg_advisory_xact_lock(724001);
    delete from public.team_members where seen_at<now()-interval '15 minutes';
    delete from public.team_rooms q where q.seen_at<now()-interval '15 minutes';
    if p_op='leave' then me.room:=null;
    elsif p_op='new' then c:=public.app_team_code(); insert into public.team_rooms(code,lead) values(c,p_id); me.room:=c;
    elsif p_op='join' then
      if not exists(select 1 from public.team_rooms where code=p_arg) then err:='kein_team';
      elsif (select count(*) from public.team_members where room=p_arg and id<>p_id)>=32 then err:='voll'; else me.room:=p_arg; end if;
    elsif p_op='lead' then update public.team_rooms set lead=p_arg::uuid,plan=null,rev=rev+1 where code=me.room and lead=p_id and exists(select 1 from public.team_members where id=p_arg::uuid and room=me.room);
    end if;
    -- Mitspieler im selben Gefecht: gleiche Karte und Seite, mindestens vier gleiche Spielernamen (als Pruefwerte)
    if p_op='with' or (p_op='sync' and p_open and me.room is null) then
      select t.* into o from public.team_members t left join public.team_rooms q on q.code=t.room
        where t.id<>p_id and t.open and t.map=p_map and t.side=p_side and t.seen_at>now()-interval '40 seconds' and(p_op<>'with' or t.id=p_arg::uuid)
          and(t.room is null or q.auto or p_op='with') and (select count(*) from unnest(t.marks) x where x=any(p_marks))>=4
          and(t.room is null or(select count(*) from public.team_members n where n.room=t.room)<32)
        order by t.room is null,t.joined_at limit 1;
      if o.id is not null then
        if o.room is null then c:=public.app_team_code(); insert into public.team_rooms(code,lead,auto) values(c,o.id,true); update public.team_members set room=c,joined_at=now() where id=o.id; o.room:=c; end if;
        me.room:=o.room;
      elsif p_op='with' then err:='weg'; end if;
    end if;
    update public.team_members set room=me.room,joined_at=case when room is distinct from me.room then now() else joined_at end where id=p_id;
  end if;
  if me.room is not null then
    update public.team_rooms q set seen_at=now(),
      lead=case when exists(select 1 from public.team_members t where t.id=q.lead and t.room=q.code and t.seen_at>now()-interval '30 seconds') then q.lead
        else(select t.id from public.team_members t where t.room=q.code and t.seen_at>now()-interval '30 seconds' order by t.joined_at,t.id limit 1) end
      where q.code=me.room returning * into r;
    if p_plan is not null and r.lead=p_id then update public.team_rooms set plan=p_plan,rev=rev+1 where code=me.room returning * into r; end if;
  end if;
  return jsonb_build_object('now',(extract(epoch from clock_timestamp())*1000)::bigint,'err',err,
    'room',case when r.code is null then null else jsonb_build_object('code',r.code,'lead',r.lead,'auto',r.auto,'plan',r.plan,'rev',r.rev) end,
    'members',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'map',t.map,'side',t.side,'state',t.state,'age',round(extract(epoch from now()-t.seen_at))) order by t.joined_at,t.id)
      from public.team_members t where t.room=r.code and t.seen_at>now()-interval '90 seconds'),'[]'),
    'near',case when not p_open then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'plane',t.state->>'u')) from(select * from public.team_members t
      where t.id<>p_id and t.open and t.map=p_map and t.side=p_side and t.seen_at>now()-interval '40 seconds' and t.room is distinct from r.code
        and(select count(*) from unnest(t.marks) x where x=any(p_marks))>=4 limit 12)t),'[]') end);
end $$;

create or replace function public.app_cleanup() returns void language plpgsql set search_path='' as $$
begin
  insert into public.usage_days(day,event,visitors,n) select day,event,count(*),sum(n) from public.usage_raw where day<current_date group by day,event
    on conflict(day,event) do update set visitors=excluded.visitors,n=excluded.n;
  delete from public.usage_raw where day<current_date-7;
  delete from public.team_members where seen_at<now()-interval '15 minutes';
  delete from public.team_rooms where seen_at<now()-interval '15 minutes';
end $$;

revoke execute on function public.app_team_code(),public.app_team(uuid,text,text,text,text,text,int,boolean,text[],jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.app_team_code(),public.app_team(uuid,text,text,text,text,text,int,boolean,text[],jsonb,jsonb) to service_role;
