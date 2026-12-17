import path from "node:path";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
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

  // Uploaded files live on local disk, outside any public folder; they are only served through checked routes.
  uploadDir: path.resolve(process.env.UPLOAD_DIR ?? "uploads"),
  maxUploadBytes: 2 * 1024 * 1024,

  // No SMTP_HOST means emails are not sent but kept in memory (used by tests).
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 1025),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  mailFrom: process.env.MAIL_FROM ?? "TCancy <no-reply@tcancy.local>",
} as const;
