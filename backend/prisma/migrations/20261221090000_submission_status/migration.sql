BEGIN;

-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('PENDING', 'CONTACTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Enquiry" ADD COLUMN     "status" "EnquiryStatus" NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "status" "AppointmentStatus" NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE INDEX "Enquiry_status_createdAt_id_idx" ON "Enquiry"("status", "createdAt", "id");

-- CreateIndex
CREATE INDEX "Appointment_status_createdAt_id_idx" ON "Appointment"("status", "createdAt", "id");

COMMIT;
