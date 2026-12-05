export type ProjectStage = 'Pre-Production' | 'In Production' | 'Post-Production' | 'On Hold';
export type PriorityLevel = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'To Do' | 'In Progress' | 'In Review' | 'Overdue' | 'Done';
export type TeamRole = 'Admin' | 'Producer' | 'Team Member';

export interface SyntheticProject {
  id: string;
  code: string;
  title: string;
  clientLabel: string;
  stage: ProjectStage;
  priority: PriorityLevel;
  owner: string;
  milestoneLabel: string;
  completedMilestones: number;
  totalMilestones: number;
  startDate: string;
  dueDate: string;
}

export interface SyntheticTask {
  id: string;
  projectCode: string;
  projectTitle: string;
  title: string;
  assignee: string;
  status: TaskStatus;
  priority: PriorityLevel;
  dueDate: string;
}

export interface SyntheticTeamMember {
  id: string;
  name: string;
  title: string;
  department: string;
  role: TeamRole;
  isActive: boolean;
  email: string;
}

export interface SyntheticBriefItem {
  id: string;
  sourceName: string;
  submittedBy: string;
  submittedAt: string;
  proposedTitle: string;
  summary: string;
  proposedTaskCount: number;
  reviewStatus: 'Pending Review' | 'Approved' | 'Needs Revision';
}

export const SYNTHETIC_PROJECTS: SyntheticProject[] = [
  {
    id: 'prj-01',
    code: 'HB-204',
    title: 'North Pier Autumn Campaign Film',
    clientLabel: 'Synthetic Retail Co.',
    stage: 'In Production',
    priority: 'High',
    owner: 'Maya Lin',
    milestoneLabel: 'Principal Shoot Day 2/3',
    completedMilestones: 3,
    totalMilestones: 5,
    startDate: '2026-11-10',
    dueDate: '2026-12-18',
  },
  {
    id: 'prj-02',
    code: 'HB-207',
    title: 'Coastal Grid Documentary — Ep. 02',
    clientLabel: 'Public Energy Foundation',
    stage: 'Post-Production',
    priority: 'High',
    owner: 'Alex Mercer',
    milestoneLabel: 'Picture Lock & Sound Mix',
    completedMilestones: 4,
    totalMilestones: 5,
    startDate: '2026-10-18',
    dueDate: '2026-12-12',
  },
  {
    id: 'prj-03',
    code: 'HB-211',
    title: 'Solstice Audio Brand Anthem',
    clientLabel: 'Solstice Acoustics (Demo)',
    stage: 'Pre-Production',
    priority: 'Medium',
    owner: 'Tariq Hassan',
    milestoneLabel: 'Location & Talent Clearance',
    completedMilestones: 1,
    totalMilestones: 4,
    startDate: '2026-11-28',
    dueDate: '2027-01-09',
  },
  {
    id: 'prj-04',
    code: 'HB-214',
    title: 'Harbor Logistics Annual Overview',
    clientLabel: 'Harbor Freight Demo',
    stage: 'In Production',
    priority: 'Medium',
    owner: 'Elena Vance',
    milestoneLabel: 'Aerial B-Roll Capture',
    completedMilestones: 2,
    totalMilestones: 4,
    startDate: '2026-11-19',
    dueDate: '2026-12-22',
  },
  {
    id: 'prj-05',
    code: 'HB-216',
    title: 'Field Notes Podcast Video Kit',
    clientLabel: 'Internal Studio Pack',
    stage: 'On Hold',
    priority: 'Low',
    owner: 'Maya Lin',
    milestoneLabel: 'Set Lighting Test',
    completedMilestones: 1,
    totalMilestones: 3,
    startDate: '2026-11-24',
    dueDate: '2027-01-20',
  },
];

