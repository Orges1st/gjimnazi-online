-- Prek vetëm gjimnazi_online_test. Nuk ndryshon asnjë pronar.
-- Ndryshon lejet VETËM kur databaza është e re dhe e zbrazët.
-- Kur lejet janë tashmë ato të synuarat, nuk bën asgjë.
-- Në çdo gjendje tjetër ndalet me gabim.
\set ON_ERROR_STOP on
\connect gjimnazi_online_test

DO $$
DECLARE
  db_acl text[];
  schema_acl text[];
BEGIN
  IF current_database() <> 'gjimnazi_online_test'
     OR (SELECT datdba::regrole::text FROM pg_database
          WHERE datname = current_database()) <> 'gjimnazi_migrator'
     OR (SELECT nspowner::regrole::text FROM pg_namespace
          WHERE nspname = 'public') <> 'pg_database_owner'
  THEN
    RAISE EXCEPTION 'Databaza ose pronari nuk është ai i pritur. Nuk u ndryshua asgjë.';
  END IF;

  SELECT array_agg(item ORDER BY item COLLATE "C") INTO db_acl FROM (
    SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END
           || ':' || a.privilege_type
           || CASE WHEN a.is_grantable THEN '*' ELSE '' END AS item
      FROM pg_database d,
           aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) a
     WHERE d.datname = current_database()
  ) x;

  SELECT array_agg(item ORDER BY item COLLATE "C") INTO schema_acl FROM (
    SELECT CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END
           || ':' || a.privilege_type
           || CASE WHEN a.is_grantable THEN '*' ELSE '' END AS item
      FROM pg_namespace n,
           aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) a
     WHERE n.nspname = 'public'
  ) x;

  -- Gjendja e synuar: e konfiguruar tashmë.
  IF db_acl = ARRAY['gjimnazi_migrator:CONNECT', 'gjimnazi_migrator:CREATE',
                    'gjimnazi_migrator:TEMPORARY', 'gjimnazi_test:CONNECT']
     AND schema_acl = ARRAY['pg_database_owner:CREATE', 'pg_database_owner:USAGE']
  THEN
    RAISE NOTICE 'Lejet janë tashmë të sakta. Nuk u ndryshua asgjë.';
    RETURN;
  END IF;

  -- Gjendja e vetme tjetër e pranuar: databazë e sapokrijuar.
  IF db_acl IS DISTINCT FROM ARRAY['PUBLIC:CONNECT', 'PUBLIC:TEMPORARY',
        'gjimnazi_migrator:CONNECT', 'gjimnazi_migrator:CREATE',
        'gjimnazi_migrator:TEMPORARY']
     OR schema_acl IS DISTINCT FROM ARRAY['PUBLIC:USAGE',
        'pg_database_owner:CREATE', 'pg_database_owner:USAGE']
  THEN
    RAISE EXCEPTION E'Leje të papritura. Nuk u ndryshua asgjë.\ndatabaza: %\nskema: %',
      db_acl, schema_acl;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_namespace
              WHERE nspname !~ '^pg_' AND nspname NOT IN ('public', 'information_schema'))
     OR EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace)
     OR EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace = 'public'::regnamespace)
     OR EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace)
     OR EXISTS (SELECT 1 FROM pg_extension WHERE extname <> 'plpgsql')
     OR EXISTS (SELECT 1 FROM pg_default_acl)
     OR EXISTS (SELECT 1 FROM pg_event_trigger)
     OR EXISTS (SELECT 1 FROM pg_foreign_data_wrapper)
     OR EXISTS (SELECT 1 FROM pg_publication)
     OR EXISTS (SELECT 1 FROM pg_largeobject_metadata)
  THEN
    RAISE EXCEPTION 'Databaza test nuk është e zbrazët. Nuk u ndryshua asgjë.';
  END IF;

  REVOKE ALL ON DATABASE gjimnazi_online_test FROM PUBLIC;
  GRANT CONNECT ON DATABASE gjimnazi_online_test TO gjimnazi_test;
  REVOKE ALL ON SCHEMA public FROM PUBLIC;
END
$$;