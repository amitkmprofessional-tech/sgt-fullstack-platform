const { StringDecoder } = require("node:string_decoder");
const { hashPassword, validatePassword } = require("../src/lib/password");

class SetupError extends Error {}

function validateCredentials(email, password, confirmation) {
  const normalized = email.trim().toLowerCase();
  const [local, domain] = normalized.split("@");
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (
    normalized.length > 254 ||
    local.length > 64 ||
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[^@]+$/.test(normalized) ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..") ||
    !domain.includes(".") ||
    !domain.split(".").every((part) => label.test(part))
  ) {
    throw new SetupError("Enter a valid email address.");
  }
  try {
    validatePassword(password);
  } catch (error) {
    throw new SetupError(error.message);
  }
  if (password !== confirmation)
    throw new SetupError("Passwords do not match.");
  return normalized;
}

async function ensureEmpty(db) {
  if (await db.admin.findFirst({ select: { id: true } })) {
    throw new SetupError("An administrator already exists. Setup stopped.");
  }
}

async function createFirstAdmin(db, prompt) {
  await ensureEmpty(db);
  const { email, password, confirmation } = await prompt();
  const normalized = validateCredentials(email, password, confirmation);
  const passwordHash = await hashPassword(password);

  // Serialize the final check and insert, even for two different email addresses.
  await db.$transaction(
    async (tx) => {
      await tx.$executeRaw`LOCK TABLE "Admin" IN SHARE ROW EXCLUSIVE MODE`;
      await ensureEmpty(tx);
      await tx.admin.create({
        data: { email: normalized, passwordHash },
        select: { id: true, email: true, createdAt: true },
      });
    },
    { isolationLevel: "ReadCommitted" },
  );
}

async function promptCredentials(
  input = process.stdin,
  output = process.stdout,
) {
  if (!input.isTTY || !output.isTTY || typeof input.setRawMode !== "function") {
    throw new SetupError("Run setup in an interactive terminal.");
  }

  const wasRaw = Boolean(input.isRaw);
  const wasRunning = input.readableFlowing === true;
  const decoder = new StringDecoder("utf8");
  const prompts = [
    "Administrator email: ",
    "\r\nPassword: ",
    "\r\nConfirm password: ",
    "\r\n",
  ];
  const lines = [];
  let current = [];
  let lastCR = false;
  let stopped = false;

  return new Promise((resolve, reject) => {
    let pendingWrites = 0;

    // Cancellation can precede an outstanding write's error by several ticks.
    // Keep the error listener until Node has reported the last write result.
    function detachOutputIfIdle() {
      if (stopped && pendingWrites === 0) output.off("error", fail);
    }

    function write(text, final = false) {
      pendingWrites++;
      try {
        output.write(text, (error) => {
          pendingWrites--;
          if (error) fail();
          else if (final) finish();
          if (stopped && pendingWrites === 0) setImmediate(detachOutputIfIdle);
        });
      } catch {
        pendingWrites--;
        fail();
      }
    }

    function finish(error) {
      if (stopped) return;
      stopped = true;
      input.off("data", onData);
      input.off("end", cancel);
      input.off("close", cancel);
      output.off("close", fail);
      try {
        input.setRawMode(wasRaw);
      } catch {
        error = new SetupError("Could not restore terminal mode.");
      }
      try {
        if (wasRunning) input.resume();
        else input.pause();
      } catch {
        error = new SetupError("Could not restore terminal input.");
      }
      // A failed write callback can be followed by an error event on the next tick.
      setImmediate(() => {
        input.off("error", fail);
        detachOutputIfIdle();
        if (error) reject(error);
        else
          resolve({
            email: lines[0],
            password: lines[1],
            confirmation: lines[2],
          });
      });
    }
    function cancel() {
      finish(new SetupError("Setup cancelled."));
    }
    function fail() {
      finish(new SetupError("Terminal input or output failed."));
    }

    function onData(chunk) {
      try {
        const text = typeof chunk === "string" ? chunk : decoder.write(chunk);
        for (const char of text) {
          if (stopped || lines.length === 3) return;
          const skip = lastCR && char === "\n";
          lastCR = char === "\r";
          if (skip) continue;
          if (char === "\x03" || char === "\x04") return cancel();
          if (char === "\r" || char === "\n") {
            // Advance before consuming the next character, even within one paste.
            lines.push(current.join(""));
            current = [];
            if (lines.length === 3) {
              write(prompts[3], true);
              return;
            }
            write(prompts[lines.length]);
          } else if (char === "\x7f" || char === "\b") {
            if (current.length) {
              current.pop();
              if (!lines.length) write("\b \b");
            }
          } else if (char >= " " || (char === "\t" && lines.length)) {
            current.push(char);
            if (!lines.length) write(char);
          }
        }
      } catch {
        fail();
      }
    }

    input.on("error", fail);
    output.on("error", fail);
    input.on("end", cancel);
    input.on("close", cancel);
    output.on("close", fail);
    try {
      if (input.destroyed || input.readableEnded || output.destroyed)
        return fail();
      input.setRawMode(true);
      write(prompts[0]);
      if (stopped) return;
      input.on("data", onData);
      input.resume();
    } catch {
      fail();
    }
  });
}

async function runSetup(prisma, prompt = promptCredentials) {
  let created = false;
  try {
    await createFirstAdmin(prisma, prompt);
    created = true;
  } finally {
    try {
      await prisma.$disconnect();
    } catch {
      if (created) {
        throw new SetupError(
          "Administrator created successfully, but database disconnection failed.",
        );
      }
      // Preserve the original failure when setup and cleanup both failed.
    }
  }
}

async function main() {
  require("dotenv").config({ quiet: true });
  await runSetup(require("../src/lib/prisma"));
  console.log("Administrator created successfully.");
}

if (require.main === module) {
  main().catch((error) => {
    console.error(
      error instanceof SetupError
        ? error.message
        : "Administrator setup failed. Check database configuration and connectivity.",
    );
    process.exitCode = 1;
  });
}

module.exports = {
  validateCredentials,
  createFirstAdmin,
  promptCredentials,
  runSetup,
};
