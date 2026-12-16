import fixtures from "@/data/seed.json";

export interface ImpactSummary {
  meals: number;
  donors: number;
  receivers: number;
  avgWeightKg: number;
}

/**
 * Placeholder counters. Section 14.9 aggregates real impact per city, country
 * and globally in phase 2; until those tables exist the numbers come from the
 * fixture file rather than from a constant inside a screen.
 */
export function loadImpact(): ImpactSummary {
  return fixtures.impact as unknown as ImpactSummary;
}
