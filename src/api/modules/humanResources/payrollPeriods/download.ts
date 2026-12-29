// Binary downloads (Excel templates, statutory schedules, bank files). Web asks its Next BFF for a
// Blob and clicks a hidden link; mobile asks the backend for the bytes and shares them.
import type { AxiosResponse } from 'axios';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type DownloadedFile = { buffer: ArrayBuffer; filename: string | null; mimeType: string };

// Read the server-suggested name from Content-Disposition (filename*=UTF-8''… or filename="…").
const filenameFrom = (disposition?: string | null) => {
  if (!disposition) return null;
  const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition);
  if (star) return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ''));
  const plain = /filename="?([^";]+)"?/i.exec(disposition);
  return plain ? plain[1].trim() : null;
};

export const toDownloadedFile = (response: AxiosResponse<ArrayBuffer>): DownloadedFile => {
  const headers = response.headers as Record<string, string | undefined>;
  return {
    buffer: response.data,
    filename: filenameFrom(headers['content-disposition']),
    mimeType: headers['content-type'] || 'application/octet-stream',
  };
};

const safeName = (name: string) => name.replace(/[\\/:*?"<>|]/g, '-');

// Save the bytes to the cache folder and open the share sheet (the phone's "download").
export async function shareDownloadedFile(file: DownloadedFile, fallbackName: string) {
  const name = safeName(file.filename || fallbackName);
  const target = new File(Paths.cache, name);
  target.create({ overwrite: true });
  await target.write(new Uint8Array(file.buffer));
  await Sharing.shareAsync(target.uri, { mimeType: file.mimeType, dialogTitle: name });
}
