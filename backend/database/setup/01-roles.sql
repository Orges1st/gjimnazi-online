-- Kërkon që gjimnazi_app të ekzistojë dhe izolimi te pg_hba.conf të jetë vendosur.
-- Rolet e reja krijohen NOLOGIN. Nuk ndryshon asnjë rol ekzistues.
\set ON_ERROR_STOP on

DO $$
DECLARE
  problems text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gjimnazi_app') THEN
    RAISE EXCEPTION 'Roli gjimnazi_app mungon. Nuk u ndryshua asgjë.';
  END IF;

  -- EXISTS kthen gjithmonë true ose false, kurrë NULL.
  IF NOT EXISTS (SELECT 1 FROM pg_database
                  WHERE datname = 'gjimnazi_online'
                    AND datdba = to_regrole('gjimnazi_app'))
  THEN
    RAISE EXCEPTION 'gjimnazi_online mungon ose ka pronar tjetër. Nuk u ndryshua asgjë.';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_hba_file_rules WHERE error IS NOT NULL)
     OR current_setting('unix_socket_directories') <> ''
     OR (SELECT array_agg(concat_ws(' ', type, array_to_string(database, ','),
                  array_to_string(user_name, ','), address, netmask, auth_method)
                  ORDER BY rule_number)
           FROM pg_hba_file_rules WHERE rule_number <= 4)
        IS DISTINCT FROM ARRAY[
          'host gjimnazi_online_test gjimnazi_test,gjimnazi_migrator 127.0.0.1 255.255.255.255 scram-sha-256',
          'host gjimnazi_online_test gjimnazi_test,gjimnazi_migrator ::1 ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff scram-sha-256',
          'host all gjimnazi_test,gjimnazi_migrator 0.0.0.0 0.0.0.0 reject',
          'host all gjimnazi_test,gjimnazi_migrator :: :: reject'
        ]
  THEN
    RAISE EXCEPTION 'Izolimi te pg_hba.conf mungon ose është i pasaktë. Nuk u ndryshua asgjë.';
  END IF;

  WITH RECURSIVE
  ours AS (
    SELECT oid, rolname FROM pg_roles
     WHERE rolname IN ('gjimnazi_app', 'gjimnazi_migrator', 'gjimnazi_test')
  ),
  -- Anëtarësitë e drejtpërdrejta dhe të trashëguara të roleve tona.
  member_of(start_role, role_oid) AS (
    SELECT o.rolname, m.roleid FROM ours o JOIN pg_auth_members m ON m.member = o.oid
    UNION
    SELECT p.start_role, m.roleid FROM member_of p
      JOIN pg_auth_members m ON m.member = p.role_oid
  ),
  dbs AS (
    SELECT (SELECT oid FROM pg_database WHERE datname = 'gjimnazi_online') AS dev,
           (SELECT oid FROM pg_database WHERE datname = 'gjimnazi_online_test') AS test
  ),
  found(problem) AS (
    SELECT format('%s ka privilegje administratori', r.rolname)
      FROM pg_roles r JOIN ours o ON o.oid = r.oid
     WHERE r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
        OR r.rolreplication OR r.rolbypassrls
    UNION ALL
    SELECT format('%s është anëtar i rolit %s', start_role, role_oid::regrole)
      FROM member_of
    UNION ALL
    SELECT format('roli %s është anëtar i %s', m.member::regrole, o.rolname)
      FROM pg_auth_members m JOIN ours o ON o.oid = m.roleid
    UNION ALL
    SELECT format('gjimnazi_online_test ka pronar tjetër: %s', datdba::regrole)
      FROM pg_database
     WHERE datname = 'gjimnazi_online_test'
       AND datdba::regrole::text <> 'gjimnazi_migrator'
    UNION ALL
    -- Pronësi e papritur e databazave ose objekteve.
    SELECT format('%s zotëron një objekt të papritur (%s %s)',
                  o.rolname, s.classid::regclass, s.objid)
      FROM pg_shdepend s
      JOIN ours o ON s.refclassid = 'pg_authid'::regclass AND s.refobjid = o.oid
     CROSS JOIN dbs
     WHERE s.deptype = 'o'
       AND NOT coalesce(
         CASE o.rolname
           WHEN 'gjimnazi_app' THEN
             s.dbid = dbs.dev
             OR (s.classid = 'pg_database'::regclass AND s.objid = dbs.dev)
           WHEN 'gjimnazi_migrator' THEN
             s.dbid = dbs.test
             OR (s.classid = 'pg_database'::regclass AND s.objid = dbs.test)
           ELSE false
         END, false)
    UNION ALL
    -- Leje TË DREJTPËRDREJTA jashtë databazës test.
    SELECT format('%s ka leje të drejtpërdrejtë jashtë databazës test (%s %s)',
                  o.rolname, s.classid::regclass, s.objid)
      FROM pg_shdepend s
      JOIN ours o ON s.refclassid = 'pg_authid'::regclass AND s.refobjid = o.oid
     CROSS JOIN dbs
     WHERE o.rolname IN ('gjimnazi_test', 'gjimnazi_migrator') AND s.deptype <> 'o'
       AND NOT coalesce(
         s.dbid = dbs.test
         OR (s.classid = 'pg_database'::regclass AND s.objid = dbs.test), false)
  )
  SELECT string_agg(problem, E'\n') INTO problems FROM found;

  IF problems IS NOT NULL THEN
    RAISE EXCEPTION E'Nuk u ndryshua asgjë. Problemet:\n%', problems;
  END IF;
END
$$;

SELECT format('CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION', r)
  FROM unnest(ARRAY['gjimnazi_migrator', 'gjimnazi_test']) AS r
 WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r)
\gexec

SELECT 'CREATE DATABASE gjimnazi_online_test OWNER gjimnazi_migrator'
 WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'gjimnazi_online_test')
\gexec