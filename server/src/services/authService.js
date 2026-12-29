import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { config } from "../config/env.js";
import { ConflictError, HttpError } from "../utils/errors.js";
import { validateLoginInput, validateRegisterInput } from "../utils/validation.js";

// Authentication: bcrypt-hashed passwords (bcryptjs, pure JS — no native
// build step) and role-based access ("admin" / "staff").
//
// Users live in memory ONLY, even when bookings persist in MongoDB: the
// seeded demo accounts below are re-created (and re-hashed) on every start,
// and self-registered accounts reset on restart / serverless cold start.
// That is a deliberate demo limitation, documented in the README — a
// production build moves users into the database alongside bookings.
const BCRYPT_ROUNDS = 10;

// Compared against when the email is unknown, so login timing does not
// reveal whether an account exists.
const DUMMY_HASH = bcrypt.hashSync("slotdesk-dummy-password", BCRYPT_ROUNDS);

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}

export class AuthService {
  constructor({ seedDemoAccounts = config.seedDemoAccounts } = {}) {
    this.users = new Map(); // id -> user record (passwordHash, never plaintext)
    this.byEmail = new Map(); // lowercased email -> id
    if (seedDemoAccounts) this.#seedDemoAccounts();
  }

  // Labelled demo accounts so the diary can be explored without setup.
  // Credentials are overridable via DEMO_ADMIN_* / DEMO_STAFF_* env vars and
  // seeding can be disabled with SEED_DEMO_ACCOUNTS=false.
  #seedDemoAccounts() {
    this.#insert({
      name: "Demo Admin",
      email: config.demoAdminEmail,
      password: config.demoAdminPassword,
      role: "admin",
      demo: true,
    });
    this.#insert({
      name: "Demo Staff",
      email: config.demoStaffEmail,
      password: config.demoStaffPassword,
      role: "staff",
      demo: true,
    });
  }

  #insert({ name, email, password, role, demo = false }) {
    const timestamp = new Date().toISOString();
    const user = {
      id: randomUUID(),
      name,
      email: email.trim().toLowerCase(),
      passwordHash: bcrypt.hashSync(password, BCRYPT_ROUNDS),
      role,
      demo,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.users.set(user.id, user);
    this.byEmail.set(user.email, user.id);
    return user;
  }

  getById(id) {
    return this.users.get(id) || null;
  }

  getByEmail(email) {
    const id = this.byEmail.get(String(email || "").trim().toLowerCase());
    return id ? this.users.get(id) : null;
  }

  // Public self-registration always creates a staff account; only a
  // signed-in admin may create another admin. `actor` is the authenticated
  // user making the request, if any.
  async register(input, actor = null) {
    const data = validateRegisterInput(input);
    if (data.role === "admin" && actor?.role !== "admin") {
      throw new HttpError(403, "Only an admin can create an admin account.");
    }
    if (!actor && !config.allowPublicRegistration) {
      throw new HttpError(403, "Public registration is disabled. Ask an admin to create your account.");
    }
    if (this.getByEmail(data.email)) {
      throw new ConflictError("An account with that email already exists.");
    }
    const user = this.#insert({
      name: data.name,
      email: data.email,
      password: data.password,
      role: actor?.role === "admin" ? data.role : "staff",
    });
    return publicUser(user);
  }

  async login(input) {
    const { email, password } = validateLoginInput(input);
    const user = this.getByEmail(email);
    const matches = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
    if (!user || !matches) {
      throw new HttpError(401, "Invalid email or password.");
    }
    return publicUser(user);
  }
}
