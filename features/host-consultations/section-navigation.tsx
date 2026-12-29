import Link from "next/link";

import { ROOM_INTAKE_LIST_PATH } from "@/features/room-intakes/constants";

const sections = [
  { id: "consultations", href: "/host-consultations", label: "상담 신청" },
  { id: "room-intakes", href: ROOM_INTAKE_LIST_PATH, label: "간편 매물 접수" },
  { id: "karrot", href: "/host-consultations/karrot", label: "당근 상담" },
] as const;

export function HostConsultationSectionNavigation({
  activeSection,
}: {
  readonly activeSection: (typeof sections)[number]["id"];
}) {
  return (
    <nav
      aria-label="상담 접수 구분"
      className="flex flex-wrap gap-2 border-b border-line-subtle"
    >
      {sections.map(({ id, href, label }) => (
        <Link
          aria-current={activeSection === id ? "page" : undefined}
          className={[
            "admin-focus admin-interactive rounded-t-control border-b-2 px-3 py-2 text-body font-semibold",
            activeSection === id
              ? "border-brand text-brand"
              : "border-transparent text-ink-subtle hover:bg-surface-subtle hover:text-ink",
          ].join(" ")}
          href={href}
          key={id}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
