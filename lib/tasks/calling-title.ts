import { callingRole, type CallingDetails } from "./calling-details";

const quorumNames: Record<string, string> = {
  deacons: "Diakonskollegiums",
  teachers: "Lehrerkollegiums",
  priests: "Priesterkollegiums",
};

const quorumTitles: Record<string, string> = {
  president: "Präsident",
  first_counselor: "Erster Ratgeber in der Präsidentschaft",
  second_counselor: "Zweiter Ratgeber in der Präsidentschaft",
  secretary: "Sekretär",
  adviser: "Berater",
  specialist: "Spezialist",
  first_assistant: "Erster Assistent des Präsidenten",
  second_assistant: "Zweiter Assistent des Präsidenten",
  teacher: "Lehrer",
  ministering_secretary: "Betreuungssekretär",
};

const titles: Record<string, Record<string, string>> = {
  aaronic_priesthood_quorums: {
    adviser: "Berater der Kollegien des Aaronischen Priestertums",
    specialist: "Spezialist für die Kollegien des Aaronischen Priestertums",
  },
  relief_society: {
    president: "FHV-Präsidentin", first_counselor: "Erste Ratgeberin in der FHV-Präsidentschaft",
    second_counselor: "Zweite Ratgeberin in der FHV-Präsidentschaft", secretary: "FHV-Sekretärin",
    teacher: "FHV-Lehrerin",
  },
  primary: {
    president: "PV-Präsidentin", first_counselor: "Erste Ratgeberin in der PV-Präsidentschaft",
    second_counselor: "Zweite Ratgeberin in der PV-Präsidentschaft", secretary: "PV-Sekretärin",
    teacher: "Lehrkraft in der Primarvereinigung", music_leader: "Musikleitung in der Primarvereinigung",
    pianist: "Klavierbegleitung in der Primarvereinigung", nursery_leader: "Leitung der Kindergartenklasse",
    activity_leader: "Leitung der PV-Aktivitäten",
  },
  young_women: {
    president: "JD-Klassenpräsidentin", first_counselor: "Erste Ratgeberin in der JD-Klassenpräsidentschaft",
    second_counselor: "Zweite Ratgeberin in der JD-Klassenpräsidentschaft", secretary: "JD-Klassensekretärin",
    adult_president: "JD-Präsidentin", adult_first_counselor: "Erste Ratgeberin in der JD-Präsidentschaft",
    adult_second_counselor: "Zweite Ratgeberin in der JD-Präsidentschaft", adult_secretary: "JD-Sekretärin",
    adviser: "JD-Beraterin", specialist: "JD-Spezialistin",
  },
  sunday_school: {
    president: "Sonntagsschulpräsident", first_counselor: "Erster Ratgeber in der Sonntagsschulpräsidentschaft",
    second_counselor: "Zweiter Ratgeber in der Sonntagsschulpräsidentschaft", secretary: "Sonntagsschulsekretär",
    teacher: "Lehrkraft in der Sonntagsschule",
  },
  ward_missionaries: {
    mission_leader: "Gemeindemissionsleiter",
    missionary: "Gemeindemissionar",
  },
  temple_and_family_history: {
    leader: "Leiter für Tempel und Familiengeschichte in der Gemeinde",
    consultant: "Berater für Tempel und Familiengeschichte in der Gemeinde",
  },
  young_single_adult: { leader: "JAE-Gruppenleiter" },
  stake: {
    president: "Pfahlpräsident", first_counselor: "Erster Ratgeber in der Pfahlpräsidentschaft",
    second_counselor: "Zweiter Ratgeber in der Pfahlpräsidentschaft", clerk: "Pfahlsekretär",
    executive_secretary: "Pfahl-Führungssekretär", high_councilor: "Mitglied des Hohen Rates",
    patriarch: "Pfahlpatriarch",
  },
  bishopric: {
    bishop: "Bischof", first_counselor: "Erster Ratgeber in der Bischofschaft",
    second_counselor: "Zweiter Ratgeber in der Bischofschaft", ward_clerk: "Gemeindeschreiber",
    executive_secretary: "Gemeindeführungssekretär",
  },
};

export function suggestedCallingTitle(details: CallingDetails, language: "en" | "de"): string {
  const { organisation, role, quorum } = details;
  if (!role || role === "other") return "";
  if (details.ageGroup) {
    const label = suggestedCallingTitle({ ...details, ageGroup: undefined }, language);
    return label ? label + " (" + details.ageGroup + ")" : "";
  }
  if (language === "en") return callingRole(details)?.label ?? "";
  const name = quorum ? quorumNames[quorum] : organisation === "elders_quorum" ? "Ältestenkollegiums" : null;
  if (name && quorumTitles[role]) return `${quorumTitles[role]} des ${name}`;
  return titles[organisation]?.[role] ?? "";
}
