"use client";

import {
  CheckCircleIcon,
  ChevronLeftIcon,
  Cog6ToothIcon,
  CpuChipIcon,
  DocumentTextIcon,
  IdentificationIcon,
  PuzzlePieceIcon,
  UserGroupIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/solid";
import { Bell } from "lucide-react";
import { Button as UiButton } from "@/components/ui/button";
import { Link } from "@/src/components/navigation/Link";
import { PAGES } from "@/utilities/pages";
import { cn } from "@/utilities/tailwind";

export type SidebarTabKey =
  | "build"
  | "settings"
  | "post-approval"
  | "ai-config"
  | "reviewers"
  | "program-details"
  | "kyc-settings"
  | "notification-config";

interface SidebarSection {
  title: string;
  items: SidebarItem[];
}

interface SidebarItemBase {
  label: string;
  icon: React.ElementType;
  required?: boolean;
  description?: string;
}

interface SidebarTabItem extends SidebarItemBase {
  key: SidebarTabKey;
  href?: undefined;
}

/** Navigates to its own page instead of switching a tab in place. */
interface SidebarLinkItem extends SidebarItemBase {
  key: "integrations";
  href: (communityId: string, programId: string) => string;
}

type SidebarItem = SidebarTabItem | SidebarLinkItem;

// Module-level constant to avoid creating new Set on every render
const EMPTY_COMPLETED_STEPS = new Set<SidebarTabKey>();
const EMPTY_ATTENTION_STEPS = new Map<SidebarTabKey, string>();

const getSidebarSections = (
  kycEnabled: boolean,
  showNotificationConfig: boolean
): SidebarSection[] => [
  {
    title: "Setup",
    items: [
      {
        key: "program-details",
        label: "Program Details",
        icon: DocumentTextIcon,
        description: "Basic program information",
      },
      {
        key: "build",
        label: "Application Form",
        icon: WrenchScrewdriverIcon,
        required: true,
        description: "Build the application form",
      },
      {
        key: "post-approval",
        label: "Post-Approval Form",
        icon: CheckCircleIcon,
        description: "Form shown after approval",
      },
    ],
  },
  {
    title: "Team",
    items: [
      {
        key: "reviewers",
        label: "Reviewers",
        icon: UserGroupIcon,
        description: "Manage who reviews applications",
      },
    ],
  },
  {
    title: "Configuration",
    items: [
      {
        key: "settings",
        label: "Email & Privacy",
        icon: Cog6ToothIcon,
        description: "Email templates and privacy settings",
      },
      // Only show KYC settings if KYC is enabled for the community
      ...(kycEnabled
        ? [
            {
              key: "kyc-settings" as SidebarTabKey,
              label: "KYC/KYB Settings",
              icon: IdentificationIcon,
              description: "Program-specific verification URLs",
            },
          ]
        : []),
      // Notifications tab is read-only and inherits from the community config.
      // Only community admins / staff can see it; everyone else is gated out
      // (the backend also returns 403 for non-admins, but hiding the tab
      // avoids confusing dead-end UI).
      ...(showNotificationConfig
        ? [
            {
              key: "notification-config" as SidebarTabKey,
              label: "Notifications",
              icon: Bell,
              description: "View community notification settings (read-only)",
            },
          ]
        : []),
    ],
  },
  {
    title: "Advanced",
    items: [
      {
        key: "ai-config",
        label: "AI Evaluation",
        icon: CpuChipIcon,
        description: "Configure AI-powered evaluation",
      },
      {
        key: "integrations",
        label: "Integrations",
        icon: PuzzlePieceIcon,
        description: "External evaluation integrations",
        href: PAGES.MANAGE.FUNDING_PLATFORM.INTEGRATIONS,
      },
    ],
  },
];

interface SettingsSidebarProps {
  /** A tab key, or "integrations" when rendered on the standalone integrations page. */
  activeTab: SidebarTabKey | "integrations";
  onTabChange: (tab: SidebarTabKey) => void;
  communityId: string;
  programId: string;
  programTitle?: string;
  completedSteps?: Set<SidebarTabKey>;
  /** Steps with a problem the admin should fix, e.g. no reviewers. Shown in red. */
  attentionSteps?: Map<SidebarTabKey, string>;
  className?: string;
  kycEnabled?: boolean;
  /**
   * Whether to show the (read-only) Notifications tab. Should only be true
   * for community admins / staff — the underlying API also returns 403 for
   * non-admins, but hiding the tab keeps the sidebar honest.
   */
  showNotificationConfig?: boolean;
}

// A tab switches in place; an item with an href leaves the settings page.
function ItemSurface({
  href,
  onClick,
  className,
  children,
}: {
  href?: string;
  onClick: () => void;
  className: string;
  children: React.ReactNode;
}) {
  if (href) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <UiButton
      type="button"
      variant="ghost"
      onClick={onClick}
      className={cn("h-auto justify-start whitespace-normal font-normal", className)}
    >
      {children}
    </UiButton>
  );
}

