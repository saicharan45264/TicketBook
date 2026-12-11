-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "selected_seats" TEXT[] DEFAULT ARRAY[]::TEXT[];
