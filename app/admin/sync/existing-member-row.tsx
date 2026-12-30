import { MemberSummary } from "./member-summary";
import type { ExistingMember } from "./sync-model";

export function ExistingMemberRow({ member }: { member: ExistingMember }) {
  return (
    <MemberSummary
      firstName={member.first_name}
      lastName={member.last_name}
      birthDate={member.birth_date}
      gender={member.gender}
    />
  );
}
