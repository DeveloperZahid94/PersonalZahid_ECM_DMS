export interface Product {
  id: string;
  name: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  sku: string;
  price: number;
  compareAtPrice?: number;
  stockQuantity: number;
  lowStockThreshold: number;
  categoryId: string;
  categoryName?: string;
  taxClassId?: string;
  taxClassName?: string;
  taxRatePercent?: number;
  hsnCode?: string;
  isTaxable?: boolean;
  isFeatured: boolean;
  isActive: boolean;
  images: ProductImage[];
  createdAt: Date;
  updatedAt?: Date;
}

export interface ProductDto {
  id: string;
  name: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  sku: string;
  price: number;
  compareAtPrice?: number;
  stock?: number;  // Backend sends 'stock' - optional for backward compatibility
  stockQuantity: number;  // Frontend uses this - mapped from 'stock' if present
  lowStockThreshold: number;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;  // Optional category slug for routing
  taxClassId?: string;
  taxClassName?: string;
  taxRatePercent?: number;
  hsnCode?: string;
  isTaxable?: boolean;
  sizeChartId?: string | null;
  sizeChartName?: string | null;
  isFeatured: boolean;
  isActive: boolean;
  images: ProductImageDto[];
  colors: ProductColorDto[];
  sizes: ProductSizeDto[];
  createdAt: string;
  updatedAt?: string;
}

export interface ProductSaveDto {
  name: string;
  slug?: string;
  description?: string;
  shortDescription?: string;
  sku: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  lowStockThreshold?: number;
  categoryId: string;
  taxClassId?: string | null;
  hsnCode?: string;
  isTaxable?: boolean;
  sizeChartId?: string | null;
  isFeatured?: boolean;
  isActive?: boolean;
  images?: ProductImageSaveDto[];
  colors?: ProductColorSaveDto[];
  sizes?: ProductSizeSaveDto[];
}

export interface ProductImage {
  id: string;
  productId: string;
  imageUrl: string;
  altText?: string;
  displayOrder: number;
  isPrimary: boolean;
}

export interface ProductImageDto {
  id: string;
  productId: string;
  imageUrl: string;
  altText?: string;
  displayOrder: number;
  isPrimary: boolean;
}

export interface ProductImageSaveDto {
  imageUrl: string;
  altText?: string;
  displayOrder?: number;
  isPrimary?: boolean;
}

export interface ProductColorDto {
  id: string;
  productId: string;
  name: string;
  colorCode: string;
  displayOrder: number;
}

export interface ProductColorSaveDto {
  name: string;
  colorCode: string;
  displayOrder?: number;
}

export interface ProductSizeDto {
  id: string;
  productId: string;
  name: string;
  displayOrder: number;
  stock: number;
}

export interface ProductSizeSaveDto {
  name: string;
  displayOrder?: number;
  stock: number;
}

export interface ProductListResponse {
  success: boolean;
  data: {
    products: ProductDto[];
    totalCount: number;
  };
  message?: string;
}

export interface ProductResponse {
  success: boolean;
  data: ProductDto;
  message?: string;
}

export interface LowStockProduct {
  id: string;
  name: string;
  sku: string;
  stockQuantity: number;
  lowStockThreshold: number;
  categoryName?: string;
}
