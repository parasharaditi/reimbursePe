import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import * as claimsApi from '../api/claims.api';
import * as managerApi from '../api/manager.api';
import * as financeApi from '../api/finance.api';

// ── Employee ──────────────────────────────────────────────────────────────────

export const useEmployeeClaims = (params) =>
  useQuery({
    queryKey: ['claims', params],
    queryFn: () => claimsApi.listClaims(params).then((r) => r.data.data),
  });

export const useClaim = (id) =>
  useQuery({
    queryKey: ['claim', id],
    queryFn: () => claimsApi.getClaim(id).then((r) => r.data.data),
    enabled: !!id,
  });

export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: () => claimsApi.getDashboard().then((r) => r.data.data),
    staleTime: 2 * 60 * 1000,
  });

export const useCreateClaim = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: claimsApi.createClaim,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['claims'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Draft claim created');
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || 'Failed to create claim'),
  });
};

export const useSubmitClaim = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => claimsApi.submitClaim(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['claims'] });
      qc.invalidateQueries({ queryKey: ['claim', id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Claim submitted successfully');
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || 'Submit failed'),
  });
};

export const useWithdrawClaim = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => claimsApi.withdrawClaim(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['claims'] });
      qc.invalidateQueries({ queryKey: ['claim', id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Claim withdrawn');
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || 'Withdraw failed'),
  });
};

// ── Manager ───────────────────────────────────────────────────────────────────

export const useManagerClaims = (params) =>
  useQuery({
    queryKey: ['manager-claims', params],
    queryFn: () => managerApi.getManagerClaims(params).then((r) => r.data.data),
  });

export const useManagerApprove = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => managerApi.approveClaim(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manager-claims'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Claim approved');
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || 'Approve failed'),
  });
};

export const useManagerReject = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => managerApi.rejectClaim(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manager-claims'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Claim rejected');
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || 'Reject failed'),
  });
};

// ── Finance ───────────────────────────────────────────────────────────────────

export const useFinanceClaims = (params) =>
  useQuery({
    queryKey: ['finance-claims', params],
    queryFn: () => financeApi.getFinanceClaims(params).then((r) => r.data.data),
  });

export const useReports = (params) =>
  useQuery({
    queryKey: ['finance-reports', params],
    queryFn: () => financeApi.getReports(params).then((r) => r.data.data),
  });

export const useFinanceApprove = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, amountApproved }) =>
      financeApi.financeApproveClaim(id, amountApproved),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance-claims'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Claim settled');
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || 'Approve failed'),
  });
};

export const useFinanceReject = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }) => financeApi.financeRejectClaim(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance-claims'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Claim rejected');
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || 'Reject failed'),
  });
};
