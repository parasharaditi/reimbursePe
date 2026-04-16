import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';
import { login as loginApi, logout as logoutApi, register as registerApi } from '../api/auth.api';

export const useAuth = () => {
  const navigate = useNavigate();
  const { setAuth, clearAuth, user, accessToken } = useAuthStore();

  const loginMutation = useMutation({
    mutationFn: ({ email, password }) => loginApi(email, password),
    onSuccess: ({ data }) => {
      setAuth(data.data.user, data.data.accessToken);
      const role = data.data.user.role;
      if (role === 'employee') navigate('/employee/dashboard');
      else if (role === 'manager') navigate('/manager/dashboard');
      else if (role === 'finance') navigate('/finance/dashboard');
    },
    onError: (err) => {
      toast.error(err.response?.data?.error?.message || 'Login failed');
    },
  });

  const registerMutation = useMutation({
    mutationFn: (formData) => registerApi(formData),
    onSuccess: ({ data }) => {
      setAuth(data.data.user, data.data.accessToken);
      navigate('/employee/dashboard');
    },
    onError: (err) => {
      toast.error(err.response?.data?.error?.message || 'Registration failed');
    },
  });

  const logoutMutation = useMutation({
    mutationFn: logoutApi,
    onSettled: () => {
      clearAuth();
      navigate('/login');
    },
  });

  return {
    user,
    accessToken,
    isAuthenticated: !!accessToken,
    login: loginMutation.mutate,
    isLoggingIn: loginMutation.isPending,
    register: registerMutation.mutate,
    isRegistering: registerMutation.isPending,
    logout: logoutMutation.mutate,
  };
};
