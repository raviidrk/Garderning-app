
export interface Category {
  id: string;
  slug: string;
  name: string;
  tamilName?: string;
  description?: string;
  imageUrl?: string;
  productCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CategoryRequest {
  name: string;
  tamilName?: string;
  description?: string;
  imageUrl?: string;
  isActive: boolean;
}

export interface CategoryQuery {
  search?: string;
  activeOnly?: boolean;
}