export const SYNTHETIC_TASKS: SyntheticTask[] = [
  {
    id: 'tsk-101',
    projectCode: 'HB-207',
    projectTitle: 'Coastal Grid Documentary — Ep. 02',
    title: 'Deliver final 5.1 stem mix for archival broadcast',
    assignee: 'Samira Patel',
    status: 'Overdue',
    priority: 'High',
    dueDate: '2026-12-03',
  },
  {
    id: 'tsk-102',
    projectCode: 'HB-204',
    projectTitle: 'North Pier Autumn Campaign Film',
    title: 'Confirm harbor permit extension for dusk unit',
    assignee: 'Maya Lin',
    status: 'In Progress',
    priority: 'High',
    dueDate: '2026-12-06',
  },
  {
    id: 'tsk-103',
    projectCode: 'HB-207',
    projectTitle: 'Coastal Grid Documentary — Ep. 02',
    title: 'Review color-graded LUT pass with director',
    assignee: 'Alex Mercer',
    status: 'In Review',
    priority: 'High',
    dueDate: '2026-12-08',
  },
  {
    id: 'tsk-104',
    projectCode: 'HB-214',
    projectTitle: 'Harbor Logistics Annual Overview',
    title: 'Ingest and verify camera cards from Dock B unit',
    assignee: 'Devon Brooks',
    status: 'In Progress',
    priority: 'Medium',
    dueDate: '2026-12-09',
  },
  {
    id: 'tsk-105',
    projectCode: 'HB-211',
    projectTitle: 'Solstice Audio Brand Anthem',
    title: 'Prepare shot list and lens package breakdown',
    assignee: 'Tariq Hassan',
    status: 'To Do',
    priority: 'Medium',
    dueDate: '2026-12-11',
  },
  {
    id: 'tsk-106',
    projectCode: 'HB-204',
    projectTitle: 'North Pier Autumn Campaign Film',
    title: 'Approve wardrobe continuity stills for Scene 4',
    assignee: 'Elena Vance',
    status: 'Done',
    priority: 'Low',
    dueDate: '2026-12-02',
  },
];

export const SYNTHETIC_TEAM: SyntheticTeamMember[] = [
  {
    id: 'usr-01',
    name: 'Alex Mercer',
    title: 'Executive Producer',
    department: 'Production Management',
    role: 'Admin',
    isActive: true,
    email: 'alex.mercer@houseboat.example',
  },
  {
    id: 'usr-02',
    name: 'Maya Lin',
    title: 'Senior Line Producer',
    department: 'Commercial Unit',
    role: 'Producer',
    isActive: true,
    email: 'maya.lin@houseboat.example',
  },
  {
    id: 'usr-03',
    name: 'Tariq Hassan',
    title: 'Creative Producer',
    department: 'Brand & Narrative',
    role: 'Producer',
    isActive: true,
    email: 'tariq.hassan@houseboat.example',
  },
  {
    id: 'usr-04',
    name: 'Elena Vance',
    title: 'Associate Producer',
    department: 'Documentary Unit',
    role: 'Producer',
    isActive: true,
    email: 'elena.vance@houseboat.example',
  },
  {
    id: 'usr-05',
    name: 'Samira Patel',
    title: 'Lead Re-Recording Mixer',
    department: 'Post-Production Audio',
    role: 'Team Member',
    isActive: true,
    email: 'samira.patel@houseboat.example',
  },
  {
    id: 'usr-06',
    name: 'Devon Brooks',
    title: 'Digital Imaging Technician',
    department: 'Camera & Data',
    role: 'Team Member',
    isActive: true,
    email: 'devon.brooks@houseboat.example',
  },
  {
    id: 'usr-07',
    name: 'Nadia Kowalski',
    title: 'Archival Researcher',
    department: 'Research & Clearance',
    role: 'Team Member',
    isActive: false,
    email: 'nadia.kowalski@houseboat.example',
  },
];

export const SYNTHETIC_BRIEFS: SyntheticBriefItem[] = [
  {
    id: 'brf-301',
    sourceName: 'synthetic-brief-marina-launch.pdf',
    submittedBy: 'Maya Lin',
    submittedAt: '2026-12-05 10:15 UTC',
    proposedTitle: 'Marina Electric Ferry Launch Spot (60s)',
    summary:
      'Single-day harbor shoot plus two motion-graphics deliverables; requires maritime safety clearance and 4K master output.',
    proposedTaskCount: 6,
    reviewStatus: 'Pending Review',
  },
  {
    id: 'brf-302',
    sourceName: 'synthetic-brief-civic-archive.txt',
    submittedBy: 'Elena Vance',
    submittedAt: '2026-12-04 16:40 UTC',
    proposedTitle: 'Civic Waterfront Oral History Mini-Series',
    summary:
      'Three-part interview series with archival photo restoration, bilingual captions, and studio audio mastering.',
    proposedTaskCount: 8,
    reviewStatus: 'Pending Review',
  },
  {
    id: 'brf-303',
    sourceName: 'synthetic-brief-solstice-anthem.pdf',
    submittedBy: 'Tariq Hassan',
    submittedAt: '2026-11-28 09:20 UTC',
    proposedTitle: 'Solstice Audio Brand Anthem',
    summary:
      'Studio soundstage film centered on acoustic craftsmanship with 30s and 15s social cutdowns.',
    proposedTaskCount: 5,
    reviewStatus: 'Approved',
  },
];
