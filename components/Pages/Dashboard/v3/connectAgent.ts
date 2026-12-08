interface ConnectAgentRoles {
  rolesReady: boolean;
  isReviewerProgramsLoading: boolean;
  hasReviewerPrograms: boolean;
  isAdminLoading: boolean;
  adminCommunityCount: number;
}

export function shouldShowConnectAgent(roles: ConnectAgentRoles): boolean {
  if (!roles.rolesReady || roles.isReviewerProgramsLoading || roles.isAdminLoading) return false;
  return roles.hasReviewerPrograms || roles.adminCommunityCount > 0;
}
