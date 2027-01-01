const TOKEN_KEY = 'javohir_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage may be unavailable */
  }
}

export async function api(path, { method = 'GET', body, token, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const authToken = token ?? getToken();
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, { method, headers, body: payload, signal });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new Error('Server bilan aloqa bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.');
  }

  const contentType = response.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.error || `So‘rov bajarilmadi (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

const SIMPLE_UPLOAD_LIMIT = 8 * 1024 * 1024;

async function responseError(response) {
  const contentType = response.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) data = await response.json().catch(() => null);
  const error = new Error(data?.error || `So‘rov bajarilmadi (${response.status})`);
  error.status = response.status;
  return error;
}

async function uploadInChunks(kind, file, token) {
  const init = await api('/api/admin/upload/chunked/init', {
    method: 'POST',
    token,
    body: { kind, name: file.name, size: file.size, type: file.type || '' },
  });
  const authToken = token ?? getToken();
  try {
    for (let index = 0; index < init.total_chunks; index += 1) {
      const start = index * init.chunk_size;
      const end = Math.min(file.size, start + init.chunk_size);
      let response;
      try {
        response = await fetch(`/api/admin/upload/chunked/${init.upload_id}/chunk/${index}`, {
          method: 'PUT',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/octet-stream',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: file.slice(start, end),
        });
      } catch {
        throw new Error('Faylni yuklab bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.');
      }
      if (!response.ok) throw await responseError(response);
    }
    return await api(`/api/admin/upload/chunked/${init.upload_id}/complete`, { method: 'POST', token });
  } catch (error) {
    api(`/api/admin/upload/chunked/${init.upload_id}`, { method: 'DELETE', token }).catch(() => {});
    throw error;
  }
}

export async function uploadToLibrary(kind, file, token) {
  if (file.size > SIMPLE_UPLOAD_LIMIT) return uploadInChunks(kind, file, token);
  const form = new FormData();
  form.append('file', file);
  return api(`/api/admin/upload/${kind}`, { method: 'POST', body: form, token });
}

export function absoluteApiUrl(path) {
  return path || '';
}
