export interface PendingTextRead {
  promise: Promise<string>;
  abort: () => void;
}

export const MAX_ADIF_FILE_BYTES = 2 * 1024 * 1024;

export function readAdifTextFile(file: File): PendingTextRead {
  if (!/\.adif?$/i.test(file.name)) throw new Error('Choose an .adi or .adif file.');
  if (file.size > MAX_ADIF_FILE_BYTES) throw new Error('Choose an ADIF file up to 2 MiB.');
  const reader = new FileReader();
  const promise = new Promise<string>((resolve, reject) => {
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read this ADIF file as text.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read this ADIF file.'));
    reader.onabort = () => reject(new DOMException('File reading was cancelled.', 'AbortError'));
    reader.readAsText(file, 'utf-8');
  });
  return { promise, abort: () => reader.abort() };
}
