export interface BannerDto {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl: string;
  buttonText?: string;
  buttonLink?: string;
  secondaryButtonText?: string;
  secondaryButtonLink?: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BannerSaveDto {
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl: string;
  buttonText?: string;
  buttonLink?: string;
  secondaryButtonText?: string;
  secondaryButtonLink?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface BannerSettingsDto {
  id: string;
  useCarousel: boolean;
  autoPlayInterval: number;
  showIndicators: boolean;
  showArrows: boolean;
  updatedAt: string;
}

export interface BannerSettingsSaveDto {
  useCarousel: boolean;
  autoPlayInterval: number;
  showIndicators: boolean;
  showArrows: boolean;
}

export interface BannerPageDto {
  banners: BannerDto[];
  settings: BannerSettingsDto;
}
