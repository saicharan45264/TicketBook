export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = `${API_ORIGIN}/api`;

export function resolveAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

async function request(path, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export const authApi = {
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  sendRegisterOtp: (payload) =>
    request('/auth/register/send-otp', { method: 'POST', body: JSON.stringify(payload) }),
  verifyRegisterOtp: (payload) =>
    request('/auth/register/verify-otp', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  sendForgotPasswordOtp: (email) =>
    request('/auth/forgot-password/send-otp', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (payload) =>
    request('/auth/forgot-password/reset', { method: 'POST', body: JSON.stringify(payload) }),
};

export const eventsApi = {
  listUpcoming: () => request('/events'),
  getById: (id) => request(`/events/${id}`),
  getSeats: (id) => request(`/events/${id}/seats`),
  search: (params) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== '' && val !== undefined && val !== null) {
        query.append(key, val);
      }
    });
    const qs = query.toString();
    return request(qs ? `/events/search?${qs}` : '/events');
  },
  create: (payload) =>
    request('/events', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) =>
    request(`/events/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => request(`/events/${id}`, { method: 'DELETE' }),
  addSeats: (id, seats) =>
    request(`/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    }),
  book: (id, payload) =>
    request(`/events/${id}/book`, {
      method: 'POST',
      body: JSON.stringify(typeof payload === 'number' ? { tickets: payload } : payload),
    }),
  uploadImage: async (file) => {
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('image', file);

    const res = await fetch(`${API_BASE}/events/upload-image`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Upload failed with status ${res.status}`);
    }
    return data;
  },
};

export const bookingsApi = {
  myBookings: () => request('/bookings/me'),
  cancel: (id) => request(`/bookings/${id}/cancel`, { method: 'POST' }),
};

export const paymentsApi = {
  createOrder: (eventId, tickets, seatNumbers = []) =>
    request('/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ eventId, tickets, seatNumbers }),
    }),
  verifyAndBook: (payload) =>
    request('/payments/verify-and-book', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
