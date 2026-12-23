import {
  IconBabyCarriage,
  IconBuildingChurch,
  IconClipboardList,
  IconDroplet,
  IconFileCertificate,
  IconMessages,
  IconTag,
  IconUserPlus,
  IconWorld,
} from "@tabler/icons-react";
import { CallingIcon } from "./calling-icon";
import { PriesthoodKeyIcon } from "./priesthood-key-icon";
import { TempleRecommendIcon } from "./temple-recommend-icon";
import { YouthInterviewIcon } from "./youth-interview-icon";

const icons = new Map(Object.entries({
  todo: <IconClipboardList />,
  priesthood_aaronic: <PriesthoodKeyIcon mark="A" />,
  priesthood_aaronic_adult: <PriesthoodKeyIcon mark="A" />,
  priesthood_melchizedek: <PriesthoodKeyIcon mark="M" />,
  check_in: <IconMessages />,
  temple_endowment_living: <IconBuildingChurch />,
  temple_sealing_living: <IconBuildingChurch />,
  patriarchal_blessing_recommend: <IconFileCertificate />,
  child_baptism: <IconDroplet />,
  child_naming_blessing: <IconBabyCarriage />,
  member_welcome: <IconUserPlus />,
  missionary_recommendation: <IconWorld />,
  calling: <CallingIcon />,
  calling_release: <CallingIcon release />,
  temple_recommend: <TempleRecommendIcon />,
  temple_recommend_limited: <TempleRecommendIcon limited />,
  youth_interview: <YouthInterviewIcon />,
}));

export function TaskTypeIcon({ type }: { type: string }) {
  return (
    <span aria-hidden="true" className="inline-flex size-4 shrink-0 [&>svg]:size-full">
      {icons.get(type) ?? <IconTag />}
    </span>
  );
}
