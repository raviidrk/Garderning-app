
export interface Category {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  imageData?: string;
  imageContentType?: string;
  isActive: boolean;
  createdBy?: string;
  modifiedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CategoryApiDto {
  id: string;
  name: string;
  description?: string | null;
  image_data?: string | null;
  image_content_type?: string | null;
  image_url?: string | null;
  imageUrl?: string | null;
  is_active?: boolean | null;
  isActive?: boolean | null;
  created_by?: string | null;
  modified_by?: string | null;
  created_at?: string | null;
  createdAt?: string | null;
  updated_at?: string | null;
  updatedAt?: string | null;
}

export interface CategoryApiPayload {
  image_content_type: string | null;
  image_data: string | null;
  created_at: string;
  updated_at: string;
  name: string;
  description: string;
  is_active: boolean;
  created_by: string;
  modified_by: string;
}

export interface CategoryRequest {
  name: string;
  description?: string;
  imageUrl?: string;
  imageData?: string;
  imageContentType?: string;
  isActive: boolean;
  createdBy?: string;
  modifiedBy?: string;
  createdAt?: string;
}

export interface CategoryQuery {
  search?: string;
  activeOnly?: boolean;
}
