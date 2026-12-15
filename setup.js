import { cpSync } from "node:fs";
cpSync("node_modules/ara3d-data/assets", "public/assets", { recursive: true });
