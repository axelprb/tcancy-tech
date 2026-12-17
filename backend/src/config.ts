import path from "node:path";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

// Cloudflare R2 is optional, but half a configuration is a mistake: stop instead of quietly using the local disk.
function r2Config() {
  const names = ["R2_ENDPOINT", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"];
  if (!names.some((name) => process.env[name])) return null;
  const [endpoint, accessKeyId, secretAccessKey, bucket] = names.map(required);
  return { endpoint, accessKeyId, secretAccessKey, bucket };
}

// Read once at startup, so a missing secret stops the server instead of failing on the first login.
export const config = {
  jwtSecret: required("JWT_SECRET"),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? "http://localhost:5173",
  // How many proxies sit in front of the API (Caddy + nginx = 2 in production). Needed to see the visitor's real IP.
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
  // Secure cookies need HTTPS; on http://localhost the browser would drop them.
  cookieSecure: process.env.NODE_ENV === "production",
  accessTokenTtl: "15m",
  refreshTokenDays: 7,
  passwordResetMinutes: 30,

  // Uploads are received in this folder first. Without R2 they also stay here, outside any public folder.
  uploadDir: path.resolve(process.env.UPLOAD_DIR ?? "uploads"),
  r2: r2Config(),
  fileLinkSeconds: 10 * 60,

  // No SMTP_HOST means emails are not sent but kept in memory (used by tests).
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 1025),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  mailFrom: process.env.MAIL_FROM ?? "TCancy <no-reply@tcancy.local>",
} as const;
