/** Message key under the `nav` namespace, translated where the item is rendered. */
export type NavigationLabelKey = `nav.${string}`;

export type NavigationLink = {
  readonly kind: "link";
  readonly labelKey: NavigationLabelKey;
  readonly href: string;
};

type NavigationGroup = {
  readonly kind: "group";
  readonly labelKey: NavigationLabelKey;
  readonly match: string;
  readonly items: readonly NavigationLink[];
};

export type NavigationItem = NavigationLink | NavigationGroup;

export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  { kind: "link", labelKey: "nav.members", href: "/members" },
  { kind: "link", labelKey: "nav.callings", href: "/callings" },
  { kind: "link", labelKey: "nav.tasks", href: "/tasks" },
  {
    kind: "group",
    labelKey: "nav.meetings",
    match: "/meetings",
    items: [
      { kind: "link", labelKey: "nav.sunday", href: "/meetings/sunday" },
      { kind: "link", labelKey: "nav.bishopric", href: "/meetings/bishopric" },
      { kind: "link", labelKey: "nav.wardCouncil", href: "/meetings/ward-council" },
    ],
  },
  {
    kind: "group",
    labelKey: "nav.admin",
    match: "/admin",
    items: [
      { kind: "link", labelKey: "nav.users", href: "/admin/users" },
      { kind: "link", labelKey: "nav.wardSettings", href: "/admin/ward" },
      { kind: "link", labelKey: "nav.backup", href: "/admin/backup" },
      { kind: "link", labelKey: "nav.sync", href: "/admin/sync" },
    ],
  },
];

export function getNavigationCurrent({
  pathname,
  path,
}: {
  pathname: string;
  path: string;
}): "page" | "location" | undefined {
  if (pathname === path) return "page";
  if (path !== "/" && pathname.startsWith(path + "/")) return "location";
  return undefined;
}
