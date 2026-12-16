export interface Subcategory {
  id?: string;
  categoryId?: string;
  name: string;
  description?: string;
  isActive: boolean;
  createdBy?: string;
  modifiedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubcategoryApiDto {
  id?: string | null;
  category_id?: string | null;
  categoryId?: string | null;
  name: string;
  description?: string | null;
  is_active?: boolean | null;
  isActive?: boolean | null;
  created_by?: string | null;
  modified_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SubcategoryApiPayload {
  id?: string;
  name: string;
  description: string;
  is_active: boolean;
}

export interface SubcategoryRequest {
  id?: string;
  name: string;
  description?: string;
  isActive?: boolean;
}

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
  subcategories?: Subcategory[];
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
  subcategories?: SubcategoryApiDto[] | null;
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
  subcategories: SubcategoryApiPayload[];
}

export interface CategoryUpdatePayload {
  image_content_type: string | null;
  image_data: string | null;
  created_at: string;
  updated_at: string;
  name: string;
  description: string;
  is_active: boolean;
  modified_by: string;
  subcategories: SubcategoryApiPayload[];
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
  subcategories?: SubcategoryRequest[];
}

export interface CategoryQuery {
  search?: string;
  activeOnly?: boolean;
}
