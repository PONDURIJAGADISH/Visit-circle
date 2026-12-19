-- Visit Circle: database setup for Supabase
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run again: it updates the functions and keeps your data.

create table if not exists vc_business (
  slug        text primary key,
  design      jsonb not null,
  staff_pin   text not null default '1234',
  owner_pin   text not null default '4321',
  created_at  timestamptz not null default now()
);

create table if not exists vc_cards (
  code        text primary key,
  slug        text not null references vc_business(slug) on delete cascade,
  name        text not null,
  phone       text not null,
  bday        int,
  stamps      int not null default 1,
  visits      int not null default 1,
  rewards     int not null default 0,
  ref         text,
  ref_paid    boolean not null default false,
  msg         text,
  msg_at      timestamptz,
  created_at  timestamptz not null default now(),
  last_visit  timestamptz not null default now(),
  last_stamp  timestamptz,
  sample      boolean not null default false,
  unique (slug, phone)
);

create table if not exists vc_events (
  id        bigserial primary key,
  slug      text not null references vc_business(slug) on delete cascade,
  code      text,
  name      text,
  kind      text not null,
  n         int,
  by_staff  text,
  bill      numeric,
  info      text,
  at        timestamptz not null default now(),
  sample    boolean not null default false
);
create index if not exists vc_events_slug_at on vc_events (slug, at desc);
create index if not exists vc_cards_slug on vc_cards (slug);

-- Lock the tables: the app can only use the functions below.
alter table vc_business enable row level security;
alter table vc_cards    enable row level security;
alter table vc_events   enable row level security;
revoke all on vc_business, vc_cards, vc_events from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on vc_business, vc_cards, vc_events from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on vc_business, vc_cards, vc_events from authenticated';
  end if;
end $$;

-- Demo business, so the app works the moment setup finishes.
insert into vc_business (slug, design) values ('demo',
  '{"name":"Glow Studio","type":"salon","color":"#be185d","total":6,"reward":"Free haircut","bonus":"Free head massage","offer":"₹200 off your first visit","news":"Keratin spa is 20% off this week","cool":1,"minBill":0,"staff":["Anita","Ravi","Owner"]}')
on conflict (slug) do nothing;

---------------------------------------------------------------- helpers
create or replace function vc_ms(t timestamptz) returns bigint
language sql immutable as $$ select (extract(epoch from t) * 1000)::bigint $$;

create or replace function vc_pub(b vc_business) returns jsonb
language sql stable as $$ select b.design || jsonb_build_object('slug', b.slug) $$;

create or replace function vc_cardj(c vc_cards, with_phone boolean default false) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'code', c.code, 'slug', c.slug, 'name', c.name, 'bday', c.bday,
    'stamps', c.stamps, 'visits', c.visits, 'rewards', c.rewards,
    'ref', c.ref, 'msg', c.msg, 'msgAt', vc_ms(c.msg_at),
    'created', vc_ms(c.created_at), 'last', vc_ms(c.last_visit), 'lastStamp', vc_ms(c.last_stamp),
    'sample', c.sample,
    'phone', case when with_phone then c.phone else '••••••' || right(c.phone, 4) end)
$$;

create or replace function vc_evj(e vc_events) returns jsonb
language sql stable as $$
  select jsonb_build_object('id', e.id, 'code', e.code, 'name', e.name, 'kind', e.kind, 'n', e.n,
    'by', e.by_staff, 'bill', e.bill, 'info', e.info, 'at', vc_ms(e.at))
$$;

create or replace function vc_code() returns text
language plpgsql volatile as $$
declare v text;
begin
  loop
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
      into v from generate_series(1, 6);
    exit when not exists (select 1 from vc_cards where code = v);
  end loop;
  return v;
end $$;

