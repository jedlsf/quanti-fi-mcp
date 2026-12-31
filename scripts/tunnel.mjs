#!/usr/bin/env node

import { copyFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV_FILE = path.join(ROOT, ".env.tunnel");
const ENV_TEMPLATE = path.join(ROOT, ".env.tunnel.example");

/**
 * Parse a small, deliberately non-expanding dotenv file.
 *
 * Supports KEY=value, export KEY=value, single/double quoted values,
 * blank lines, and comments. Variable interpolation and command execution
 * are intentionally not supported.
 *
 * @param {string} source Dotenv file content.
 * @param {string} [sourceName] File label used in validation errors.
 * @returns {Record<string, string>} Parsed key/value pairs.
 */
export function parseEnvFile(source, sourceName = ".env.tunnel") {
  /** @type {Record<string, string>} */
  const values = Object.create(null);
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/u);

  for (let index = 0; index < lines.length; index += 1) {
    const original = lines[index] ?? "";
    const line = original.trim();

    if (line === "" || line.startsWith("#")) {
      continue;
    }

    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/u.exec(line);
    if (!match) {
      throw new Error(`${sourceName}:${index + 1}: expected KEY=value.`);
    }

    const key = match[1];
    const rawValue = match[2] ?? "";

    if (Object.hasOwn(values, key)) {
      throw new Error(`${sourceName}:${index + 1}: duplicate key "${key}".`);
    }

    let value = rawValue.trim();

    if (value.startsWith('"') || value.startsWith("'")) {
      const quote = value[0];
      let closingIndex = -1;

      for (let cursor = 1; cursor < value.length; cursor += 1) {
        if (value[cursor] !== quote) {
          continue;
        }

        let backslashes = 0;
        for (let previous = cursor - 1; previous >= 0 && value[previous] === "\\"; previous -= 1) {
          backslashes += 1;
        }

        if (backslashes % 2 === 0) {
          closingIndex = cursor;
          break;
        }
      }

      if (closingIndex < 0) {
        throw new Error(`${sourceName}:${index + 1}: unterminated quoted value.`);
      }

      const trailing = value.slice(closingIndex + 1).trim();
      if (trailing !== "" && !trailing.startsWith("#")) {
        throw new Error(`${sourceName}:${index + 1}: unexpected text after quoted value.`);
      }

      value = value.slice(1, closingIndex);
      if (quote === '"') {
        value = value.replace(/\\(["\\])/gu, "$1");
      }
    } else {
      value = value.replace(/\s+#.*$/u, "").trim();
    }

    values[key] = value;
  }

  return values;
}

function usage() {
  console.log(`QuantiFi Secure MCP Tunnel

Usage:
  npm run tunnel:configure   Copy .env.tunnel.example to .env.tunnel
  npm run tunnel:doctor      Build, regenerate the profile, and validate it
  npm run tunnel:start       Build QuantiFi, configure, validate, and run the tunnel

The tunnel runs in the foreground. Press Ctrl+C in the same terminal to stop it.
`);
}

function configure() {
  if (existsSync(ENV_FILE)) {
    console.log(`.env.tunnel already exists; leaving it unchanged: ${ENV_FILE}`);
    console.log("Edit that file locally, then run npm run tunnel:start.");
    return 0;
  }

  if (!existsSync(ENV_TEMPLATE)) {
    throw new Error("Missing .env.tunnel.example template.");
  }

  copyFileSync(ENV_TEMPLATE, ENV_FILE);
  console.log(`Created ${ENV_FILE}`);
  console.log("Edit the tunnel ID, runtime API key, and tunnel-client executable path before starting.");
  console.log("The .env.tunnel file is ignored by Git and must never be committed.");
  return 0;
}

function loadSettings() {
  if (!existsSync(ENV_FILE)) {
    throw new Error("Missing .env.tunnel. Run npm run tunnel:configure, edit the copied file, and try again.");
  }

  const fromFile = parseEnvFile(readFileSync(ENV_FILE, "utf8"));
  const get = (key, fallback = "") => {
    const inherited = process.env[key];
    if (typeof inherited === "string" && inherited.trim() !== "") {
      return inherited.trim();
    }

    const configured = fromFile[key];
    return typeof configured === "string" && configured.trim() !== ""
      ? configured.trim()
      : fallback;
  };

  const profile = get("TUNNEL_CLIENT_PROFILE", "quanti-fi");
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u.test(profile)) {
    throw new Error("TUNNEL_CLIENT_PROFILE must be 1–64 letters, numbers, dots, underscores, or hyphens.");
  }

  const settings = {
    tunnelClientPath: get("TUNNEL_CLIENT_PATH", "tunnel-client"),
    tunnelId: get("CONTROL_PLANE_TUNNEL_ID"),
    organizationId: get("CONTROL_PLANE_ORGANIZATION_ID"),
    apiKey: get("CONTROL_PLANE_API_KEY"),
    profile,
    sample: get("TUNNEL_CLIENT_SAMPLE", "sample_mcp_stdio_local"),
    profileDir: get("TUNNEL_CLIENT_PROFILE_DIR"),
    mcpCommand: get("QUANTIFI_MCP_COMMAND", "node dist/main.js"),
  };

  if (!settings.tunnelId) {
    throw new Error("CONTROL_PLANE_TUNNEL_ID is missing from .env.tunnel.");
  }
  if (!settings.apiKey) {
    throw new Error("CONTROL_PLANE_API_KEY is missing from .env.tunnel. Use a runtime API key, not an admin key.");
  }
  if (/^(replace.?me|your.?|<.*>)$/iu.test(settings.tunnelId) || /^(replace.?me|your.?|<.*>)$/iu.test(settings.apiKey)) {
    throw new Error("Replace the placeholder tunnel ID/API key in .env.tunnel with real values.");
  }
  if (!settings.mcpCommand) {
    throw new Error("QUANTIFI_MCP_COMMAND must not be empty.");
  }

  const executable = settings.tunnelClientPath;
  const executableLooksLikePath = path.isAbsolute(executable) || executable.includes("/") || executable.includes("\\");
  settings.executable = executableLooksLikePath ? path.resolve(ROOT, executable) : executable;
  if (executableLooksLikePath && !existsSync(settings.executable)) {
    throw new Error(`TUNNEL_CLIENT_PATH does not exist: ${settings.executable}`);
  }

  if (settings.profileDir) {
    settings.profileDir = path.resolve(ROOT, settings.profileDir);
  }

  settings.childEnv = {
    ...process.env,
    CONTROL_PLANE_API_KEY: settings.apiKey,
    CONTROL_PLANE_TUNNEL_ID: settings.tunnelId,
  };
  if (settings.organizationId) {
    settings.childEnv.CONTROL_PLANE_ORGANIZATION_ID = settings.organizationId;
  }
  if (settings.profileDir) {
    settings.childEnv.TUNNEL_CLIENT_PROFILE_DIR = settings.profileDir;
  }

  return settings;
}

function runProcess(executable, args, env = process.env) {
  const result = spawnSync(executable, args, {
    cwd: ROOT,
    env,
    stdio: "inherit",
    windowsHide: true,
  });

  if (result.error) {
    throw new Error(`Unable to run ${path.basename(executable)}: ${result.error.message}`);
  }

  if (result.signal) {
    return 130;
  }

  return result.status ?? 1;
}

function runNpmScript(scriptName) {
  const npmCli = process.env.npm_execpath;

  if (npmCli) {
    return runProcess(process.execPath, [npmCli, "run", scriptName]);
  }

  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  const result = spawnSync(npmCommand, ["run", scriptName], {
    cwd: ROOT,
    env: process.env,
    stdio: "inherit",
    windowsHide: true,
    shell: process.platform === "win32",
  });

  if (result.error) {
    throw new Error(`Unable to run npm ${scriptName}: ${result.error.message}`);
  }

  return result.signal ? 130 : (result.status ?? 1);
}

function initializeProfile(settings) {
  const args = [
    "init",
    "--sample", settings.sample,
    "--profile", settings.profile,
    "--tunnel-id", settings.tunnelId,
    "--mcp-command", settings.mcpCommand,
    "--force",
  ];

  if (settings.profileDir) {
    args.push("--profile-dir", settings.profileDir);
  }

  console.log(`\n[QuantiFi Tunnel] Regenerating profile "${settings.profile}" from .env.tunnel`);
  console.log("[QuantiFi Tunnel] Runtime credentials and organization context are supplied through the child process environment.");

  const status = runProcess(settings.executable, args, settings.childEnv);
  if (status !== 0) {
    throw new Error(`tunnel-client init failed with exit code ${status}.`);
  }
}

function runDoctor(settings) {
  console.log("\n[QuantiFi Tunnel] Validating tunnel and local MCP configuration...");
  const status = runProcess(
    settings.executable,
    ["doctor", "--profile", settings.profile, "--explain"],
    settings.childEnv,
  );

  if (status !== 0) {
    throw new Error(`tunnel-client doctor failed with exit code ${status}.`);
  }
}

function buildServer() {
  console.log("[QuantiFi Tunnel] Building QuantiFi MCP...");
  const buildStatus = runNpmScript("build");
  if (buildStatus !== 0) {
    throw new Error(`npm run build failed with exit code ${buildStatus}.`);
  }
}

function start(settings) {
  buildServer();
  initializeProfile(settings);
  runDoctor(settings);

  console.log("\n[QuantiFi Tunnel] Starting the Secure MCP Tunnel.");
  console.log("[QuantiFi Tunnel] Keep this terminal open. Press Ctrl+C here to stop.");
  const status = runProcess(settings.executable, ["run", "--profile", settings.profile], settings.childEnv);
  if (status !== 0) {
    throw new Error(`tunnel-client run exited with code ${status}.`);
  }

  return 0;
}

function doctor(settings) {
  buildServer();
  initializeProfile(settings);
  runDoctor(settings);
  console.log("\n[QuantiFi Tunnel] Doctor completed successfully. Start the tunnel with npm run tunnel:start.");
  return 0;
}

function main() {
  const command = process.argv[2];

  if (!command || command === "--help" || command === "-h") {
    usage();
    return 0;
  }

  if (command === "configure") {
    return configure();
  }

  if (command !== "start" && command !== "doctor") {
    usage();
    throw new Error(`Unknown command: ${command}`);
  }

  const settings = loadSettings();
  return command === "start" ? start(settings) : doctor(settings);
}

const invokedPath = process.argv[1]
  ? pathToFileURL(path.resolve(process.argv[1])).href
  : undefined;

if (invokedPath === import.meta.url) {
  try {
    process.exitCode = main();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected tunnel setup failure.";
    console.error(`\n[QuantiFi Tunnel] ${message}`);
    process.exitCode = 1;
  }
}
