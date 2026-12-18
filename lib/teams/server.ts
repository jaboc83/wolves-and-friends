// Server-only registry of per-team behavior hooks; never import from client code.
import type { TeamServerHooks } from "./server-types";
import { wolvesServer } from "./wolves/server";
import { wildServer } from "./wild/server";
import { vikingsServer } from "./vikings/server";
import { twinsServer } from "./twins/server";
import { loonsServer } from "./loons/server";
import { palaceServer } from "./palace/server";
import { discServer } from "./disc/server";
import { frostServer } from "./frost/server";

export const teamServerHooks: readonly TeamServerHooks[] = [
  wolvesServer,
  wildServer,
  vikingsServer,
  twinsServer,
  loonsServer,
  palaceServer,
  discServer,
  frostServer,
];

export const serverHooksFor = (team: string) =>
  teamServerHooks.find((hooks) => hooks.team === team);
