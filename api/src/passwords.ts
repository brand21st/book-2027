import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const LENGTH = 64;
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, LENGTH, { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}

// Checked when the email is unknown, so both failures take the same time.
const nobody = `${"00".repeat(16)}:${"00".repeat(LENGTH)}`;

export async function checkPassword(password: string, stored = nobody) {
  const [salt, key] = stored.split(":") as [string, string];
  return timingSafeEqual(await derive(password, Buffer.from(salt, "hex")), Buffer.from(key, "hex"));
}
