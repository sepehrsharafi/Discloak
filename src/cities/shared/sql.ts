/** A quoted string for SQL, and for everything that looks like it. */
export const quoted = (value: string) => `'${value.replaceAll("'", "''")}'`;
