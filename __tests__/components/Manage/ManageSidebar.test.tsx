import { render, screen } from "@testing-library/react";
import { ManageSidebar } from "@/components/Manage/ManageSidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { usePermissionContext } from "@/src/core/rbac/context/permission-context";
import { ReviewerType, Role } from "@/src/core/rbac/types";
import type { Community } from "@/types/v2/community";

vi.mock("next/navigation", () => ({
  usePathname: () => "/community/filecoin/manage/action-items",
  useRouter: () => ({ push: vi.fn() }),
  useParams: () => ({ communityId: "filecoin" }),
}));
vi.mock("@/src/core/rbac/context/permission-context", () => ({ usePermissionContext: vi.fn() }));
vi.mock("@/hooks/useFundingPlatform", () => ({ useFundingPrograms: () => ({ programs: [] }) }));
vi.mock("@/hooks/useDashboardAdmin", () => ({ useDashboardAdmin: () => ({ communities: [] }) }));
vi.mock("@/utilities/whitelabel-context", () => ({
  useWhitelabel: () => ({ isWhitelabel: false }),
}));

const community = { details: { slug: "filecoin", name: "Filecoin" } } as unknown as Community;

function renderAs(role: { isCommunityAdmin: boolean; reviewerTypes: ReviewerType[] }) {
  vi.mocked(usePermissionContext).mockReturnValue({
    roles: { primaryRole: role.isCommunityAdmin ? Role.COMMUNITY_ADMIN : Role.PROGRAM_REVIEWER },
    isLoading: false,
    isCommunityAdmin: role.isCommunityAdmin,
    isProgramAdmin: false,
    isRegistryAdmin: false,
    isReviewer: role.reviewerTypes.length > 0,
    isReviewerType: (type: ReviewerType) => role.reviewerTypes.includes(type),
  } as unknown as ReturnType<typeof usePermissionContext>);
  return render(
    <SidebarProvider>
      <ManageSidebar communityId="filecoin" community={community} />
    </SidebarProvider>
  );
}

describe("ManageSidebar Overview link", () => {
  it("is hidden for a reviewer who is not a Community Admin", () => {
    renderAs({ isCommunityAdmin: false, reviewerTypes: [ReviewerType.MILESTONE] });

    expect(screen.queryByRole("link", { name: "Overview" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Action Items" })).toBeInTheDocument();
  });

  it("stays for a Community Admin who is also a reviewer", () => {
    renderAs({ isCommunityAdmin: true, reviewerTypes: [ReviewerType.PROGRAM] });

    expect(screen.getByRole("link", { name: "Overview" })).toBeInTheDocument();
  });
});
