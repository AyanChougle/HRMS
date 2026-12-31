/**
 * DIALLO HRMS — CENTRAL HTTP API CLIENT
 * Handles all communication with Hostinger MySQL PHP Backend
 * Supports session cookies (credentials: 'include') and Bearer tokens
 */

const apiClient = {
  // The backend always sits next to index.html, on the live site and on a test copy
  BASE_URL: new URL('hostinger_backend', document.baseURI).href,

  // Retrieve stored auth token
  getAuthToken() {
    try {
      return sessionStorage.getItem('dh_bearer_token') ||
             localStorage.getItem('dh_bearer_token') ||
             sessionStorage.getItem('dh_session_token') ||
             '';
    } catch (_) {
      return '';
    }
  },

  async request(endpoint, options = {}) {
    const cleanEndpoint = endpoint.replace(/^\//, '');
    const url = endpoint.startsWith('http') ? endpoint : `${this.BASE_URL}/${cleanEndpoint}`;

    const headers = {
      'Accept': 'application/json',
      ...(options.headers || {})
    };

    // Attach Bearer token if available
    const token = this.getAuthToken();
    if (token) {
      if (!headers['Authorization']) headers['Authorization'] = `Bearer ${token}`;
      headers['X-Auth-Token'] = token;
      headers['X-Authorization'] = `Bearer ${token}`;
    }

    // Handle JSON vs FormData
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    if (!isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const fetchConfig = {
      credentials: 'include', // Transmit PHP session cookies across requests
      ...options,
      headers
    };

    try {
      const response = await fetch(url, fetchConfig);
      const contentType = response.headers.get('content-type') || '';

      let data = null;
      if (contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const text = await response.text();
        try {
          data = JSON.parse(text);
        } catch (_) {
          data = { raw: text };
        }
      }

      if (!response.ok) {
        if (response.status === 401 && token && data?.code === 'UNAUTHENTICATED' && !cleanEndpoint.includes('auth.php')) this.onSignedOut();
        const errorMsg = data?.error || data?.message || `Server responded with HTTP ${response.status}`;
        throw new Error(errorMsg);
      }

      return data;
    } catch (err) {
      console.warn(`[apiClient] Request to ${endpoint} failed:`, err.message);
      throw err;
    }
  },

  // The server ended this session: go back to the sign-in page
  onSignedOut() {
    if (this._leaving) return;
    this._leaving = true;
    ['dh_bearer_token', 'dh_user_session'].forEach(k => { sessionStorage.removeItem(k); localStorage.removeItem(k); });
    window.location.replace('login.html');
  },

  // Fetch a private file with the sign-in token. Returns { blob, filename }.
  async download(endpoint) {
    const url = new URL(endpoint, this.BASE_URL.replace(/\/?$/, '/')).href;
    const token = this.getAuthToken();
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, 'X-Auth-Token': token } });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || type.includes('application/json')) {
      const j = await res.json().catch(() => null);
      throw new Error(j?.error || 'The file could not be opened.');
    }
    const m = /filename="?([^";]+)"?/.exec(res.headers.get('content-disposition') || '');
    return { blob: await res.blob(), filename: m ? m[1].trim() : '' };
  },

  // In-flight GET request deduplication cache to prevent duplicate parallel roundtrips
  _inFlight: new Map(),

  async get(endpoint, params = {}) {
    const query = new URLSearchParams(params).toString();
    const separator = endpoint.includes('?') ? '&' : '?';
    const fullEndpoint = query ? `${endpoint}${separator}${query}` : endpoint;

    if (this._inFlight && this._inFlight.has(fullEndpoint)) {
      return this._inFlight.get(fullEndpoint);
    }

    const promise = this.request(fullEndpoint, { method: 'GET' })
      .finally(() => {
        if (this._inFlight) this._inFlight.delete(fullEndpoint);
      });

    if (this._inFlight) this._inFlight.set(fullEndpoint, promise);
    return promise;
  },

  async post(endpoint, body = {}) {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request(endpoint, {
      method: 'POST',
      body: isFormData ? body : JSON.stringify(body)
    });
  },

  async put(endpoint, body = {}) {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request(endpoint, {
      method: 'PUT',
      body: isFormData ? body : JSON.stringify(body)
    });
  },

  async delete(endpoint, params = {}) {
    const query = new URLSearchParams(params).toString();
    const separator = endpoint.includes('?') ? '&' : '?';
    const fullEndpoint = query ? `${endpoint}${separator}${query}` : endpoint;
    return this.request(fullEndpoint, { method: 'DELETE' });
  }
};

window.apiClient = apiClient;

// Links to stored files need the sign-in token, so open them through the app
document.addEventListener('click', async (e) => {
  const a = e.target.closest && e.target.closest('a[href*="file.php?"]');
  if (!a) return;
  e.preventDefault();
  const tab = window.open('', '_blank');
  try {
    const { blob } = await apiClient.download('file.php?' + a.getAttribute('href').split('file.php?')[1]);
    const url = URL.createObjectURL(blob);
    if (tab) tab.location = url; else window.location = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (err) {
    if (tab) tab.close();
    if (window.Toast) Toast.error(err.message);
  }
});
