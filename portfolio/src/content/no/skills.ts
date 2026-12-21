// Norwegian twin of ../skills. Levels come from the English list; only the
// labels that are not product names change.
import { skills as enSkills } from "../skills";

const LABELS: Record<string, string> = {
  Containerization: "Containerisering",
  "Network administration": "Nettverksadministrasjon",
  "Database management": "Databaseadministrasjon",
  "Team leadership": "Teamledelse",
};

export const skills: typeof enSkills = enSkills.map((s) => ({
  ...s,
  label: LABELS[s.label] ?? s.label,
}));
