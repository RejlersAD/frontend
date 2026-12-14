import apiClient from '../services/api.service';
import { responseFilename } from './downloadFilename';

// Download a backend file with the normal Authorization header (via apiClient,
// so token refresh applies) and save it from a local object URL. Access tokens
// are never placed in download URLs. Without a filename, the server's
// Content-Disposition name is used.
export async function downloadWithAuth(url, filename) {
  const response = await apiClient.get(url, { responseType: 'blob' });
  let name = filename;
  if (!name) {
    try { name = responseFilename(response.headers?.['content-disposition']); } catch { name = ''; }
  }
  const objectUrl = URL.createObjectURL(response.data);
  try {
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = name || 'download';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }
}
