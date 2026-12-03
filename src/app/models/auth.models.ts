export type UserRole = 'Administrador' | 'Veterinario' | 'Cliente';

export interface UserSession {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
}

/** Respuesta de /auth/login, /auth/register y /auth/me (PUT): el JWT y los datos públicos del usuario. */
export interface LoginResponse {
  token: string;
  user: UserSession;
}

export interface RegistrationData {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

export interface ProfileData {
  fullName: string;
  email: string;
  phone: string;
}

export interface ManagedUser extends UserSession {
  createdAt: string;
}

export interface UserFormValue {
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  password?: string;
}
