/*
  Warnings:

  - You are about to drop the column `password_hash` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `public_key` on the `users` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[did_address]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - Made the column `did_address` on table `users` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "users" DROP COLUMN "password_hash",
DROP COLUMN "public_key",
ADD COLUMN     "display_name" TEXT,
ADD COLUMN     "nonce" TEXT NOT NULL DEFAULT '',
ALTER COLUMN "email" DROP NOT NULL,
ALTER COLUMN "did_address" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "users_did_address_key" ON "users"("did_address");
