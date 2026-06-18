-- Extend medical records into first-class case records.
ALTER TABLE "medical_records"
ADD COLUMN "created_by_doctor_id" TEXT,
ADD COLUMN "facility_id" TEXT,
ADD COLUMN "title" TEXT,
ADD COLUMN "diagnosis_code" TEXT,
ADD COLUMN "diagnosis_description" TEXT,
ADD COLUMN "notes" TEXT,
ADD COLUMN "blockchain_tx_hash" TEXT;

CREATE TABLE "medical_record_attachments" (
    "id" TEXT NOT NULL,
    "record_id" TEXT NOT NULL,
    "uploaded_by_id" TEXT,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT,
    "file_size" INTEGER,
    "ipfs_cid" TEXT NOT NULL,
    "ipfs_url" TEXT NOT NULL,
    "description" TEXT,
    "blockchain_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medical_record_attachments_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "medical_records"
ADD CONSTRAINT "medical_records_created_by_doctor_id_fkey"
FOREIGN KEY ("created_by_doctor_id") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "medical_records"
ADD CONSTRAINT "medical_records_facility_id_fkey"
FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "medical_record_attachments"
ADD CONSTRAINT "medical_record_attachments_record_id_fkey"
FOREIGN KEY ("record_id") REFERENCES "medical_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "medical_record_attachments"
ADD CONSTRAINT "medical_record_attachments_uploaded_by_id_fkey"
FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "medical_records_patient_id_idx" ON "medical_records"("patient_id");
CREATE INDEX "medical_records_created_by_doctor_id_idx" ON "medical_records"("created_by_doctor_id");
CREATE INDEX "medical_records_created_at_idx" ON "medical_records"("created_at");
CREATE INDEX "medical_record_attachments_record_id_idx" ON "medical_record_attachments"("record_id");
