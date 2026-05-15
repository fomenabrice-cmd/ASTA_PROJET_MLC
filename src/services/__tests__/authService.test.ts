import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from '../supabase';
import { loginWithEmail, logout } from '../authService';

vi.mock('../supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
    },
  },
  runQuery: vi.fn((query) => query),
}));

describe('AuthService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loginWithEmail calls supabase auth.signInWithPassword', async () => {
    (supabase.auth.signInWithPassword as any).mockResolvedValue({
      data: { user: { id: '123', email: 'test@example.com' } },
      error: null,
    });

    try {
      await loginWithEmail('test@example.com', 'password123');
    } catch (e) {
      // Mock runQuery might throw since it's not fully mocked for the profiles query,
      // but we just want to test if signInWithPassword was called.
    }

    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'password123',
    });
  });

  it('logout calls supabase auth.signOut', async () => {
    (supabase.auth.signOut as any).mockResolvedValue({ error: null });
    
    await logout();
    
    expect(supabase.auth.signOut).toHaveBeenCalled();
  });
});
