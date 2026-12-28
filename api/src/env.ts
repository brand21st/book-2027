import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const inApi = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

// Importing this file loads api/.env, when there is one.
if (existsSync(inApi(".env"))) process.loadEnvFile(inApi(".env"));
