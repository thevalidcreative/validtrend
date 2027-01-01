import pg from "pg";

/** Creates two empty test databases: one for most tests, one for the upgrade test. */
export default async function setup() {
  const address = process.env.TEST_DATABASE_URL ?? "postgres://vt:vt@127.0.0.1:5432/validtrend_test";
  const name = new URL(address).pathname.slice(1);
  if (!/^\w*test\w*$/.test(name)) throw new Error("The test database name must contain 'test', because it is wiped.");
  const server = new pg.Client({ connectionString: address.replace(/\/\w+$/, "/postgres") });
  await server.connect();
  for (const database of [name, `${name}_upgrade`]) {
    await server.query(`DROP DATABASE IF EXISTS ${database}`);
    await server.query(`CREATE DATABASE ${database}`);
  }
  await server.end();
}
