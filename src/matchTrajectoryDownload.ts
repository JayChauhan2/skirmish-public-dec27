import {
  matchTrajectoryFileName,
  type MatchTrajectoryFile,
} from "../server/match-trajectory";

/** Browser-only: write the finished match file to Downloads. */
export const downloadMatchTrajectory = (file: MatchTrajectoryFile) => {
  if (typeof document === "undefined") return;
  const blob = new Blob([JSON.stringify(file, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = matchTrajectoryFileName(file);
  link.click();
  URL.revokeObjectURL(url);
};
