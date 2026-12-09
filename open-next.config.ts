import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental cache (R2/KV): the page is static and the API routes are dynamic,
// so there is nothing for ISR to cache yet.
export default defineCloudflareConfig({});
