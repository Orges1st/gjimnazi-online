// Konfigurimi i çdo lidhjeje të runner-it (bllokim, status dhe migrim).
// "pg" i dërgon timeout-et si parametra nisjeje, pra vlejnë që nga query-ja e parë.
export function migrationClientConfig(connectionString) {
  return {
    connectionString,
    connectionTimeoutMillis: 5000,
    // Sa gjatë pritet një bllokim i mbajtur nga një sesion tjetër.
    lock_timeout: 5000,
    // Kufiri i çdo komande. Migrimet e vendosin përsëri me SET LOCAL.
    statement_timeout: 60000,
    idle_in_transaction_session_timeout: 10000,
    // Pa idle_session_timeout: lidhja e bllokimit rri pa punë gjatë migrimit.
    application_name: 'gjimnazi-migrate',
  };
}