---------------------------------------------------------------- public: business, join, card
create or replace function vc_business_info(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b vc_business;
begin
  select * into b from vc_business where slug = p_slug;
  if not found then return jsonb_build_object('error', 'Business not found'); end if;
  return jsonb_build_object('biz', vc_pub(b));
end $$;

create or replace function vc_join(p_slug text, p_name text, p_phone text, p_bday int default null, p_ref text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare b vc_business; c vc_cards; v_ref text; v_code text;
begin
  select * into b from vc_business where slug = p_slug;
  if not found then return jsonb_build_object('error', 'Business not found'); end if;
  p_name := btrim(coalesce(p_name, ''));
  p_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(p_name) < 1 or length(p_name) > 40 then return jsonb_build_object('error', 'Please enter your first name.'); end if;
  if p_phone !~ '^[0-9]{10}$' then return jsonb_build_object('error', 'Please enter a 10-digit mobile number.'); end if;
  if p_bday is not null and (p_bday < 1 or p_bday > 12) then p_bday := null; end if;
  select * into c from vc_cards where slug = p_slug and phone = p_phone;
  if found then return jsonb_build_object('code', c.code, 'existing', true); end if;
  select code into v_ref from vc_cards where slug = p_slug and code = upper(coalesce(p_ref, ''));
  v_code := vc_code();
  insert into vc_cards (code, slug, name, phone, bday, ref) values (v_code, p_slug, p_name, p_phone, p_bday, v_ref);
  insert into vc_events (slug, code, name, kind, n, info) values (p_slug, v_code, p_name, 'join', 1,
    case when v_ref is not null then 'referred by ' || v_ref end);
  return jsonb_build_object('code', v_code, 'existing', false);
end $$;

create or replace function vc_card(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c vc_cards; b vc_business; h jsonb;
begin
  select * into c from vc_cards where code = upper(coalesce(p_code, ''));
  if not found then return jsonb_build_object('error', 'Card not found'); end if;
  select * into b from vc_business where slug = c.slug;
  select coalesce(jsonb_agg(vc_evj(e) order by e.at desc), '[]') into h
    from (select * from vc_events where code = c.code and kind in ('join','stamp','redeem','referral','bonus') order by at desc limit 12) e;
  return jsonb_build_object('card', vc_cardj(c), 'biz', vc_pub(b), 'history', h);
end $$;

---------------------------------------------------------------- staff
create or replace function vc_staff(p_slug text, p_pin text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b vc_business; f jsonb;
begin
  select * into b from vc_business where slug = p_slug;
  if not found then return jsonb_build_object('error', 'Business not found'); end if;
  if p_pin is distinct from b.staff_pin and p_pin is distinct from b.owner_pin then
    return jsonb_build_object('error', 'Wrong PIN'); end if;
  select coalesce(jsonb_agg(vc_evj(e) order by e.at desc), '[]') into f
    from (select * from vc_events where slug = p_slug and at > now() - interval '24 hours'
          and kind in ('join','stamp','redeem','referral') order by at desc limit 60) e;
  return jsonb_build_object('ok', true, 'biz', vc_pub(b), 'feed', f);
end $$;

create or replace function vc_stamp(p_code text, p_pin text, p_staff text default null, p_bill numeric default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare c vc_cards; b vc_business; r vc_cards; v_total int; v_cool int; v_min numeric; v_n int; v_msg text; v_wait int; v_refpay boolean;
begin
  select * into c from vc_cards where code = upper(coalesce(p_code, '')) for update;
  if not found then return jsonb_build_object('error', 'Card not found.'); end if;
  select * into b from vc_business where slug = c.slug;
  if p_pin is distinct from b.staff_pin and p_pin is distinct from b.owner_pin then
    return jsonb_build_object('error', 'Wrong staff PIN. Log in again.', 'auth', true); end if;
  v_total := coalesce((b.design->>'total')::int, 6);
  v_cool  := coalesce((b.design->>'cool')::int, 240);
  v_min   := coalesce((b.design->>'minBill')::numeric, 0);
  if c.stamps >= v_total then
    return jsonb_build_object('error', 'Card is full. Redeem the reward first.', 'ready', true, 'card', vc_cardj(c)); end if;
  if c.last_stamp is not null and c.last_stamp > now() - make_interval(mins => v_cool) then
    v_wait := ceil(extract(epoch from (c.last_stamp + make_interval(mins => v_cool) - now())) / 60);
    return jsonb_build_object('error', 'Already stamped for this visit. Next stamp allowed in ' || v_wait || ' min.', 'card', vc_cardj(c)); end if;
  if v_min > 0 and coalesce(p_bill, 0) < v_min then
    return jsonb_build_object('error', 'Bill must be at least ₹' || v_min || ' for a stamp.', 'card', vc_cardj(c)); end if;
  v_n := c.stamps + 1;
  v_refpay := c.ref is not null and not c.ref_paid;
  update vc_cards set stamps = v_n, visits = visits + 1, last_visit = now(), last_stamp = now(),
    ref_paid = case when ref is not null then true else ref_paid end
    where code = c.code returning * into c;
  insert into vc_events (slug, code, name, kind, n, by_staff, bill) values (c.slug, c.code, c.name, 'stamp', v_n, p_staff, p_bill);
  v_msg := 'Stamp ' || v_n || ' of ' || v_total || ' added for ' || split_part(c.name, ' ', 1) || '.';
  if v_n >= v_total then
    v_msg := 'Card full! ' || split_part(c.name, ' ', 1) || ' unlocked: ' || (b.design->>'reward') || '.';
  elsif v_n = ceil(v_total / 2.0) then
    insert into vc_events (slug, code, name, kind, n, by_staff) values (c.slug, c.code, c.name, 'bonus', v_n, p_staff);
    v_msg := v_msg || ' Give the half-way bonus: ' || (b.design->>'bonus') || '.';
  end if;
  -- referral: the friend's first stamped visit earns the referrer one stamp
  if v_refpay then
    select * into r from vc_cards where code = c.ref for update;
    if found and r.stamps < v_total then
      update vc_cards set stamps = stamps + 1, msg = split_part(c.name, ' ', 1) || ' visited with your invite. You earned a bonus stamp!', msg_at = now()
        where code = r.code;
      insert into vc_events (slug, code, name, kind, n, info) values (r.slug, r.code, r.name, 'referral', r.stamps + 1, c.name);
      v_msg := v_msg || ' ' || split_part(r.name, ' ', 1) || ' got a referral stamp.';
    end if;
  end if;
  return jsonb_build_object('ok', true, 'msg', v_msg, 'card', vc_cardj(c));
end $$;

create or replace function vc_redeem(p_code text, p_pin text, p_staff text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare c vc_cards; b vc_business; v_total int;
begin
  select * into c from vc_cards where code = upper(coalesce(p_code, '')) for update;
  if not found then return jsonb_build_object('error', 'Card not found.'); end if;
  select * into b from vc_business where slug = c.slug;
  if p_pin is distinct from b.staff_pin and p_pin is distinct from b.owner_pin then
    return jsonb_build_object('error', 'Wrong staff PIN. Log in again.', 'auth', true); end if;
  v_total := coalesce((b.design->>'total')::int, 6);
  if c.stamps < v_total then
    return jsonb_build_object('error', (v_total - c.stamps) || ' more stamps needed before the reward.', 'card', vc_cardj(c)); end if;
  update vc_cards set stamps = 0, rewards = rewards + 1, last_visit = now() where code = c.code returning * into c;
  insert into vc_events (slug, code, name, kind, by_staff, info) values (c.slug, c.code, c.name, 'redeem', p_staff, b.design->>'reward');
  return jsonb_build_object('ok', true, 'msg', 'Reward redeemed: ' || (b.design->>'reward') || '. A fresh card has started.', 'card', vc_cardj(c));
end $$;

---------------------------------------------------------------- owner
create or replace function vc_owner(p_slug text, p_pin text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b vc_business; cs jsonb; es jsonb;
begin
  select * into b from vc_business where slug = p_slug;
  if not found then return jsonb_build_object('error', 'Business not found'); end if;
  if p_pin is distinct from b.owner_pin then return jsonb_build_object('error', 'Wrong owner PIN'); end if;
  select coalesce(jsonb_agg(vc_cardj(c, true) order by c.last_visit desc), '[]') into cs from vc_cards c where c.slug = p_slug;
  select coalesce(jsonb_agg(vc_evj(e) order by e.at desc), '[]') into es
    from (select * from vc_events where slug = p_slug order by at desc limit 800) e;
  return jsonb_build_object('ok', true, 'biz', vc_pub(b), 'staffPin', b.staff_pin, 'cards', cs, 'events', es);
end $$;

create or replace function vc_owner_save(p_slug text, p_pin text, p_design jsonb, p_staff_pin text default null, p_new_owner_pin text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare b vc_business; d jsonb;
begin
  select * into b from vc_business where slug = p_slug for update;
  if not found then return jsonb_build_object('error', 'Business not found'); end if;
  if p_pin is distinct from b.owner_pin then return jsonb_build_object('error', 'Wrong owner PIN'); end if;
  d := b.design || coalesce(p_design, '{}'::jsonb);
  d := jsonb_set(d, '{total}', to_jsonb(least(12, greatest(3, coalesce((d->>'total')::int, 6)))));
  d := jsonb_set(d, '{cool}', to_jsonb(least(1440, greatest(0, coalesce((d->>'cool')::int, 240)))));
  if length(d::text) > 4000 then return jsonb_build_object('error', 'Design is too long'); end if;
  update vc_business set design = d,
    staff_pin = case when p_staff_pin ~ '^[0-9]{4}$' then p_staff_pin else staff_pin end,
    owner_pin = case when p_new_owner_pin ~ '^[0-9]{4}$' then p_new_owner_pin else owner_pin end
    where slug = p_slug returning * into b;
  return jsonb_build_object('ok', true, 'biz', vc_pub(b));
end $$;

create or replace function vc_owner_card(p_slug text, p_pin text, p_code text, p_action text, p_text text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare b vc_business; c vc_cards;
begin
  select * into b from vc_business where slug = p_slug;
  if not found or p_pin is distinct from b.owner_pin then return jsonb_build_object('error', 'Wrong owner PIN'); end if;
  select * into c from vc_cards where code = upper(p_code) and slug = p_slug for update;
  if not found then return jsonb_build_object('error', 'Card not found'); end if;
  if p_action = 'stamp' then
    return vc_stamp(c.code, b.owner_pin, 'Owner', (b.design->>'minBill')::numeric);
  elsif p_action = 'redeem' then
    return vc_redeem(c.code, b.owner_pin, 'Owner');
  elsif p_action = 'void' then
    if c.stamps < 1 then return jsonb_build_object('error', 'No stamps to remove'); end if;
    update vc_cards set stamps = stamps - 1, visits = greatest(0, visits - 1) where code = c.code;
    insert into vc_events (slug, code, name, kind, n, by_staff) values (p_slug, c.code, c.name, 'void', c.stamps - 1, 'Owner');
    return jsonb_build_object('ok', true, 'msg', 'One stamp removed.');
  elsif p_action = 'message' then
    update vc_cards set msg = nullif(left(btrim(coalesce(p_text, '')), 120), ''), msg_at = now() where code = c.code;
    insert into vc_events (slug, code, name, kind, info, by_staff) values (p_slug, c.code, c.name, 'message', left(p_text, 120), 'Owner');
    return jsonb_build_object('ok', true, 'msg', 'Message is now on ' || split_part(c.name, ' ', 1) || '''s card.');
  elsif p_action = 'delete' then
    delete from vc_events where code = c.code;
    delete from vc_cards where code = c.code;
    return jsonb_build_object('ok', true, 'msg', 'Customer deleted.');
  end if;
  return jsonb_build_object('error', 'Unknown action');
end $$;

create or replace function vc_owner_bulk(p_slug text, p_pin text, p_action text, p_text text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare b vc_business; v_total int; v_n int; i int; v_code text; v_created timestamptz; v_visits int; v_last timestamptz; k int; v_at timestamptz;
  names text[] := array['Kavya Rao','Imran Shaikh','Neha Patil','Vikram Thakur','Ananya Iyer','Rohit Verma','Sneha Kulkarni','Arjun Mehta','Pooja Nair','Faizan Khan','Divya Reddy','Karan Malhotra','Meera Joshi','Siddharth Das','Riya Kapoor','Aditya Singh','Lakshmi Menon','Harsh Gupta'];
begin
  select * into b from vc_business where slug = p_slug;
  if not found or p_pin is distinct from b.owner_pin then return jsonb_build_object('error', 'Wrong owner PIN'); end if;
  v_total := coalesce((b.design->>'total')::int, 6);
  if p_action = 'winback' then
    with u as (
      update vc_cards set msg = coalesce(nullif(p_text, ''), 'We miss you, ' || split_part(name, ' ', 1) || '! Visit this week for a bonus stamp.'), msg_at = now()
      where slug = p_slug and last_visit < now() - interval '21 days' and stamps < v_total returning code, name)
    insert into vc_events (slug, code, name, kind, info, by_staff) select p_slug, code, name, 'message', 'win-back', 'Owner' from u;
    get diagnostics v_n = row_count;
    return jsonb_build_object('ok', true, 'msg', 'Win-back message sent to ' || v_n || ' customers.', 'count', v_n);
  elsif p_action = 'clear' then
    delete from vc_events where slug = p_slug;
    delete from vc_cards where slug = p_slug;
    return jsonb_build_object('ok', true, 'msg', 'All customers deleted.');
  elsif p_action = 'samples' then
    for i in 1 .. array_length(names, 1) loop
      v_code := vc_code();
      v_created := now() - make_interval(days => 3 + (i * 7) % 40, hours => (i * 3) % 10);
      v_visits := 1 + (i * 5) % 7;
      v_last := case when i % 6 = 3 then now() - make_interval(days => 22 + i) else now() - make_interval(hours => 2 + (i * 13) % 200) end;
      if v_last < v_created then v_last := v_created + interval '1 hour'; end if;
      insert into vc_cards (code, slug, name, phone, bday, stamps, visits, rewards, created_at, last_visit, last_stamp, sample)
        values (v_code, p_slug, names[i], '98' || lpad(((i * 7351911) % 100000000)::text, 8, '0'), 1 + i % 12,
                least(v_visits, v_total), v_visits, case when i % 5 = 0 then 1 else 0 end, v_created, v_last, v_last - interval '2 hours', true)
        on conflict do nothing;
      insert into vc_events (slug, code, name, kind, n, at, sample) values (p_slug, v_code, names[i], 'join', 1, v_created, true);
      for k in 2 .. least(v_visits, v_total) loop
        v_at := v_last - make_interval(days => (least(v_visits, v_total) - k) * (2 + i % 4));
        if v_at <= v_created then v_at := v_created + make_interval(hours => k); end if;
        insert into vc_events (slug, code, name, kind, n, by_staff, at, sample)
          values (p_slug, v_code, names[i], 'stamp', k, (array['Anita','Ravi'])[1 + k % 2], v_at, true);
      end loop;
    end loop;
    return jsonb_build_object('ok', true, 'msg', 'Added ' || array_length(names, 1) || ' sample customers.');
  end if;
  return jsonb_build_object('error', 'Unknown action');
end $$;

---------------------------------------------------------------- create a new business (for demos to new shop owners)
create or replace function vc_create(p_design jsonb, p_owner_pin text, p_staff_pin text default '1234')
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_slug text; v_name text;
begin
  v_name := btrim(coalesce(p_design->>'name', ''));
  if length(v_name) < 2 or length(v_name) > 40 then return jsonb_build_object('error', 'Please enter the business name.'); end if;
  if coalesce(p_owner_pin, '') !~ '^[0-9]{4}$' then return jsonb_build_object('error', 'Owner PIN must be 4 digits.'); end if;
  if coalesce(p_staff_pin, '') !~ '^[0-9]{4}$' then p_staff_pin := '1234'; end if;
  if length(p_design::text) > 4000 then return jsonb_build_object('error', 'Design is too long'); end if;
  if (select count(*) from vc_business where created_at > now() - interval '1 hour') > 30 then
    return jsonb_build_object('error', 'Too many new businesses in the last hour. Try later.'); end if;
  loop
    v_slug := left(trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g')), 24) || '-' ||
              (select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 4));
    exit when not exists (select 1 from vc_business where slug = v_slug);
  end loop;
  insert into vc_business (slug, design, staff_pin, owner_pin) values (v_slug, p_design, p_staff_pin, p_owner_pin);
  return jsonb_build_object('ok', true, 'slug', v_slug);
end $$;

-- Only these functions are reachable from the app.
do $$ declare f text; begin
  foreach f in array array['vc_business_info(text)','vc_join(text,text,text,int,text)','vc_card(text)','vc_staff(text,text)',
    'vc_stamp(text,text,text,numeric)','vc_redeem(text,text,text)','vc_owner(text,text)','vc_owner_save(text,text,jsonb,text,text)',
    'vc_owner_card(text,text,text,text,text)','vc_owner_bulk(text,text,text,text)','vc_create(jsonb,text,text)'] loop
    execute 'grant execute on function ' || f || ' to public';
  end loop;
  foreach f in array array['vc_ms(timestamptz)','vc_pub(vc_business)','vc_cardj(vc_cards,boolean)','vc_evj(vc_events)','vc_code()'] loop
    execute 'revoke execute on function ' || f || ' from public';
    if exists (select 1 from pg_roles where rolname = 'anon') then execute 'revoke execute on function ' || f || ' from anon, authenticated'; end if;
  end loop;
end $$;

-- Fixed search path on helper functions (Supabase security advisor).
alter function vc_ms(timestamptz) set search_path = public;
alter function vc_pub(vc_business) set search_path = public;
alter function vc_cardj(vc_cards, boolean) set search_path = public;
alter function vc_evj(vc_events) set search_path = public;
alter function vc_code() set search_path = public;
notify pgrst, 'reload schema';

select 'Visit Circle is set up. Demo business: demo, staff PIN 1234, owner PIN 4321.' as result;
