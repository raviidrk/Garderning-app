export interface LoginRequest {
  email: string;
  password: string;
}

export interface AccessTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface UserProfile {
  id: string;
  email: string | null;
  phone_number: string | null;
  first_name: string;
  last_name: string | null;
  is_active: boolean;
  roles: string[];
  created_at: string;
  modified_at: string;
}

export type AdminSessionStatus = 'authorized' | 'unauthenticated' | 'forbidden';
