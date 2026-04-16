import axiosInstance from './axiosInstance';

export const createClaim = (data) =>
  axiosInstance.post('/claims', data);

export const updateClaim = (id, data) =>
  axiosInstance.patch(`/claims/${id}`, data);

export const submitClaim = (id) =>
  axiosInstance.post(`/claims/${id}/submit`);

export const withdrawClaim = (id) =>
  axiosInstance.post(`/claims/${id}/withdraw`);

export const listClaims = (params) =>
  axiosInstance.get('/claims', { params });

export const getClaim = (id) =>
  axiosInstance.get(`/claims/${id}`);

export const uploadAttachment = (claimId, file) => {
  const formData = new FormData();
  formData.append('file', file);
  return axiosInstance.post(`/claims/${claimId}/attachments`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const deleteAttachment = (claimId, fileId) =>
  axiosInstance.delete(`/claims/${claimId}/attachments/${fileId}`);

export const getDashboard = () =>
  axiosInstance.get('/dashboard');
