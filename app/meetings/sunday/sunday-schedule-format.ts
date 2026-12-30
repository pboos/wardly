import type { SundayMeeting } from "@/lib/sunday-meetings/types";
import { speakersOfMeeting } from "@/lib/sunday-meetings/slots";

export function speakerCount(meeting: SundayMeeting): number {
  return speakersOfMeeting(meeting.items).length;
}
