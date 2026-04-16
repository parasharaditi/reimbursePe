import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../hooks/useAuth';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const LoginForm = () => {
  const { login, isLoggingIn } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema) });

  return (
    <form onSubmit={handleSubmit((d) => login(d))} className="space-y-4">
      <div>
        <label className="label">Email</label>
        <input
          type="email"
          className="input"
          autoComplete="email"
          {...register('email')}
        />
        {errors.email && <p className="error">{errors.email.message}</p>}
      </div>
      <div>
        <label className="label">Password</label>
        <input
          type="password"
          className="input"
          autoComplete="current-password"
          {...register('password')}
        />
      </div>
      <button type="submit" disabled={isLoggingIn} className="btn-primary w-full">
        {isLoggingIn ? 'Signing in…' : 'Sign In'}
      </button>
    </form>
  );
};

const AuthPage = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
    <div className="w-full max-w-md bg-white shadow-md rounded-xl p-8 space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-brand-900">ReimbursePe</h1>
        <p className="text-sm text-gray-500 mt-1">Employee Reimbursement Portal</p>
      </div>
      <LoginForm />
      <p className="text-xs text-center text-gray-400">
        Demo credentials — finance@reimburse.pe / manager1@reimburse.pe / emp1@reimburse.pe
        <br />
        Password: <strong>Password@123</strong>
      </p>
    </div>
  </div>
);

export default AuthPage;
