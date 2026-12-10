import { spawnSync } from "node:child_process";
import { createPrivateKey } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";

const project = "prisma-api/dotnet/PrismaApi.Api";

const requiredSecrets = [
  {
    key: "AzureAd:ClientSecret",
    impact: "The API can start, but every request will fail with a 500.",
  },
  {
    key: "GitHubApi:PrivateKeyBase64",
    impact: "Sending feedback as a GitHub issue will fail.",
    prompt: "Path to the GitHub App private key .pem file (blank to skip): ",
    toValue: (path) => {
      if (!existsSync(path)) {
        throw new Error(`No file at ${path}.`);
      }
      const pem = readFileSync(path);
      try {
        createPrivateKey(pem);
      } catch {
        throw new Error(`${path} is not a PEM private key.`);
      }
      return pem.toString("base64");
    },
  },
];

const listSecrets = () => {
  const result = spawnSync(
    "dotnet",
    ["user-secrets", "list", "--project", project, "--json"],
    { encoding: "utf8" },
  );

  if (result.error) {
    console.error(`Unable to inspect API user secrets: ${result.error.message}`);
    process.exit(1);
  }

  if (result.status !== 0) {
    console.error(result.stderr.trim() || "Unable to inspect API user secrets.");
    process.exit(result.status ?? 1);
  }

  const wrappedJson = result.stdout.match(/\/\/BEGIN\s*([\s\S]*?)\s*\/\/END/);

  try {
    return JSON.parse(wrappedJson?.[1] ?? "{}");
  } catch {
    console.error("Secret Manager returned an unexpected response.");
    process.exit(1);
  }
};

const setSecret = (key, value) => {
  const result = spawnSync(
    "dotnet",
    ["user-secrets", "set", key, value, "--project", project],
    { encoding: "utf8" },
  );

  if (result.status !== 0) {
    console.error(result.stderr.trim() || `Unable to set ${key}.`);
    return false;
  }

  console.log(`Set ${key}.`);
  return true;
};

const isMissing = (secrets, key) =>
  typeof secrets[key] !== "string" || secrets[key].trim() === "";

const secrets = listSecrets();
let missing = requiredSecrets.filter(({ key }) => isMissing(secrets, key));

if (missing.length > 0 && process.stdin.isTTY) {
  const promptable = missing.filter(({ prompt }) => prompt);
  if (promptable.length > 0) {
    const readline = createInterface({ input: process.stdin, output: process.stdout });
    for (const secret of promptable) {
      const input = (await readline.question(secret.prompt)).trim();
      if (!input) {
        continue;
      }
      let value;
      try {
        value = secret.toValue(input);
      } catch (error) {
        console.warn(`Not setting ${secret.key}: ${error.message}`);
        continue;
      }
      if (setSecret(secret.key, value)) {
        missing = missing.filter(({ key }) => key !== secret.key);
      }
    }
    readline.close();
  }
}

if (missing.length === 0) {
  console.log("API secrets are configured.");
  process.exit(0);
}

for (const { key, impact } of missing) {
  console.warn(`Missing API user secret: ${key}. ${impact}`);
}
console.warn(
  "Set them as described in prisma-api/README.md (.NET user secrets).",
);
