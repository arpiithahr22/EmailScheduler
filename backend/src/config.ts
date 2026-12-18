import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 5000),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  defaultHourlyLimit: Number(process.env.HOURLY_LIMIT ?? 100),
  workerConcurrency: Number(process.env.WORKER_CONCURRENCY ?? 5),
  googleClientId: process.env.GOOGLE_CLIENT_ID || undefined,
};
