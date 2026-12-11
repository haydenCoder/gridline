export interface PendingTextRead {
  promise: Promise<string>;
  abort: () => void;
}

function readUtf8File(
  file: File,
  extension: RegExp,
  chooseMessage: string,
  sizeMessage: string,
  maximumBytes: number,
  label: string,
): PendingTextRead {
  if (!extension.test(file.name)) throw new Error(chooseMessage);
  if (file.size > maximumBytes) throw new Error(sizeMessage);
  const reader = new FileReader();
  const promise = new Promise<string>((resolve, reject) => {
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error(`Could not read this ${label} file as text.`));
    };
    reader.onerror = () => reject(reader.error ?? new Error(`Could not read this ${label} file.`));
    reader.onabort = () => reject(new DOMException('File reading was cancelled.', 'AbortError'));
    reader.readAsText(file, 'utf-8');
  });
  return { promise, abort: () => reader.abort() };
}

export const MAX_ADIF_FILE_BYTES = 2 * 1024 * 1024;

export function readAdifTextFile(file: File): PendingTextRead {
  return readUtf8File(file, /\.adif?$/i, 'Choose an .adi or .adif file.', 'Choose an ADIF file up to 2 MiB.', MAX_ADIF_FILE_BYTES, 'ADIF');
}

export const MAX_BACKUP_FILE_BYTES = 2 * 1024 * 1024;

export function readBackupTextFile(file: File): PendingTextRead {
  return readUtf8File(file, /\.json$/i, 'Choose a Gridline .json backup.', 'Choose a backup up to 2 MiB.', MAX_BACKUP_FILE_BYTES, 'backup');
}

export const MAX_CABRILLO_FILE_BYTES = 2 * 1024 * 1024;

export function readCabrilloTextFile(file: File): PendingTextRead {
  return readUtf8File(file, /\.(?:cbr|cab)$/i, 'Choose a .cbr or .cab Cabrillo file.', 'Choose a Cabrillo file up to 2 MiB.', MAX_CABRILLO_FILE_BYTES, 'Cabrillo');
}