export function SettingsSidebar({
  activeTab,
  onTabChange,
  communityId,
  programId,
  programTitle,
  completedSteps = EMPTY_COMPLETED_STEPS,
  attentionSteps = EMPTY_ATTENTION_STEPS,
  className,
  kycEnabled = false,
  showNotificationConfig = false,
}: SettingsSidebarProps) {
  const sections = getSidebarSections(kycEnabled, showNotificationConfig);

  return (
    <div
      className={cn(
        "w-64 flex-shrink-0 bg-gray-50 dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 sticky top-0 self-start min-h-screen overflow-visible",
        className
      )}
    >
      {/* Back button and program title */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <Link
          href={PAGES.MANAGE.FUNDING_PLATFORM.ROOT(communityId)}
          className="flex items-center text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors mb-3"
        >
          <ChevronLeftIcon className="w-4 h-4 mr-1" />
          Back to Programs
        </Link>
        {programTitle && (
          <h2 className="text-base font-semibold text-gray-900 dark:text-white truncate">
            {programTitle}
          </h2>
        )}
      </div>

      {/* Sidebar navigation sections */}
      <nav className="p-3 space-y-4">
        {sections.map((section) => (
          <div key={section.title}>
            <h3 className="px-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
              {section.title}
            </h3>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const isActive = activeTab === item.key;
                const isCompleted = item.href ? false : completedSteps.has(item.key);
                const attention = item.href ? undefined : attentionSteps.get(item.key);
                const Icon = item.icon;

                return (
                  <li key={item.key}>
                    <ItemSurface
                      href={item.href?.(communityId, programId)}
                      onClick={() => {
                        if (!item.href) onTabChange(item.key);
                      }}
                      className={cn(
                        "w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition-all",
                        isActive
                          ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                          : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                      )}
                    >
                      <span className="relative flex-shrink-0 mt-0.5">
                        <Icon
                          className={cn(
                            "w-5 h-5",
                            attention
                              ? "text-red-600 dark:text-red-400"
                              : isActive
                                ? "text-blue-600 dark:text-blue-400"
                                : isCompleted
                                  ? "text-green-600 dark:text-green-400"
                                  : "text-gray-400 dark:text-gray-500"
                          )}
                          aria-hidden="true"
                        />
                        {isCompleted && !isActive && (
                          <CheckCircleIcon className="absolute -bottom-1 -right-1 w-3 h-3 text-green-600 dark:text-green-400 bg-gray-50 dark:bg-gray-900 rounded-full" />
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "text-sm font-medium truncate",
                              isActive ? "text-blue-700 dark:text-blue-300" : ""
                            )}
                          >
                            {item.label}
                          </span>
                          {item.required && (
                            <span className="text-xs text-red-500 dark:text-red-400">*</span>
                          )}
                        </div>
                        {attention ? (
                          <p className="text-xs mt-0.5 truncate text-red-600 dark:text-red-400">
                            {attention}
                          </p>
                        ) : (
                          item.description && (
                            <p
                              className={cn(
                                "text-xs mt-0.5 truncate",
                                isActive
                                  ? "text-blue-600/70 dark:text-blue-400/70"
                                  : "text-gray-500 dark:text-gray-400"
                              )}
                            >
                              {item.description}
                            </p>
                          )
                        )}
                      </div>
                    </ItemSurface>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Required fields note */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700 mt-auto">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          <span className="text-red-500">*</span> Required to enable program
        </p>
      </div>
    </div>
  );
}

export { getSidebarSections };
export type { SidebarSection, SidebarItem };
