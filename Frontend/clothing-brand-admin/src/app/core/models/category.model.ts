export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  isActive: boolean;
  displayOrder: number;
  productCount?: number;
  createdAt: Date;
  updatedAt?: Date;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  isActive: boolean;
  displayOrder: number;
  productCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CategorySaveDto {
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  isActive?: boolean;
  displayOrder?: number;
}

export interface CategoryListResponse {
  success: boolean;
  data: CategoryDto[];
  count: number;
  message?: string;
}

export interface CategoryResponse {
  success: boolean;
  data: CategoryDto;
  message?: string;
}
