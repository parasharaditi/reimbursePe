import axiosInstance from './axiosInstance';

export const getManagerClaims = (params) =>
  axiosInstance.get('/manager/claims', { params });

export const approveClaim = (id) =>
  axiosInstance.post(`/manager/claims/${id}/approve`);

export const rejectClaim = (id, reason) =>
  axiosInstance.post(`/manager/claims/${id}/reject`, { reason });
