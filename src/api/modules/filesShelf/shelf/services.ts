// Port of live-repo filesShelf/filesShelfServices.js: the Files Shelf list. The web BFF
// (/api/filesShelf) forwards the whole query string to the backend unchanged.

import { api } from '../../../client';
import type { Attachment } from '../attachments/services';

/** The query web's JumboRqList sends: FilesShelf.tsx's queryParams plus page and limit. */
export type FilesShelfParams = {
  page: number;
  limit: number;
  keyword: string;
  /** AttachmentablesSelector values, sent as attachmentables[]; none means every kind. */
  attachmentables: string[];
  /** The extensions of the FileTypesSelector groups, sent as extensions[]; none means all. */
  extensions: string[];
  /** ISO strings, like web's toISOString(); null leaves the bound out. */
  from: string | null;
  to: string | null;
};

type FilesShelfResponse = {
  data?: Attachment[];
  total?: number;
  current_page?: number;
  last_page?: number;
  next_page_url?: string | null;
};

export const filesShelfApi = {
  // Axios sends the lists as key[] and leaves out null values and empty lists, as web's axios
  // does (web's id param is undefined on this page, so it is never sent). Web reads `data` and
  // `total` (JumboRqList dataKey and countKey); the page numbers the list needs are worked out
  // from the total when the backend leaves them out.
  // Web: filesShelfServices.getList → /api/filesShelf → GET /files-shelf.
  async list({ page, limit, keyword, attachmentables, extensions, from, to }: FilesShelfParams) {
    const { data } = await api.get<FilesShelfResponse>('/files-shelf', {
      params: { page, limit, keyword, attachmentables, extensions, from, to },
    });

    return {
      data: data?.data ?? [],
      current_page: data?.current_page ?? page,
      last_page:
        data?.last_page ??
        (data?.total != null ? Math.max(1, Math.ceil(data.total / limit)) : undefined),
      next_page_url: data?.next_page_url,
    };
  },
};
