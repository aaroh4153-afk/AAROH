export interface ProductReview {
  id: string
  productId: string
  authorName: string
  rating: number
  body: string
  images: string[]
  createdAt: string
  /** Reviewer holds an active AAROH Zpass. */
  premium: boolean
}

export interface ProductReviewFeed {
  reviews: ProductReview[]
  count: number
  average: number
}

export const REVIEW_LIMITS = {
  minWords: 3,
  maxWords: 40,
  /** Hard character cap so a review can never exceed the 40-word budget. */
  maxBody: 400,
  maxImages: 3,
  /** Longest data URL accepted per uploaded photo. */
  maxImageChars: 1_200_000,
}
