-- Faza B0: vetëm lexim. Ekzekutohet veç për secilën databazë.
\set ON_ERROR_STOP on
\pset pager off

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;

\echo '=== Q1 konteksti'
SELECT current_database() AS database, current_user AS usr,
       current_setting('server_version') AS version,
       current_setting('transaction_read_only') AS read_only, now() AS koha;

\echo '=== Q2 cilesimet e serverit'
SELECT name, setting, source FROM pg_settings
 WHERE name IN ('listen_addresses', 'port', 'unix_socket_directories', 'ssl',
                'password_encryption', 'lc_messages', 'search_path', 'max_connections')
 ORDER BY name;

\echo '=== Q3 rolet'
SELECT rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin,
       rolreplication, rolbypassrls, rolconnlimit, rolvaliduntil
  FROM pg_roles WHERE rolname !~ '^pg_' ORDER BY rolname;

\echo '=== Q4 anetaresite'
SELECT roleid::regrole AS roli, member::regrole AS anetari, grantor::regrole AS nga,
       admin_option, inherit_option, set_option
  FROM pg_auth_members
 WHERE member::regrole::text !~ '^pg_'
 ORDER BY 1, 2;

\echo '=== Q5 cilesimet per rol dhe databaze'
SELECT coalesce(d.datname, '(te gjitha)') AS database,
       CASE s.setrole WHEN 0 THEN '(te gjithe)' ELSE s.setrole::regrole::text END AS roli,
       s.setconfig
  FROM pg_db_role_setting s
  LEFT JOIN pg_database d ON d.oid = s.setdatabase
 ORDER BY 1, 2;

\echo '=== Q6 databazat dhe ACL'
SELECT d.datname, d.datdba::regrole AS pronari, d.datallowconn, d.datistemplate,
       d.datconnlimit, d.datacl IS NULL AS acl_e_parazgjedhur,
       CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS per,
       a.privilege_type, a.is_grantable
  FROM pg_database d
 CROSS JOIN LATERAL aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) a
 ORDER BY d.datname, per, a.privilege_type;

\echo '=== Q7 lejet efektive te databazat'
SELECT r.rolname, d.datname,
       has_database_privilege(r.oid, d.oid, 'CONNECT') AS lidhje,
       has_database_privilege(r.oid, d.oid, 'TEMPORARY') AS temp
  FROM pg_roles r CROSS JOIN pg_database d
 WHERE r.rolname LIKE 'gjimnazi%'
 ORDER BY 1, 2;

\echo '=== Q8 skemat dhe ACL'
SELECT n.nspname, n.nspowner::regrole AS pronari,
       CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS per,
       a.privilege_type, a.is_grantable
  FROM pg_namespace n
  LEFT JOIN LATERAL aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) a ON true
 WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
 ORDER BY 1, 3, 4;

\echo '=== Q9 tabelat, pamjet, sekuencat, indekset'
SELECT n.nspname, c.relname, c.relkind, c.relowner::regrole AS pronari,
       c.relacl, c.relrowsecurity, c.reltuples
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
 ORDER BY 1, 2;

\echo '=== Q10 lejet ne nivel kolone'
SELECT n.nspname, c.relname, a.attname, a.attacl
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
   AND a.attacl IS NOT NULL AND NOT a.attisdropped
 ORDER BY 1, 2, 3;

\echo '=== Q11 funksionet dhe procedurat'
SELECT p.oid::regprocedure AS rutina, p.proowner::regrole AS pronari, p.prokind,
       p.prosecdef, p.proconfig, p.proacl
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
 ORDER BY 1;

\echo '=== Q12 tipet dhe domenet'
SELECT n.nspname, t.typname, t.typtype, t.typowner::regrole AS pronari, t.typacl
  FROM pg_type t
  JOIN pg_namespace n ON n.oid = t.typnamespace
  LEFT JOIN pg_class c ON c.oid = t.typrelid
 WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
   AND t.typcategory <> 'A' AND (t.typrelid = 0 OR c.relkind = 'c')
 ORDER BY 1, 2;

\echo '=== Q13 objekte te tjera ne skema'
SELECT 'collation' AS lloji, count(*) FROM pg_collation c
  JOIN pg_namespace n ON n.oid = c.collnamespace
 WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
UNION ALL
SELECT 'operator', count(*) FROM pg_operator o
  JOIN pg_namespace n ON n.oid = o.oprnamespace
 WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
UNION ALL
SELECT 'conversion', count(*) FROM pg_conversion c
  JOIN pg_namespace n ON n.oid = c.connamespace
 WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
UNION ALL
SELECT 'text search config', count(*) FROM pg_ts_config t
  JOIN pg_namespace n ON n.oid = t.cfgnamespace
 WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema';

\echo '=== Q14 zgjerimet'
SELECT extname, extversion, extnamespace::regnamespace AS skema,
       extowner::regrole AS pronari
  FROM pg_extension ORDER BY 1;

\echo '=== Q15 gjuhet'
SELECT lanname, lanpltrusted, lanowner::regrole AS pronari, lanacl
  FROM pg_language ORDER BY 1;

\echo '=== Q16 lejet e parazgjedhura'
SELECT defaclrole::regrole AS roli, defaclnamespace::regnamespace AS skema,
       defaclobjtype, defaclacl
  FROM pg_default_acl ORDER BY 1, 2, 3;

\echo '=== Q17 varesite e roleve gjimnazi'
SELECT r.rolname, s.deptype, coalesce(d.datname, '(e perbashket)') AS database,
       CASE WHEN s.dbid = 0 OR d.datname = current_database()
            THEN pg_describe_object(s.classid, s.objid, s.objsubid)
            ELSE s.classid::regclass::text || ' ' || s.objid
       END AS objekti
  FROM pg_shdepend s
  JOIN pg_roles r ON s.refclassid = 'pg_authid'::regclass AND r.oid = s.refobjid
  LEFT JOIN pg_database d ON d.oid = s.dbid
 WHERE r.rolname LIKE 'gjimnazi%'
 ORDER BY 1, 3, 4;

\echo '=== Q18 objekte speciale'
SELECT 'event trigger' AS lloji, evtname::text AS emri, evtowner::regrole::text AS pronari
  FROM pg_event_trigger
UNION ALL
SELECT 'publication', pubname::text, pubowner::regrole::text FROM pg_publication
UNION ALL
SELECT 'subscription', subname::text, subowner::regrole::text FROM pg_subscription
UNION ALL
SELECT 'foreign server', srvname::text, srvowner::regrole::text FROM pg_foreign_server
UNION ALL
SELECT 'large object', oid::text, lomowner::regrole::text FROM pg_largeobject_metadata;

\echo '=== Q19 lejet e parametrave dhe tablespace'
SELECT 'parameter' AS lloji, parname AS emri, paracl::text AS acl FROM pg_parameter_acl
UNION ALL
SELECT 'tablespace', spcname::text, spcacl::text FROM pg_tablespace;

\echo '=== Q20 lidhjet aktive'
SELECT datname, usename, application_name, client_addr, state, backend_start,
       pid = pg_backend_pid() AS kjo_lidhje
  FROM pg_stat_activity
 WHERE backend_type = 'client backend'
 ORDER BY datname, usename;

\echo '=== Q21 rregullat pg_hba'
SELECT rule_number, line_number, type, database, user_name, address, netmask,
       auth_method, error
  FROM pg_hba_file_rules ORDER BY rule_number NULLS LAST, line_number;

\echo '=== Q22 tabela e migrimeve'
SELECT to_regclass('public.schema_migrations') AS schema_migrations;

ROLLBACK;