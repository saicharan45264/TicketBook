-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('NONE', 'PENDING', 'REFUNDED', 'FAILED');

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "razorpay_refund_id" TEXT,
ADD COLUMN     "refund_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "refund_status" "RefundStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "refunded_at" TIMESTAMP(3);
