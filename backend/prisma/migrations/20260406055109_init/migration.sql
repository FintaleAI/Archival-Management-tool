-- CreateEnum
CREATE TYPE "Role" AS ENUM ('super_admin', 'controller_admin', 'archival_user', 'hod_viewer');

-- CreateTable
CREATE TABLE "departments" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "department_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "can_edit_archive" BOOLEAN NOT NULL DEFAULT false,
    "last_login" TIMESTAMP(3),
    "created_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "master_records" (
    "id" SERIAL NOT NULL,
    "department_id" INTEGER NOT NULL,
    "financial_year" TEXT NOT NULL,
    "voucher_number" TEXT,
    "grn_number" TEXT,
    "invoice_number" TEXT,
    "invoice_date" TEXT,
    "vendor_name" TEXT,
    "vendor_code" TEXT,
    "po_number" TEXT,
    "amount" DOUBLE PRECISION,
    "transaction_date" TEXT,
    "description" TEXT,
    "document_type" TEXT,
    "cost_center" TEXT,
    "gl_account" TEXT,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "is_flagged_for_review" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_by" INTEGER,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "batch_id" TEXT,

    CONSTRAINT "master_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archive_log" (
    "id" SERIAL NOT NULL,
    "master_record_id" INTEGER NOT NULL,
    "department_id" INTEGER NOT NULL,
    "financial_year" TEXT NOT NULL,
    "voucher_number" TEXT,
    "grn_number" TEXT,
    "invoice_number" TEXT,
    "invoice_date" TEXT,
    "vendor_name" TEXT,
    "vendor_code" TEXT,
    "po_number" TEXT,
    "amount" DOUBLE PRECISION,
    "transaction_date" TEXT,
    "description" TEXT,
    "document_type" TEXT,
    "cost_center" TEXT,
    "gl_account" TEXT,
    "remarks" TEXT NOT NULL DEFAULT '',
    "archival_room_number" TEXT,
    "file_number" TEXT,
    "store_rack_details" TEXT,
    "archived_by" INTEGER NOT NULL,
    "archived_by_name" TEXT NOT NULL,
    "archive_date" TEXT NOT NULL,
    "archive_time" TEXT NOT NULL,
    "archived_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "archive_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_flags" (
    "id" SERIAL NOT NULL,
    "master_record_id" INTEGER NOT NULL,
    "marked_by" INTEGER NOT NULL,
    "marked_by_name" TEXT NOT NULL,
    "remarks" TEXT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "marked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "username" TEXT,
    "full_name" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT,
    "entity_id" TEXT,
    "details" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "upload_batches" (
    "id" SERIAL NOT NULL,
    "batch_id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "department_id" INTEGER,
    "financial_year" TEXT NOT NULL,
    "total_records" INTEGER NOT NULL DEFAULT 0,
    "success_records" INTEGER NOT NULL DEFAULT 0,
    "failed_records" INTEGER NOT NULL DEFAULT 0,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_by" INTEGER,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "upload_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_documents" (
    "id" SERIAL NOT NULL,
    "master_record_id" INTEGER NOT NULL,
    "filename" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "file_size" INTEGER,
    "mime_type" TEXT,
    "uploaded_by" INTEGER,
    "uploaded_by_name" TEXT,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "voucher_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dept_archive_config" (
    "id" SERIAL NOT NULL,
    "department_id" INTEGER NOT NULL,
    "field_key" TEXT NOT NULL,
    "field_label" TEXT NOT NULL,
    "field_type" TEXT NOT NULL DEFAULT 'text',
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dept_archive_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "predefined_remarks" (
    "id" SERIAL NOT NULL,
    "department_id" INTEGER,
    "remark_text" TEXT NOT NULL,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "predefined_remarks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dept_search_columns" (
    "id" SERIAL NOT NULL,
    "department_id" INTEGER NOT NULL,
    "field_key" TEXT NOT NULL,
    "field_label" TEXT NOT NULL,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "dept_search_columns_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "departments_name_key" ON "departments"("name");

-- CreateIndex
CREATE UNIQUE INDEX "departments_code_key" ON "departments"("code");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "upload_batches_batch_id_key" ON "upload_batches"("batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "dept_archive_config_department_id_field_key_key" ON "dept_archive_config"("department_id", "field_key");

-- CreateIndex
CREATE UNIQUE INDEX "dept_search_columns_department_id_field_key_key" ON "dept_search_columns"("department_id", "field_key");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_records" ADD CONSTRAINT "master_records_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_records" ADD CONSTRAINT "master_records_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archive_log" ADD CONSTRAINT "archive_log_master_record_id_fkey" FOREIGN KEY ("master_record_id") REFERENCES "master_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archive_log" ADD CONSTRAINT "archive_log_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archive_log" ADD CONSTRAINT "archive_log_archived_by_fkey" FOREIGN KEY ("archived_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_master_record_id_fkey" FOREIGN KEY ("master_record_id") REFERENCES "master_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_marked_by_fkey" FOREIGN KEY ("marked_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upload_batches" ADD CONSTRAINT "upload_batches_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upload_batches" ADD CONSTRAINT "upload_batches_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_documents" ADD CONSTRAINT "voucher_documents_master_record_id_fkey" FOREIGN KEY ("master_record_id") REFERENCES "master_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_documents" ADD CONSTRAINT "voucher_documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dept_archive_config" ADD CONSTRAINT "dept_archive_config_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dept_archive_config" ADD CONSTRAINT "dept_archive_config_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "predefined_remarks" ADD CONSTRAINT "predefined_remarks_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dept_search_columns" ADD CONSTRAINT "dept_search_columns_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
