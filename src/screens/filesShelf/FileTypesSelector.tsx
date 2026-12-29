// Port of live-repo filesShelf/FileTypesSelector.tsx: the shelf's "File Type" filter. Each group
// stands for a list of extensions: the filter holds the extensions of every picked group (sent as
// extensions[]), and a group shows as picked when any of its extensions is in the filter. Web
// hardcodes the group names in English; mobile reads them from the dictionary.

import React from 'react';
import { dictionary } from '../../i18n';
import MultiSelect, { type MultiOption } from '../../components/form/MultiSelect';

const t = dictionary.admin.filesShelf;

type FileGroup = keyof typeof t.fileTypes;

const GROUPS: { key: FileGroup; extensions: string[] }[] = [
  { key: 'documents', extensions: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'] },
  { key: 'images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'] },
  { key: 'video', extensions: ['mp4', 'mov', 'avi', 'mkv', 'wmv'] },
  { key: 'audio', extensions: ['mp3'] },
];

const OPTIONS: MultiOption<FileGroup>[] = GROUPS.map((group) => ({
  value: group.key,
  label: t.fileTypes[group.key],
}));

type Props = {
  /** The picked extensions. */
  value: string[];
  onChange: (extensions: string[]) => void;
};

export default function FileTypesSelector({ value, onChange }: Props) {
  const picked = GROUPS.filter((group) =>
    group.extensions.some((extension) => value.includes(extension))
  ).map((group) => group.key);

  const handleChange = (groups: FileGroup[]) =>
    onChange(groups.flatMap((key) => GROUPS.find((group) => group.key === key)?.extensions ?? []));

  return (
    <MultiSelect
      label={t.list.labels.fileType}
      options={OPTIONS}
      value={picked}
      onChange={handleChange}
    />
  );
}
