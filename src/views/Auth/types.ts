export type UserRole = 'admin' | 'secretary' | 'personnel' | 'student' | 'intern';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  centerId?: string | null;
  customRoleKey?: string | null;
  customRoleLabel?: string | null;
  password?: string;
  avatar?: string;
}
