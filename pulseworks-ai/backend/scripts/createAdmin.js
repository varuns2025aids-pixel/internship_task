import "dotenv/config";
import { createInterface } from "node:readline/promises";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";
import { emailSchema, passwordSchema, userCreateSchema } from "../schemas.js";

function ask(question) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  return terminal.question(question).finally(() => terminal.close());
}

function askHidden(question) {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== "function") {
    return Promise.reject(new Error("Run admin setup in an interactive terminal."));
  }

  return new Promise((resolve, reject) => {
    const wasRaw = input.isRaw;
    let value = "";

    const cleanup = () => {
      input.off("data", onData);
      input.off("error", onError);
      input.setRawMode(wasRaw);
      input.pause();
      process.stdout.write("\n");
    };

    const onError = (error) => {
      cleanup();
      reject(error);
    };

    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === "\u0003") {
          cleanup();
          reject(new Error("Admin setup cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          resolve(value);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          const characters = Array.from(value);
          if (characters.length > 0) {
            characters.pop();
            value = characters.join("");
            process.stdout.write("\b \b");
          }
          continue;
        }
        if (character === "\u0015") {
          const length = Array.from(value).length;
          value = "";
          process.stdout.write("\b \b".repeat(length));
          continue;
        }
        if (character >= " ") {
          value += character;
          process.stdout.write("*");
        }
      }
    };

    process.stdout.write(question);
    input.setRawMode(true);
    input.setEncoding("utf8");
    input.resume();
    input.on("data", onData);
    input.once("error", onError);
  });
}

async function getPassword() {
  const password = passwordSchema.parse(await askHidden("Set account password: "));
  const confirmation = await askHidden("Confirm password: ");
  if (password !== confirmation) throw new Error("Passwords do not match.");
  return bcrypt.hash(password, 12);
}

async function createAdmin() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("Run admin setup in an interactive terminal.");
  }

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) throw new Error("Set MONGODB_URI or MONGO_URI in the backend .env file.");

  await mongoose.connect(mongoUri);
  if (await User.exists({ role: "admin" })) {
    throw new Error("An admin account already exists; use the protected user-management API to add another.");
  }

  const email = emailSchema.parse(await ask("Admin email: "));
  const user = await User.findOne({ email }).select("+passwordHash");

  let name;
  if (user) {
    console.log(`Found existing account: ${email}`);
  } else {
    name = userCreateSchema.parse({ name: await ask("Admin name: "), email }).name;
  }

  const confirmation = emailSchema.parse(await ask(`Type ${email} to confirm admin setup: `));
  if (confirmation !== email) throw new Error("Email confirmation did not match.");

  if (!user || !user.passwordHash) {
    const passwordHash = await getPassword();
    if (user) user.passwordHash = passwordHash;
    else {
      await User.create({ name, email, passwordHash, role: "admin" });
      console.log(`Created the initial admin account for ${email}.`);
      return;
    }
  }

  user.role = "admin";
  await user.save();
  console.log(`Promoted ${email} to admin.`);
}

try {
  await createAdmin();
} catch (error) {
  const message =
    error.name === "ZodError"
      ? error.issues.map((issue) => issue.message).join(", ")
      : error.message;
  console.error(`Admin setup failed: ${message}`);
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
