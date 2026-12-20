import catalog from "../data/public-meal-cohort/catalog.json";
import type {
  PublicStudyData,
  PublicStudyReference,
} from "./public-meal-study-core";
export const PUBLIC_STUDY_CATALOG = catalog;
export type PublicStudyPacket =
  | {
      status: "available";
      study: PublicStudyData;
      reference: PublicStudyReference;
    }
  | { status: "unassessed"; source: PublicStudyData["source"]; reason: string };
const loaders: Record<string, () => Promise<unknown>> = {
  "001": () => import("../data/public-meal-cohort/001.json"),
  "002": () => import("../data/public-meal-cohort/002.json"),
  "003": () => import("../data/public-meal-cohort/003.json"),
  "004": () => import("../data/public-meal-cohort/004.json"),
  "005": () => import("../data/public-meal-cohort/005.json"),
  "006": () => import("../data/public-meal-cohort/006.json"),
  "007": () => import("../data/public-meal-cohort/007.json"),
  "008": () => import("../data/public-meal-cohort/008.json"),
  "009": () => import("../data/public-meal-cohort/009.json"),
  "010": () => import("../data/public-meal-cohort/010.json"),
  "011": () => import("../data/public-meal-cohort/011.json"),
  "012": () => import("../data/public-meal-cohort/012.json"),
  "013": () => import("../data/public-meal-cohort/013.json"),
  "014": () => import("../data/public-meal-cohort/014.json"),
  "015": () => import("../data/public-meal-cohort/015.json"),
  "016": () => import("../data/public-meal-cohort/016.json"),
};
export async function loadPublicStudyParticipant(
  id: string,
): Promise<PublicStudyPacket> {
  const loader = Object.prototype.hasOwnProperty.call(loaders, id)
    ? loaders[id]
    : undefined;
  if (!loader) throw Error("Unknown public participant.");
  const module = (await loader()) as { default: PublicStudyPacket };
  const packet = module.default;
  const participant =
    packet.status === "available"
      ? packet.study.source.participant
      : packet.source.participant;
  if (participant !== id) throw Error("Public source participant mismatch.");
  return packet;
}
