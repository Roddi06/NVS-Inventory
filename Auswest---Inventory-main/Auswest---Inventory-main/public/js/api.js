async function request(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const text = await res.text();
  let data = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    throw new Error(data?.error || data?.message || `Request failed: ${res.status}`);
  }

  return data;
}

window.API = {
  me() {
    return request('/api/auth/me');
  },

  login(email, password) {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
  },

  logout() {
    return request('/api/auth/logout', {
      method: 'POST'
    });
  },

  changePassword(currentPassword, newPassword) {
    return request('/api/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify({
        currentPassword,
        newPassword
      })
    });
  },

  getItems() {
    return request('/api/items');
  },

  createItem(item) {
    return request('/api/items', {
      method: 'POST',
      body: JSON.stringify(item)
    });
  },

  updateItem(id, item) {
    return request(`/api/items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(item)
    });
  },

  deleteItem(id) {
    return request(`/api/items/${id}`, {
      method: 'DELETE'
    });
  },

  getJobs() {
    return request('/api/jobs');
  },

  createJob(job) {
    return request('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(job)
    });
  },

  updateJob(id, job) {
    return request(`/api/jobs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(job)
    });
  },

  getDispatches() {
    return request('/api/dispatches');
  },

  createDispatch(dispatch) {
    return request('/api/dispatches', {
      method: 'POST',
      body: JSON.stringify(dispatch)
    });
  },

  returnDispatch(id) {
    return request(`/api/dispatches/${id}/return`, {
      method: 'POST'
    });
  },

  getUsers() {
    return request('/api/users');
  },

  createUser(user) {
    return request('/api/users', {
      method: 'POST',
      body: JSON.stringify(user)
    });
  },

  updateUser(id, user) {
    return request(`/api/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(user)
    });
  },

  getSummary() {
    return request('/api/summary');
  }
};