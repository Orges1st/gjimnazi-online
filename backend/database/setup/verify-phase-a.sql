-- Vetëm lexon. Dështon me ERROR nëse gjendja pas fazës A nuk është e saktë.
\set ON_ERROR_STOP on
\pset pager off
\connect gjimnazi_online_test
SET default_transaction_read_only = on;

SELECT rule_number, type, database, user_name, address, netmask, auth_method, error
  FROM pg_hba_file_rules
 ORDER BY rule_number NULLS LAST, line_number;

DO $$
DECLARE
  first_rules text[];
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

  IF (SELECT datdba::regrole::text FROM pg_database
       WHERE datname = 'gjimnazi_online') <> 'gjimnazi_app' THEN
    problems := problems || 'pronari i gjimnazi_online ka ndryshuar'::text;
  END IF;

  IF (SELECT datdba::regrole::text FROM pg_database
       WHERE datname = current_database()) <> 'gjimnazi_migrator' THEN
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