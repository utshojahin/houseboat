export enum Role {
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  TEAM_MEMBER = 'TEAM_MEMBER',
}

export interface RoleDefinition {
  key: Role;
  label: string;
  shortLabel: string;
  description: string;
  capabilities: string[];
}

/**
 * Proposed role configuration.
 * Display labels and descriptions can be adjusted here (or via env overrides)
 * once confirmed with the company supervisor without changing authorization keys.
 */
export const ROLE_CONFIG: Record<Role, RoleDefinition> = {
  [Role.ADMIN]: {
    key: Role.ADMIN,
    label: process.env.ROLE_LABEL_ADMIN?.trim() || 'Admin',
    shortLabel: 'Admin',
    description:
      'Manages users, role assignments, system configuration, and all production workflows.',
    capabilities: [
      'Manage users and role assignments',
      'Create, edit, and archive productions',
      'Assign tasks and review AI brief proposals',
      'Inspect system access controls',
    ],
  },
  [Role.MANAGER]: {
    key: Role.MANAGER,
    label: process.env.ROLE_LABEL_MANAGER?.trim() || 'Manager / Producer',
    shortLabel: 'Producer',
    description:
      'Creates and owns productions, assigns crew tasks, and reviews AI brief proposals.',
    capabilities: [
      'Create and update productions and milestones',
      'Assign tasks and manage schedules',
      'Review and approve AI brief proposals',
    ],
  },
  [Role.TEAM_MEMBER]: {
    key: Role.TEAM_MEMBER,
    label: process.env.ROLE_LABEL_TEAM_MEMBER?.trim() || 'Team Member',
    shortLabel: 'Member',
    description:
      'Views assigned productions and updates permitted fields on assigned tasks.',
    capabilities: [
      'View assigned productions and milestones',
      'Update status on assigned tasks',
      'Upload permitted project documents',
    ],
  },
};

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

export function getRoleLabel(role: Role): string {
  return ROLE_CONFIG[role].label;
}

export function listRoleDefinitions(): RoleDefinition[] {
  return [
    ROLE_CONFIG[Role.ADMIN],
    ROLE_CONFIG[Role.MANAGER],
    ROLE_CONFIG[Role.TEAM_MEMBER],
  ];
}
