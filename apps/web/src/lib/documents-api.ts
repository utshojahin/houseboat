import { ApiError, apiRequest } from './api-client';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

export interface ProjectDocumentRecord {
  id: string;
  projectId: string;
  taskId: string | null;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedById: string;
  createdAt: string;
  archivedAt: string | null;
  isPreviewable: boolean;
  uploadedBy: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  task: {
    id: string;
    title: string;
  } | null;
}

export async function listProjectDocumentsApi(
  projectId: string,
  taskId?: string,
): Promise<{ items: ProjectDocumentRecord[] }> {
  const qs = taskId ? `?taskId=${encodeURIComponent(taskId)}` : '';
  return apiRequest(`/projects/${projectId}/documents${qs}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function uploadProjectDocumentApi(
  projectId: string,
  file: File,
  taskId?: string,
): Promise<{ document: ProjectDocumentRecord }> {
  const formData = new FormData();
  formData.append('file', file);
  if (taskId) {
    formData.append('taskId', taskId);
  }

  const response = await fetch(`${API_BASE_URL}/projects/${projectId}/documents`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });

  if (!response.ok) {
    let message = `Upload failed (${response.status})`;
    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        message = payload.message.join(' ');
      } else if (typeof payload.message === 'string') {
        message = payload.message;
      }
    } catch {
      // Fall back to status message.
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as { document: ProjectDocumentRecord };
}

export async function fetchDocumentBlobApi(
  projectId: string,
  documentId: string,
  inline: boolean,
): Promise<Blob> {
  const disposition = inline ? 'inline' : 'attachment';
  const response = await fetch(
    `${API_BASE_URL}/projects/${projectId}/documents/${documentId}/download?disposition=${disposition}`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    throw new ApiError(response.status, `Unable to fetch document (${response.status})`);
  }

  return response.blob();
}

export async function archiveProjectDocumentApi(
  projectId: string,
  documentId: string,
): Promise<{ document: ProjectDocumentRecord }> {
  return apiRequest(`/projects/${projectId}/documents/${documentId}/archive`, {
    method: 'POST',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
