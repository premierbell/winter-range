import "server-only";
import raw from "@/data/regions.json";

export type Region = {
  code: string; sido: string; name: string; full: string;
  stn: number; stnName: string; km: number; ht: number;
  lat: number; lng: number;
  alt: number | null; altName: string; altKm: number;
};
export const REGIONS = raw as Region[];
