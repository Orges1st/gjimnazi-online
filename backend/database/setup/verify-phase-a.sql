-- Vetëm lexon. Ekzekutohet PARA aktivizimit të LOGIN për rolet e reja.
-- Dështon me ERROR nëse gjendja pas fazës A nuk është e saktë.
\set ON_ERROR_STOP on
\pset pager off
SET default_transaction_read_only = on;

-- Së pari ekzistenca: pa të, kontrollet më poshtë nuk kanë kuptim.
DO $$
DECLARE
  missing text;
BEGIN
  SELECT string_agg(item, ', ') INTO missing FROM (
    SELECT 'roli ' || name AS item
      FROM unnest(ARRAY['gjimnazi_app', 'gjimnazi_test', 'gjimnazi_migrator']) AS name
     WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = name)
    UNION ALL
    SELECT 'databaza ' || name
      FROM unnest(ARRAY['gjimnazi_online', 'gjimnazi_online_test']) AS name
     WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = name)
  ) x;

  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'Verifikimi dështoi. Mungojnë: %', missing;
  END IF;
END
$$;

\connect gjimnazi_online_test
SET default_transaction_read_only = on;

SELECT rule_number, type, database, user_name, address, netmask, auth_method, error
  FROM pg_hba_file_rules
 ORDER BY rule_number NULLS LAST, line_number;

DO $$
DECLARE
  first_rules text[];
  role_name text;
  problems text[] := '{}';
BEGIN
  IF EXISTS (SELECT 1 FROM pg_hba_file_rules WHERE error IS NOT NULL) THEN
    problems := problems || 'pg_hba.conf ka gabime'::text;
  END IF;

  IF current_setting('unix_socket_directories') <> '' THEN
    problems := problems || 'unix_socket_directories nuk është bosh'::text;
  END IF;

  SELECT array_agg(concat_ws(' ', type, array_to_string(database, ','),
           array_to_string(user_name, ','), address, netmask, auth_method)
           ORDER BY rule_number)
    INTO first_rules
    FROM pg_hba_file_rules
   WHERE rule_number <= 4;

  IF first_rules IS DISTINCT FROM ARRAY[
    'host gjimnazi_online_test gjimnazi_test,gjimnazi_migrator 127.0.0.1 255.255.255.255 scram-sha-256',
    'host gjimnazi_online_test gjimnazi_test,gjimnazi_migrator ::1 ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff scram-sha-256',
    'host all gjimnazi_test,gjimnazi_migrator 0.0.0.0 0.0.0.0 reject',
    'host all gjimnazi_test,gjimnazi_migrator :: :: reject'
  ] THEN
    problems := problems || 'katër rregullat e para nuk janë ato të pritura'::text;
  END IF;

  -- Rolet e reja nuk duhet të kenë ende LOGIN.
  FOREACH role_name IN ARRAY ARRAY['gjimnazi_test', 'gjimnazi_migrator'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name AND rolcanlogin) THEN
      problems := problems || format('%s ka tashmë LOGIN', role_name);
    END IF;
  END LOOP;

  -- Asnjë nga tri rolet nuk ka atribute administratori apo anëtarësi.
  FOREACH role_name IN ARRAY ARRAY['gjimnazi_app', 'gjimnazi_test', 'gjimnazi_migrator'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles
                WHERE rolname = role_name
                  AND (rolsuper OR rolcreatedb OR rolcreaterole
                       OR rolreplication OR rolbypassrls)) THEN
      problems := problems || format('%s ka atribute administratori', role_name);
    END IF;

    IF EXISTS (SELECT 1 FROM pg_auth_members
                WHERE member = to_regrole(role_name)
                   OR roleid = to_regrole(role_name)) THEN
      problems := problems || format('%s ka anëtarësi rolesh', role_name);
    END IF;
  END LOOP;

  IF (SELECT datdba::regrole::text FROM pg_database
       WHERE datname = 'gjimnazi_online') IS DISTINCT FROM 'gjimnazi_app' THEN
    problems := problems || 'pronari i gjimnazi_online nuk është gjimnazi_app'::text;
  END IF;

  IF (SELECT datdba::regrole::text FROM pg_database
       WHERE datname = 'gjimnazi_online_test') IS DISTINCT FROM 'gjimnazi_migrator' THEN
    problems := problems || 'pronar i gabuar i databazës test'::text;
  END IF;

  IF has_database_privilege('gjimnazi_app', current_database(), 'CONNECT') THEN
    problems := problems || 'gjimnazi_app mund të lidhet me databazën test'::text;
  END IF;

  IF NOT has_database_privilege('gjimnazi_test', current_database(), 'CONNECT')
     OR has_database_privilege('gjimnazi_test', current_database(), 'CREATE')
     OR has_database_privilege('gjimnazi_test', current_database(), 'TEMPORARY')
     OR has_schema_privilege('gjimnazi_test', 'public', 'USAGE')
     OR has_schema_privilege('gjimnazi_test', 'public', 'CREATE') THEN
    problems := problems || 'lejet e gjimnazi_test nuk janë vetëm CONNECT'::text;
  END IF;

  IF cardinality(problems) > 0 THEN
    RAISE EXCEPTION 'Verifikimi dështoi: %', array_to_string(problems, '; ');
  END IF;

  RAISE NOTICE 'Verifikimi i fazës A kaloi.';
END
$$;