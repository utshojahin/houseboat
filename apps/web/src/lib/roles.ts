export type Role = 'ADMIN' | 'MANAGER' | 'TEAM_MEMBER';

export interface RoleDefinition {
  key: Role;
  label: string;
  shortLabel: string;
  description: string;
  capabilities: string[];
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  roleLabel: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const FALLBACK_ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Admin',
  MANAGER: 'Manager / Producer',
  TEAM_MEMBER: 'Team Member',
};

export function resolveRoleLabel(role: Role, roles: RoleDefinition[]): string {
  const found = roles.find((item) => item.key === role);
  return found?.label ?? FALLBACK_ROLE_LABELS[role];
}
