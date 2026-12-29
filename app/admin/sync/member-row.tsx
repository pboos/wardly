import { MemberSummary } from "./member-summary";
import type { IncomingMember } from "./sync-model";

export function MemberRow({ member }: { member: IncomingMember }) {
  return (
    <MemberSummary
      firstName={member.firstName}
      lastName={member.lastName}
      birthDate={member.birthDate}
      gender={member.gender}
    />
  );
}
