// Session bridge so the THREE.js map builder can ask whether a station skin
// is unlocked without importing React state. KingdomHome pushes the economy's
// stationsUnlocked list here on every change.

let unlocked = new Set<string>(["station1"]);

export const setUnlockedStations = (ids: readonly string[]) => {
  unlocked = new Set(ids);
};

export const isStationUnlocked = (id: string) => unlocked.has(id);

export const readUnlockedStations = () => [...unlocked];
