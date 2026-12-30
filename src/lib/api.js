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

export async function uploadToLibrary(kind, file, token) {
  const form = new FormData();
  form.append('file', file);
  return api(`/api/admin/upload/${kind}`, { method: 'POST', body: form, token });
}

export function absoluteApiUrl(path) {
  return path || '';
}
