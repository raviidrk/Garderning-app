export interface ApiSuccessResponse {
  status: 'Success';
  msg: string;
}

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
  subcategory_id: string;
  category_id: string;
  name: string;
  description?: string | null;
  is_active: boolean;
  created_by?: string | null;
  modified_by?: string | null;
  created_at?: string | null;
  modified_at?: string | null;
}

export interface CategorySubcategoryCreatePayload {
  name: string;
  description?: string | null;
}

export interface CategorySubcategoryPatchPayload {
  subcategory_id?: string | null;
  name?: string | null;
  description?: string | null;
}

export interface SubcategoryCreatePayload {
  category_id: string;
  name: string;
  description?: string | null;
}

export interface SubcategoryUpdatePayload {
  category_id?: string | null;
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface SubcategoryRequest {
  id?: string;
  categoryId?: string;
  name?: string;
  description?: string | null;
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
  productCount?: number;
  subCategoryCount?: number;
  subcategories?: Subcategory[];
}

export interface CategoryApiDto {
  category_id: string;
  name: string;
  description?: string | null;
  image_data?: string | null;
  image_content_type?: string | null;
  is_active: boolean;
  created_by?: string | null;
  modified_by?: string | null;
  created_at?: string | null;
  modified_at?: string | null;
  product_count?: number;
  sub_category_count?: number;
  sub_categories?: SubcategoryApiDto[] | null;
}

export interface CategoryCreatePayload {
  image_content_type: string;
  image_data: string;
  name: string;
  description?: string | null;
  sub_categories?: CategorySubcategoryCreatePayload[];
}

export interface CategoryUpdatePayload {
  image_content_type?: string | null;
  image_data?: string | null;
  name?: string | null;
  description?: string | null;
  is_active?: boolean | null;
  sub_categories?: CategorySubcategoryPatchPayload[] | null;
}

export interface CategoryRequest {
  name?: string;
  description?: string | null;
  imageUrl?: string;
  imageData?: string | null;
  imageContentType?: string | null;
  isActive?: boolean;
  subcategories?: SubcategoryRequest[];
}

export interface CategoryQuery {
  search?: string;
  activeOnly?: boolean;
}

export interface SubcategoryQuery {
  categoryId?: string;
  activeOnly?: boolean;
}
