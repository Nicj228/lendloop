/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as automation_delivery from "../automation/delivery.js";
import type * as automation_http from "../automation/http.js";
import type * as automation_outbox from "../automation/outbox.js";
import type * as automation_receipts from "../automation/receipts.js";
import type * as crons from "../crons.js";
import type * as http from "../http.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_availability from "../lib/availability.js";
import type * as lib_catalog from "../lib/catalog.js";
import type * as lib_dates from "../lib/dates.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_listings from "../lib/listings.js";
import type * as lib_loanView from "../lib/loanView.js";
import type * as lib_period from "../lib/period.js";
import type * as lib_signature from "../lib/signature.js";
import type * as lib_text from "../lib/text.js";
import type * as loans from "../loans.js";
import type * as seed from "../seed.js";
import type * as tools from "../tools.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  "automation/delivery": typeof automation_delivery;
  "automation/http": typeof automation_http;
  "automation/outbox": typeof automation_outbox;
  "automation/receipts": typeof automation_receipts;
  crons: typeof crons;
  http: typeof http;
  "lib/access": typeof lib_access;
  "lib/availability": typeof lib_availability;
  "lib/catalog": typeof lib_catalog;
  "lib/dates": typeof lib_dates;
  "lib/errors": typeof lib_errors;
  "lib/listings": typeof lib_listings;
  "lib/loanView": typeof lib_loanView;
  "lib/period": typeof lib_period;
  "lib/signature": typeof lib_signature;
  "lib/text": typeof lib_text;
  loans: typeof loans;
  seed: typeof seed;
  tools: typeof tools;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
