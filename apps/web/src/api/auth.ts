import request from '@/utils/request';
import type { AuthResponse, User } from '@/types';

export interface LoginData {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  name?: string;
}

export const authApi = {
  login(data: LoginData): Promise<AuthResponse> {
    return request.post('/auth/login', data);
  },

  register(data: RegisterData): Promise<AuthResponse> {
    return request.post('/auth/register', data);
  },

  getMe(): Promise<User> {
    return request.get('/auth/me');
  },
};
