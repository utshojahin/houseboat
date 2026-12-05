# 02 — Product Requirements

## MVP features

### Projects
- Create, view, edit and archive projects.
- Fields: title, description, status, priority, owner, start date, due date.
- Track milestones and project status.
- Filter and search projects.

### Tasks
- Create tasks within a project.
- Assign one responsible user; support optional collaborators only if needed.
- Priority, status, due date and description.
- Filter by assignee, status, priority and due date.
- Record status changes.

### Team and access
- User profile and active/inactive state.
- Role-based access control enforced by the backend.
- Users can only perform actions allowed by their role.
- Never rely on hiding frontend controls as the only security check.

### Documents
- Attach files to a project or task.
- Store metadata separately from file bytes.
- Validate file type and size.
- Use approved private storage. Do not expose private files through public URLs.
- Add versioning only if required.

### Dashboard and reports
- Show counts and lists for active projects, open tasks, overdue tasks and upcoming deadlines.
- All metrics must be calculated from real persisted data.
- Provide useful empty, loading and error states.

## AI automation MVP
- Accept a client brief from an approved test input (initially synthetic PDF/text).
- Extract structured fields and create a concise summary.
- Suggest project title, objectives, deliverables, risks and draft tasks.
- Validate the AI response against a schema.
- Show suggestions to a manager for review.
- Only create a project/tasks after explicit approval.
- Store source reference, approval status, reviewer and timestamps.
- Handle invalid output, provider errors, retries and duplicate submissions safely.

## Non-functional requirements
- Responsive desktop-first interface, usable on tablet/mobile.
- Accessible keyboard navigation, labels, contrast and focus states.
- Server-side validation and authorization.
- Secure secrets through environment variables.
- Pagination for growing lists.
- Consistent error handling and structured logs.
- Automated tests for critical business rules.
- No real company data in development fixtures or screenshots without written approval.
