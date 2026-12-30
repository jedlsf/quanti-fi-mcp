import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { parseConfig } from "./config/env.js";
import {
  listenHttpServer,
  markHttpServerDraining,
} from "./server/transport/http.js";
import { startStdioServer } from "./server/transport/stdio.js";

/** Start the configured QuantiFi MCP transport. */
export async function main(): Promise<void> {
  const config = parseConfig();

  if (config.transport === "stdio") {
    await startStdioServer();
    return;
  }

  const server = await listenHttpServer(config);
  let shuttingDown = false;
  const shutdown = (): void => {
    if (shuttingDown) return;
    shuttingDown = true;

    // Fail readiness before closing the listener so new traffic can be withdrawn.
    markHttpServerDraining(server);

    // Cloud Run sends SIGTERM before its shutdown deadline. Drain active requests,
    // but close idle keep-alive sockets immediately and force-close after eight seconds.
    const forceCloseTimer = setTimeout(() => {
      server.closeAllConnections();
    }, 8_000);
    forceCloseTimer.unref();

    server.close((error) => {
      clearTimeout(forceCloseTimer);
      if (error !== undefined) process.exitCode = 1;
    });
    server.closeIdleConnections();
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

/** Run when this module is invoked as the package entrypoint. */
const entrypoint = process.argv[1];
if (entrypoint !== undefined && resolve(entrypoint) === fileURLToPath(import.meta.url)) {
  main().catch(() => {
    process.stderr.write("QuantiFi MCP could not start. Check the validated configuration and dependency installation.\n");
    process.exitCode = 1;
  });
}
