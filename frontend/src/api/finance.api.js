import axiosInstance from './axiosInstance';

export const getFinanceClaims = (params) =>
  axiosInstance.get('/finance/claims', { params });

export const financeApproveClaim = (id, amountApproved) =>
  axiosInstance.post(`/finance/claims/${id}/approve`, { amountApproved });

export const financeRejectClaim = (id, reason) =>
  axiosInstance.post(`/finance/claims/${id}/reject`, { reason });

export const getReports = (params) =>
  axiosInstance.get('/finance/reports', { params });

export const exportCSV = (params) =>
  axiosInstance.get('/finance/export', {
    params,
    responseType: 'blob',
  });
