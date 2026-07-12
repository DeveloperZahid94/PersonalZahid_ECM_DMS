export interface TaxClassDto {
  id: string;
  name: string;
  ratePercent: number;
  description?: string;
  isActive: boolean;
  productCount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface TaxClassSaveDto {
  name: string;
  ratePercent: number;
  description?: string;
  isActive: boolean;
}

export interface TaxClassListResponse {
  success: boolean;
  data: TaxClassDto[];
  count: number;
  message?: string;
}

export interface TaxClassResponse {
  success: boolean;
  data: TaxClassDto;
  message?: string;
}
