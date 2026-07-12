import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import {
  ReviewDto,
  ReviewCreateDto,
  ReviewApprovalDto,
  ReviewListResponse,
  ReviewResponse
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  private endpoint = 'reviews';

  constructor(private api: ApiService) {}

  // Map backend reviewText to frontend comment field
  private mapReview(review: any): ReviewDto {
    return {
      ...review,
      comment: review.reviewText || review.comment || ''
    };
  }

  private mapReviews(reviews: any[]): ReviewDto[] {
    return reviews?.map(r => this.mapReview(r)) || [];
  }

  getAll(): Observable<ReviewListResponse> {
    return this.api.get<ReviewListResponse>(this.endpoint).pipe(
      map(response => ({
        ...response,
        data: {
          ...response.data,
          reviews: this.mapReviews(response.data?.reviews)
        }
      }))
    );
  }

  getByProduct(productId: string): Observable<ReviewListResponse> {
    return this.api.get<ReviewListResponse>(`${this.endpoint}/product/${productId}`).pipe(
      map(response => ({
        ...response,
        data: {
          ...response.data,
          reviews: this.mapReviews(response.data?.reviews)
        }
      }))
    );
  }

  getPendingReviews(): Observable<ReviewListResponse> {
    return this.api.get<ReviewListResponse>(`${this.endpoint}/pending`).pipe(
      map(response => ({
        ...response,
        data: {
          ...response.data,
          reviews: this.mapReviews(response.data?.reviews)
        }
      }))
    );
  }

  /**
   * Approved reviews for a product (public). The product endpoint returns
   * `{ success, data: ReviewDto[], count }` — data is a bare array, not the
   * `{ reviews, totalCount }` envelope used by the admin list endpoints.
   */
  getProductReviews(productId: string): Observable<ReviewDto[]> {
    return this.api.get<any>(`${this.endpoint}/product/${productId}`).pipe(
      map(response => this.mapReviews(response?.data))
    );
  }

  /** Submit a new review (Customer only; created as pending approval). */
  createReview(review: ReviewCreateDto): Observable<ReviewResponse> {
    return this.api.post<ReviewResponse>(this.endpoint, review);
  }

  approveReview(id: string, approval: ReviewApprovalDto): Observable<ReviewResponse> {
    return this.api.put<ReviewResponse>(`${this.endpoint}/${id}/approve`, approval);
  }

  delete(id: string): Observable<any> {
    return this.api.delete(`${this.endpoint}/${id}`);
  }
}
