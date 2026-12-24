\set ON_ERROR_STOP on
\pset pager off

\echo '--- PostgreSQL version'
SHOW server_version;

\echo '--- HBA file location'
SHOW hba_file;

\echo '--- Listening addresses'
SHOW listen_addresses;

\echo '--- PostgreSQL port'
SHOW port;

\echo '--- Unix socket directories'
SHOW unix_socket_directories;

\echo '--- SSL'
SHOW ssl;

\echo '--- HBA rules'
SELECT rule_number, file_name, line_number, type, database,
       user_name, address, netmask, auth_method, error
FROM pg_hba_file_rules
ORDER BY rule_number NULLS LAST, line_number;

\echo '--- Active Gjimnazi Online connections'
SELECT usename, datname, client_addr
FROM pg_stat_activity
WHERE usename LIKE 'gjimnazi%'
ORDER BY usename, datname;