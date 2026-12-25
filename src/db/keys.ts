/** Next.js reads these files by itself. Scripts have to ask. What is set already wins. */
export function loadKeys() {
  for (const file of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(file);
    } catch {
      // Not everyone has both.
    }
  }
}
