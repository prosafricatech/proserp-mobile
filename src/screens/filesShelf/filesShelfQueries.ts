// Port of the query key live-repo filesShelf/FilesShelf.tsx gives its JumboRqList ('filesShelf',
// with the keyword, attachmentables, extensions, from and to params): one factory for the Files
// Shelf, under ['filesShelf', organizationId, ...]. The list (ProsRqList) passes `list` as its
// queryKey and appends { keyword, filters } itself. Online only: nothing here is saved on the
// device (no persistedQuery).
//
// Invalidations: none on web (the shelf only reads, and it is a page of its own that fetches when
// it opens). Mobile: a feature's attachment dialog (attachments/AttachmentForm.tsx) refreshes
// all(org) after an upload, a rename or a delete, because the drawer keeps the shelf mounted.

import type { QueryKey } from '@tanstack/react-query';

type OrganizationId = number | string | undefined;

const root = (organizationId: OrganizationId): QueryKey => ['filesShelf', organizationId];

export const filesShelfKeys = {
  /** Every Files Shelf key of an organization. */
  all: root,

  /** The shelf's list (ProsRqList adds the keyword and the filters). */
  list: (organizationId: OrganizationId): QueryKey => [...root(organizationId), 'list'],
};
