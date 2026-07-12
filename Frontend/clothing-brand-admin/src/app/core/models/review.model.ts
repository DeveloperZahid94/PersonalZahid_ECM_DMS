export interface Review {
  id: string;
  productId: string;
  productName?: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  rating: number;
  title?: string;
  comment: string;
  reviewText?: string;  // Backend field name
  isApproved: boolean;
  isVerifiedPurchase: boolean;
  adminNotes?: string;
  createdAt: Date;
  updatedAt?: Date;
}

export interface ReviewDto {
  id: string;
  productId: string;
  productName?: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  rating: number;
  title?: string;
  comment: string;
  reviewText?: string;  // Backend field name
  isApproved: boolean;
  isVerifiedPurchase: boolean;
  adminNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ReviewCreateDto {
  productId: string;
  rating: number;
  title?: string;
  reviewText: string;
}

export interface ReviewApprovalDto {
  isApproved: boolean;
  adminNotes?: string;
}

export interface ReviewListResponse {
  success: boolean;
  data: {
    reviews: ReviewDto[];
    totalCount: number;
  };
  message?: string;
}

export interface ReviewResponse {
  success: boolean;
  data: ReviewDto;
  message?: string;
}
