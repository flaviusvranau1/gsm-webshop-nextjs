"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requireStaff } from "@/lib/auth/admin";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";

/** Review submission (public, moderated) + admin moderation. */

const reviewSchema = z.object({
  productId: z.string().min(1),
  slug: z.string().min(1),
  authorName: z.string().trim().min(2, "Numele este obligatoriu").max(60),
  email: z.string().trim().email("Email invalid"),
  rating: z.coerce.number().int().min(1).max(5),
  text: z.string().trim().min(10, "Scrie măcar 10 caractere").max(2000),
  // honeypot: bots fill every field; humans never see this one
  website: z.string().max(0).optional().or(z.literal("")),
});

export interface ReviewState {
  ok?: boolean;
  error?: string;
}

export async function submitReviewAction(
  _prev: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  try {
    await rateLimit("review", 3);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
  }
  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { productId, slug, authorName, email, rating, text } = parsed.data;

  // "Verified buyer": a delivered order with this email contains the product.
  const delivered = await db.order.findFirst({
    where: {
      email: email.toLowerCase(),
      orderStatus: "LIVRATA",
      items: { some: { variant: { productId } } },
    },
    select: { id: true },
  });

  await db.review.create({
    data: {
      productId,
      authorName,
      email: email.toLowerCase(),
      rating,
      text,
      verified: Boolean(delivered),
    },
  });
  revalidatePath(`/p/${slug}`);
  return { ok: true };
}

export async function moderateReviewAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const reviewId = String(formData.get("reviewId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!reviewId || !["APROBATA", "RESPINSA"].includes(decision)) return;
  const review = await db.review.update({
    where: { id: reviewId },
    data: { status: decision },
  });
  await audit(session, "review.moderate", review.productId, `${decision}: ${review.authorName}`);
  revalidatePath("/admin/recenzii");
}
