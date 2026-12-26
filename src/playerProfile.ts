/**
 * Playtester identity — username + kingdom name.
 * Stored per minted player id (campaign-player under a shared ?t= link).
 * Optional Supabase upsert when configured.
 */

import { playtestTesterId } from "./playtestLedger";

export type PlayerProfile = {
  username: string;
  kingdomName: string;
  /** Wins this session — shown as standing, not a fake CoC “level”. */
  victories: number;
};

const storageKey = () => `skirmish-player-profile-v1:${playtestTesterId()}`;

const isLocalEnvironment = () =>
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.endsWith(".localhost") ||
    window.location.protocol === "file:");

const DEFAULT_PROFILE: PlayerProfile = {
  username: "Soverin",
  kingdomName: "Crownlands",
  victories: 0,
};

export const hasPlayerProfile = (): boolean => {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return Boolean(parsed.username && parsed.username.trim() && parsed.kingdomName && parsed.kingdomName.trim());
  } catch {
    return false;
  }
};

export const readPlayerProfile = (): PlayerProfile => {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    let username = String(parsed.username ?? "").trim().slice(0, 24);
    if (!username || username === "Sovereign") {
      username = username === "Sovereign" ? "Soverin" : DEFAULT_PROFILE.username;
    }
    let kingdomName = String(parsed.kingdomName ?? "").trim().slice(0, 32);
    if (!kingdomName) {
      kingdomName = DEFAULT_PROFILE.kingdomName;
    }
    return {
      username,
      kingdomName,
      victories: Math.max(0, Number(parsed.victories) || 0),
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
};

export const savePlayerProfile = (
  input: Pick<PlayerProfile, "username" | "kingdomName">,
): PlayerProfile => {
  const next: PlayerProfile = {
    ...readPlayerProfile(),
    username: input.username.trim().slice(0, 24),
    kingdomName: input.kingdomName.trim().slice(0, 32),
  };
  try {
    localStorage.setItem(storageKey(), JSON.stringify(next));
  } catch {
    // private mode
  }
  void flushProfileToSupabase(next);
  return next;
};

export const recordPlayerVictory = (): PlayerProfile => {
  const next = { ...readPlayerProfile(), victories: readPlayerProfile().victories + 1 };
  try {
    localStorage.setItem(storageKey(), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
};

const flushProfileToSupabase = async (profile: PlayerProfile) => {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, "");
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key || !profile.username) return;
  try {
    await fetch(`${url}/rest/v1/player_profiles`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        username: profile.username,
        kingdom_name: profile.kingdomName,
        victories: profile.victories,
        updated_at: new Date().toISOString(),
      }),
      keepalive: true,
    });
  } catch {
    // offline — local save still holds
  }
};
