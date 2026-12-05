'use client';

import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Download,
  Eye,
  FileText,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  AccessDeniedState,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  ErrorState,
  FormField,
  Select,
  Skeleton,
  useToast,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import {
  archiveProjectDocumentApi,
  fetchDocumentBlobApi,
  formatFileSize,
  listProjectDocumentsApi,
  uploadProjectDocumentApi,
  type ProjectDocumentRecord,
} from '@/lib/documents-api';
import { formatShortDate } from '@/lib/enum-labels';
import type { ProjectTaskPreview } from '@/lib/projects-api';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ACCEPTED_FILE_EXTENSIONS = '.pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.docx,.xlsx';

interface ProjectDocumentsPanelProps {
  projectId: string;
  isArchivedProject: boolean;
  canArchive: boolean;
  tasks: ProjectTaskPreview[];
  onDocumentsChanged?: () => Promise<void>;
}

export function ProjectDocumentsPanel({
  projectId,
  isArchivedProject,
  canArchive,
  tasks,
  onDocumentsChanged,
}: ProjectDocumentsPanelProps) {
  const { pushToast } = useToast();

  const [documents, setDocuments] = useState<ProjectDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [previewDoc, setPreviewDoc] = useState<ProjectDocumentRecord | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAccessDenied(false);
    try {
      const res = await listProjectDocumentsApi(projectId);
      setDocuments(res.items);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 403) {
        setAccessDenied(true);
      } else {
        setError(err instanceof ApiError ? err.message : 'Unable to load project documents.');
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDocuments();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDocuments]);

  function closePreview() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewDoc(null);
    setPreviewUrl(null);
    setPreviewText(null);
  }

  async function handleUploadSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUploadError(null);

    if (!selectedFile) {
      setUploadError('Please select a file to upload.');
      return;
    }
    if (selectedFile.size === 0) {
      setUploadError('Selected file is empty.');
      return;
    }
    if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setUploadError('File exceeds the 10 MB upload limit.');
      return;
    }

    setUploading(true);
    try {
      const res = await uploadProjectDocumentApi(
        projectId,
        selectedFile,
        selectedTaskId || undefined,
      );
      pushToast({
        title: 'Document uploaded',
        description: `"${res.document.fileName}" stored in private storage.`,
        tone: 'success',
      });
      setSelectedFile(null);
      setSelectedTaskId('');
      setUploadOpen(false);
      await loadDocuments();
      if (onDocumentsChanged) {
        await onDocumentsChanged();
      }
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(doc: ProjectDocumentRecord) {
    try {
      const blob = await fetchDocumentBlobApi(projectId, doc.id, false);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = doc.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      pushToast({
        title: 'Download failed',
        description: err instanceof ApiError ? err.message : 'Unable to download document.',
        tone: 'error',
      });
    }
  }

  async function handlePreview(doc: ProjectDocumentRecord) {
    setPreviewDoc(doc);
    setPreviewLoading(true);
    setPreviewUrl(null);
    setPreviewText(null);

    try {
      const blob = await fetchDocumentBlobApi(projectId, doc.id, true);
      if (doc.mimeType === 'text/plain') {
        const text = await blob.text();
        setPreviewText(text);
      } else {
        setPreviewUrl(URL.createObjectURL(blob));
      }
    } catch (err) {
      closePreview();
      pushToast({
        title: 'Preview unavailable',
        description: err instanceof ApiError ? err.message : 'Unable to preview file.',
        tone: 'error',
      });
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleArchive(doc: ProjectDocumentRecord) {
    try {
      await archiveProjectDocumentApi(projectId, doc.id);
      pushToast({
        title: 'Document archived',
        description: `"${doc.fileName}" removed from active attachments.`,
        tone: 'info',
      });
      await loadDocuments();
      if (onDocumentsChanged) {
        await onDocumentsChanged();
      }
    } catch (err) {
      pushToast({
        title: 'Archive failed',
        description: err instanceof ApiError ? err.message : 'Unable to archive document.',
        tone: 'error',
      });
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              Documents & Digital Assets ({documents.length})
            </CardTitle>
            <CardDescription>
              Private authenticated attachments (no public URLs; max 10 MB per file)
            </CardDescription>
          </div>
          {!isArchivedProject && !accessDenied ? (
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<Upload className="h-3.5 w-3.5" />}
              onClick={() => {
                setUploadError(null);
                setUploadOpen(true);
              }}
            >
              Attach File
            </Button>
          ) : null}
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : accessDenied ? (
            <AccessDeniedState
              title="Project Documents Restricted"
              description="Team members can view and upload documents only on productions where they have an assigned task."
            />
          ) : error ? (
            <ErrorState
              title="Could not load documents"
              description={error}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => void loadDocuments()}
                >
                  Retry
                </Button>
              }
            />
          ) : documents.length === 0 ? (
            <EmptyState
              title="No documents attached yet"
              description="Upload synthetic call sheets, schedules, or reference stills to keep production assets organized."
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] rounded-[10px] border border-[var(--border-subtle)]">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-[var(--ink-primary)]">
                        {doc.fileName}
                      </span>
                      <Badge tone="neutral">{formatFileSize(doc.size)}</Badge>
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                      Uploaded by {doc.uploadedBy.name} · {formatShortDate(doc.createdAt)}
                      {doc.task ? ` · Task: ${doc.task.title}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {doc.isPreviewable ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Preview ${doc.fileName}`}
                        iconLeft={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => void handlePreview(doc)}
                      >
                        Preview
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Download ${doc.fileName}`}
                      iconLeft={<Download className="h-3.5 w-3.5" />}
                      onClick={() => void handleDownload(doc)}
                    >
                      Download
                    </Button>
                    {canArchive ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Archive ${doc.fileName}`}
                        onClick={() => void handleArchive(doc)}
                      >
                        <Archive
                          className="h-3.5 w-3.5 text-[var(--ink-muted)]"
                          aria-hidden="true"
                        />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        size="md"
        title="Attach Production Document"
        description="Allowed formats: PDF, PNG, JPEG, WEBP, TXT, CSV, DOCX, XLSX (max 10 MB)."
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setUploadOpen(false)}
              disabled={uploading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="doc-upload-form"
              variant="primary"
              size="sm"
              loading={uploading}
            >
              Upload to Private Storage
            </Button>
          </>
        }
      >
        <form id="doc-upload-form" onSubmit={handleUploadSubmit} className="space-y-4" noValidate>
          {uploadError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{uploadError}</span>
            </div>
          ) : null}

          <FormField label="Select File" htmlFor="doc-file" required>
            <input
              id="doc-file"
              type="file"
              accept={ACCEPTED_FILE_EXTENSIONS}
              disabled={uploading}
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] ?? null);
                setUploadError(null);
              }}
              className="block w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-secondary)] file:mr-3 file:rounded-[6px] file:border-0 file:bg-[var(--accent-soft)] file:px-3 file:py-1 file:text-xs file:font-medium file:text-[var(--accent-ink)] cursor-pointer"
            />
          </FormField>

          <FormField
            label="Link to Task (Optional)"
            htmlFor="doc-task"
            hint="Optionally associate this attachment with a specific deliverable."
          >
            <Select
              id="doc-task"
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              disabled={uploading}
            >
              <option value="">Project-wide document</option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </Select>
          </FormField>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(previewDoc)}
        onClose={closePreview}
        size="lg"
        title={previewDoc?.fileName ?? 'Document Preview'}
        description={
          previewDoc ? `${previewDoc.mimeType} · ${formatFileSize(previewDoc.size)}` : undefined
        }
        footer={
          previewDoc ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<Download className="h-3.5 w-3.5" />}
                onClick={() => void handleDownload(previewDoc)}
              >
                Download
              </Button>
              <Button variant="primary" size="sm" onClick={closePreview}>
                Close
              </Button>
            </>
          ) : undefined
        }
      >
        {previewLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : previewText !== null ? (
          <pre className="max-h-96 overflow-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-xs leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap">
            {previewText}
          </pre>
        ) : previewUrl && previewDoc?.mimeType.startsWith('image/') ? (
          <div className="flex justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={previewDoc.fileName}
              className="max-h-[440px] w-auto rounded-[6px] object-contain"
            />
          </div>
        ) : previewUrl && previewDoc?.mimeType === 'application/pdf' ? (
          <iframe
            src={previewUrl}
            title={previewDoc.fileName}
            className="h-[460px] w-full rounded-[8px] border border-[var(--border-subtle)]"
          />
        ) : null}
      </Dialog>
    </>
  );
}
