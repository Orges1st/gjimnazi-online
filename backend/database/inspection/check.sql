\set ON_ERROR_STOP on
\pset pager off

\connect gjimnazi_online

SET default_transaction_read_only = on;

\echo '--- Existing Gjimnazi roles'
SELECT rolname, rolsuper, rolcreatedb, rolcreaterole,
       rolreplication, rolbypassrls
FROM pg_roles
WHERE rolname LIKE 'gjimnazi%'
ORDER BY rolname;

\echo '--- Role memberships'
SELECT member::regrole AS member_role,
       roleid::regrole AS granted_role
FROM pg_auth_members
WHERE member::regrole::text LIKE 'gjimnazi%'
   OR roleid::regrole::text LIKE 'gjimnazi%';

\echo '--- Existing development database ownership and permissions'
SELECT d.datdba::regrole AS database_owner,
       d.datacl AS database_permissions,
       n.nspowner::regrole AS public_schema_owner,
       n.nspacl AS public_schema_permissions
FROM pg_database d
CROSS JOIN pg_namespace n
WHERE d.datname = current_database()
  AND n.nspname = 'public';

\echo '--- Effective, direct and PUBLIC database privileges'
SELECT d.datname AS database_name,
       r.rolname AS role_name,
       p.privilege AS privilege,
       has_database_privilege(r.oid, d.oid, p.privilege) AS effective,
       EXISTS (
           SELECT 1
           FROM aclexplode(
               coalesce(d.datacl, acldefault('d', d.datdba))
           ) a
           WHERE a.grantee = r.oid
             AND a.privilege_type = p.privilege
       ) AS direct,
       EXISTS (
           SELECT 1
           FROM aclexplode(
               coalesce(d.datacl, acldefault('d', d.datdba))
           ) a
           WHERE a.grantee = 0
             AND a.privilege_type = p.privilege
       ) AS public
FROM pg_database d
CROSS JOIN pg_roles r
CROSS JOIN (
    VALUES ('CONNECT'), ('CREATE'), ('TEMPORARY')
) AS p(privilege)
WHERE d.datname LIKE 'gjimnazi%'
  AND r.rolname LIKE 'gjimnazi%'
ORDER BY 1, 2, 3;

\echo '--- Existing ownership and direct privilege dependencies'
SELECT r.rolname AS role_name,
       CASE s.deptype
           WHEN 'o' THEN 'owner'
           WHEN 'a' THEN 'privilege'
           ELSE s.deptype::text
       END AS dependency_type,
       coalesce(d.datname, '(shared)') AS database_name,
       CASE
           WHEN s.dbid = 0 OR d.datname = current_database()
           THEN pg_describe_object(s.classid, s.objid, s.objsubid)
           ELSE s.classid::regclass::text || ' ' || s.objid
       END AS object_name
FROM pg_shdepend s
JOIN pg_roles r
  ON r.oid = s.refobjid
 AND s.refclassid = 'pg_authid'::regclass
LEFT JOIN pg_database d ON d.oid = s.dbid
WHERE r.rolname LIKE 'gjimnazi%'
ORDER BY 1, 2, 3, 4;