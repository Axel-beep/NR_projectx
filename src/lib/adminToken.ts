// Password check and signed login token for /admin (Feature 7).
// The token is "<expiry time>.<signature>", signed with the admin password:
// it can't be forged, and changing the password logs everybody out.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_SECONDS = 8 * 60 * 60; // log in again after 8 hours
// shortcut: no limit on login attempts, a long password makes guessing hopeless; add one if you want a short password.
const MIN_LENGTH = 16;

// Compares in constant time, so response times reveal nothing.
function same(a: string, b: string) {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}

const sign = (expires: string, password: string) =>
  createHmac("sha256", password).update(`admin:${expires}`).digest("hex");

export function checkPassword(input: string, password = "") {
  if (password.length < MIN_LENGTH) {
    console.error(`ADMIN_PASSWORD is missing or shorter than ${MIN_LENGTH} characters; admin login is off.`);
    return false;
  }
  return same(input, password);
}

export function createToken(password: string, now = Date.now()) {
  const expires = String(now + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires, password)}`;
}

export function checkToken(token = "", password = "", now = Date.now()) {
  if (password.length < MIN_LENGTH) return false;
  const [expires, signature = ""] = token.split(".");
  return Number(expires) > now && same(signature, sign(expires, password));
}
