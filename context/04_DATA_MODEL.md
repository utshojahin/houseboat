# 04 — Data Model

Treat this as a starting model. Confirm fields and relationships with the supervisor before finalizing.

## Core entities
- User: id, name, email, passwordHash, role, isActive, createdAt, updatedAt.
- Project: id, title, description, status, priority, ownerId, startDate, dueDate, createdAt, updatedAt, archivedAt.
- Task: id, projectId, title, description, status, priority, assigneeId, createdById, dueDate, createdAt, updatedAt.
- Milestone: id, projectId, title, description, dueDate, status.
- ProjectDocument: id, projectId, taskId nullable, fileName, mimeType, size, storageKey, uploadedById, createdAt.
- ActivityLog: id, actorId, entityType, entityId, action, metadata JSON, createdAt.
- AIJob: id, submittedById, sourceName, status, extractedData JSON, errorMessage nullable, createdAt, updatedAt.
- AISuggestion: id, aiJobId, proposedProject JSON, proposedTasks JSON, reviewStatus, reviewedById nullable, reviewedAt nullable.

## Relationships
- User owns many Projects.
- Project has many Tasks, Milestones and Documents.
- User may be assigned many Tasks.
- User creates many ActivityLogs and AIJobs.
- AIJob has one or more AISuggestions.

## Data integrity
- Use UUIDs or consistent generated IDs.
- Add indexes for common filters: project status, task status, assignee, due date, projectId.
- Add foreign keys and sensible delete behavior.
- Prefer archive/deactivate over deleting business records.
- Store timestamps in UTC; display in the user's local timezone.
- Do not store file contents in ordinary relational columns.
- Avoid storing sensitive client brief contents longer than policy allows.
- Add audit events for important changes and approvals.
