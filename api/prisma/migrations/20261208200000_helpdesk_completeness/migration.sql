-- CreateEnum
CREATE TYPE "KnowledgeProposalType" AS ENUM ('NEW', 'REVISION');

-- CreateEnum
CREATE TYPE "KnowledgeProposalStatus" AS ENUM ('PENDING', 'APPROVED', 'REVISION_REQUIRED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PolicyProposalType" AS ENUM ('SLA', 'CATEGORY');

-- CreateEnum
CREATE TYPE "PolicyProposalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "User"
ADD COLUMN "notificationPreferences" JSONB NOT NULL DEFAULT '{"ticket":true,"comment":true,"finished":true}';

-- AlterTable
ALTER TABLE "Escalation"
ADD COLUMN "instruction" TEXT;

-- AlterTable
ALTER TABLE "KnowledgeArticle"
ADD COLUMN "summary" VARCHAR(400);

-- AlterTable
ALTER TABLE "Asset"
ADD COLUMN "warrantyUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" VARCHAR(255) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeProposal" (
    "id" UUID NOT NULL,
    "type" "KnowledgeProposalType" NOT NULL,
    "articleId" UUID,
    "title" VARCHAR(200) NOT NULL,
    "content" TEXT NOT NULL,
    "categoryId" UUID NOT NULL,
    "reason" TEXT,
    "authorId" UUID NOT NULL,
    "status" "KnowledgeProposalStatus" NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KnowledgeProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PolicyProposal" (
    "id" UUID NOT NULL,
    "type" "PolicyProposalType" NOT NULL,
    "proposal" TEXT NOT NULL,
    "authorId" UUID NOT NULL,
    "status" "PolicyProposalStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PolicyProposal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_expiresAt_idx" ON "PasswordResetToken"("userId", "expiresAt");

-- CreateIndex
CREATE INDEX "KnowledgeProposal_status_createdAt_idx" ON "KnowledgeProposal"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PolicyProposal_status_createdAt_idx" ON "PolicyProposal"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeProposal" ADD CONSTRAINT "KnowledgeProposal_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "KnowledgeArticle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeProposal" ADD CONSTRAINT "KnowledgeProposal_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "KnowledgeCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeProposal" ADD CONSTRAINT "KnowledgeProposal_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PolicyProposal" ADD CONSTRAINT "PolicyProposal_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
