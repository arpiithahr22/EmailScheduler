
import "dotenv/config";
import Redis from "ioredis";

const redis = new Redis({
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT),
  username: process.env.REDIS_USERNAME,
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: null,
});

redis.on("ready", () => {
  console.log("Redis authenticated and ready!");
});

redis.on("error", (err) => {
  console.error("Redis error:", err.message);
});

export default redis;
