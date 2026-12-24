// Ngarkon një skedar .env nëse ekziston. Mungesa e tij nuk është gabim,
// sepse variablat mund të jenë vendosur drejtpërdrejt në mjedis.
export function loadEnvFileIfPresent(fileUrl) {
  try {
    process.loadEnvFile(fileUrl);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }

    throw error;
  }
}