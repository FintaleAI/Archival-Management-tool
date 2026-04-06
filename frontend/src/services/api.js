import axios from 'axios'

// withCredentials ensures the HttpOnly auth cookie is sent on every request
const api = axios.create({ baseURL: '/api', withCredentials: true })

// Response interceptor - redirect to login on 401
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401 && window.location.pathname !== '/login') {
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me')
}

// Users
export const usersAPI = {
  getAll: (params) => api.get('/users', { params }),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  toggleStatus: (id) => api.put(`/users/${id}/toggle-status`),
  toggleArchiveEdit: (id) => api.put(`/users/${id}/toggle-archive-edit`),
  resetPassword: (id, data) => api.put(`/users/${id}/reset-password`, data),
}

// Departments
export const departmentsAPI = {
  getAll: (params) => api.get('/departments', { params }),
  create: (data) => api.post('/departments', data),
  update: (id, data) => api.put(`/departments/${id}`, data),
  delete: (id) => api.delete(`/departments/${id}`)
}

// Master records
export const masterAPI = {
  upload: (formData, onProgress) => api.post('/master/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress
  }),
  search: (params) => api.get('/master/search', { params }),
  getBatches: (params) => api.get('/master/batches', { params }),
  deleteBatch: (batchId) => api.delete(`/master/batch/${batchId}`),
  lockBatch: (batchId) => api.put(`/master/batches/${batchId}/lock`),
  getBatchRecords: (batchId) => api.get(`/master/batch/${batchId}/records`),
  deleteRecord: (id) => api.delete(`/master/${id}`),
  inspectHeaders: (file) => {
    const fd = new FormData()
    fd.append('file', file)
    return api.post('/master/inspect-headers', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
  }
}

// Archive
export const archiveAPI = {
  submit: (data) => api.post('/archive/submit', data),
  getLog: (params) => api.get('/archive/log', { params }),
  getLogEntry: (id) => api.get(`/archive/log/${id}`),
  deleteEntry: (id) => api.delete(`/archive/log/${id}`),
  flagReview: (data) => api.post('/archive/flag-review', data),
  getReviewFlags: (params) => api.get('/archive/review-flags', { params }),
  resolveFlag: (id) => api.put(`/archive/review-flags/${id}/resolve`),
  updateLocation: (id, data) => api.patch(`/archive/log/${id}/location`, data)
}

// Reports
export const reportsAPI = {
  monthly: (params) => api.get('/reports/monthly', { params }),
  pending: (params) => api.get('/reports/pending', { params }),
  remarks: (params) => api.get('/reports/remarks', { params }),
  userActivity: (params) => api.get('/reports/user-activity', { params }),
  exportExcel: (params) => api.get('/reports/export/excel', { params, responseType: 'blob' }),
  exportPdf: (params) => api.get('/reports/export/pdf', { params, responseType: 'blob' }),
  generateMonthlyReport: (params) => api.get('/reports/generate-monthly-report', { params, responseType: 'blob' }),
  employeePerformance: (params) => api.get('/reports/employee-performance', { params }),
  exportEmployeePerformancePdf: (params) => api.get('/reports/employee-performance/pdf', { params, responseType: 'blob' })
}

// Audit
export const auditAPI = {
  getLogs: (params) => api.get('/audit', { params }),
  exportExcel: (params) => api.get('/audit/export/excel', { params, responseType: 'blob' })
}

// Documents (voucher attachments)
export const documentsAPI = {
  getForRecord: (recordId) => api.get(`/documents/${recordId}`),
  upload: (recordId, formData, onProgress) => api.post(`/documents/${recordId}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress
  }),
  download: (docId) => api.get(`/documents/file/${docId}`, { responseType: 'blob' }),
  delete: (docId) => api.delete(`/documents/${docId}`)
}

// User Guide
export const guideAPI = {
  downloadPdf: () => api.get('/guide/pdf', { responseType: 'blob' })
}

// Archive field configuration
export const archiveConfigAPI = {
  getConfig: (departmentId) => api.get(`/archive-config/${departmentId}`),
  updateConfig: (departmentId, data) => api.put(`/archive-config/${departmentId}`, data),
  getRemarks: (departmentId) => api.get('/archive-config/remarks', { params: { department_id: departmentId } }),
  addRemark: (data) => api.post('/archive-config/remarks', data),
  deleteRemark: (id) => api.delete(`/archive-config/remarks/${id}`),
  getSearchColumns: (departmentId) => api.get(`/archive-config/${departmentId}/search-columns`),
  updateSearchColumns: (departmentId, data) => api.put(`/archive-config/${departmentId}/search-columns`, data),
  getFieldKeys: () => api.get('/archive-config/field-keys')
}

export default api
