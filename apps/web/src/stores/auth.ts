import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { authApi } from '@/api/auth';
import type { User, AuthResponse } from '@/types';

export const useAuthStore = defineStore('auth', () => {
  // State
  const token = ref<string>(localStorage.getItem('token') || '');
  const user = ref<User | null>(null);
  const loading = ref(false);

  // Getters
  const isLoggedIn = computed(() => !!token.value && !!user.value);

  // Actions
  function setAuth(data: AuthResponse) {
    token.value = data.accessToken;
    user.value = data.user;
    localStorage.setItem('token', data.accessToken);
  }

  function clearAuth() {
    token.value = '';
    user.value = null;
    localStorage.removeItem('token');
  }

  async function login(email: string, password: string) {
    loading.value = true;
    try {
      const response = await authApi.login({ email, password });
      setAuth(response);
      return response;
    } finally {
      loading.value = false;
    }
  }

  async function register(email: string, password: string, name?: string) {
    loading.value = true;
    try {
      const response = await authApi.register({ email, password, name });
      setAuth(response);
      return response;
    } finally {
      loading.value = false;
    }
  }

  async function fetchUser() {
    if (!token.value) return;
    
    loading.value = true;
    try {
      const userData = await authApi.getMe();
      user.value = userData;
      return userData;
    } catch {
      clearAuth();
    } finally {
      loading.value = false;
    }
  }

  function logout() {
    clearAuth();
  }

  return {
    token,
    user,
    loading,
    isLoggedIn,
    login,
    register,
    fetchUser,
    logout,
  };
});
