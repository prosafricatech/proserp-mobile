// Port of live-repo filesShelf/attachments/attachmentsServices.js: a record's attachments.
import { api } from '../../../client';
import { appendFile, type PickedFile } from '../../../upload';

// live-repo filesShelf/attachments/AttachmentsType.tsx
export type Attachment = {
  id: number;
  name: string;
  path: string;
  full_path: string;
  type: string;
  file_type: string;
  attachmentable_id: number;
  attachmentable_type: string;
  attachmentableNo?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  created_by: number;
};

export type AttachmentTarget = { attachmentable_id: number; attachmentable_type: string };

// Web attachmentsServices.js; its /api/attachment/* routes forward to /attachments.
export const attachmentsApi = {
  // Web: attachmentsServices.attachments → /api/attachment/getAttachments → GET /attachments
  // (query forwarded as is).
  async list(params: AttachmentTarget) {
    const { data } = await api.get<Attachment[]>('/attachments', { params });
    return data ?? [];
  },
  // Web: attachmentsServices.addAttachment → /api/attachment/add → POST /attachments (multipart).
  async add(payload: AttachmentTarget & { name: string; file: PickedFile }) {
    const form = new FormData();
    form.append('name', payload.name);
    appendFile(form, 'file', payload.file);
    form.append('attachmentable_id', String(payload.attachmentable_id));
    form.append('attachmentable_type', payload.attachmentable_type);
    const { data } = await api.post<{ message?: string }>('/attachments', form);
    return data;
  },
  // Web: attachmentsServices.updateAttachment → /api/attachment/{id}/update → PUT /attachments/{id}.
  async update(payload: { id: number; name: string }) {
    const { data } = await api.put<{ message?: string }>(`/attachments/${payload.id}`, payload);
    return data;
  },
  // Web: attachmentsServices.deleteAttachment → /api/attachment/{id}/delete →
  // DELETE /attachments/{id}.
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/attachments/${id}`);
    return data;
  },
};
