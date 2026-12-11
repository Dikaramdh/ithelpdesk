import { Router } from "express";
import { z } from "zod";
import { AuthError } from "../auth/service";
import { prisma } from "../db/prisma";
import { store, useInMemoryStore } from "../db/store";
import { requireAuth } from "../middleware/auth";

export const knowledgeRouter = Router();

knowledgeRouter.get("/categories", requireAuth, async (_request, response) => {
  if (useInMemoryStore()) {
    return response.json({ data: { categories: store.knowledgeCategories } });
  }
  let categories = await prisma.knowledgeCategory.findMany({
    select: { id: true, name: true, description: true },
    orderBy: { name: "asc" },
  });

  // Development databases may have the schema but not have been seeded yet.
  // Provision the standard Knowledge Base categories so the suggestion form
  // is usable immediately and the returned IDs are valid for submissions.
  if (categories.length === 0) {
    const defaults = [
      ["Panduan Dasar", "Panduan umum akun, email, dan aplikasi internal."],
      ["Jaringan & VPN", "Panduan koneksi Wi-Fi operasional dan VPN."],
      ["Perangkat Keras", "Troubleshooting laptop, printer, dan perangkat pendukung."],
    ] as const;
    for (const [name, description] of defaults) {
      await prisma.knowledgeCategory.upsert({
        where: { name },
        update: { description },
        create: { name, description },
      });
    }
    categories = await prisma.knowledgeCategory.findMany({
      select: { id: true, name: true, description: true },
      orderBy: { name: "asc" },
    });
  }
  response.json({ data: { categories } });
});

knowledgeRouter.get("/articles", requireAuth, async (request, response) => {
  const search = typeof request.query.search === "string" ? request.query.search.trim().toLowerCase() : "";
  const categoryId = typeof request.query.categoryId === "string" ? request.query.categoryId.trim() : "";

  if (useInMemoryStore()) {
    const articles = store.knowledgeArticles
      .filter((a) => a.status === "PUBLISHED")
      .filter((a) => !categoryId || a.categoryId === categoryId)
      .filter(
        (a) =>
          !search ||
          a.title.toLowerCase().includes(search) ||
          a.summary.toLowerCase().includes(search) ||
          a.content.toLowerCase().includes(search),
      )
      .map((a) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        summary: a.summary,
        content: a.content,
        category: {
          id: a.categoryId,
          name: store.knowledgeCategories.find((c) => c.id === a.categoryId)?.name ?? "Umum",
        },
        helpfulYes: a.helpfulYes,
        helpfulNo: a.helpfulNo,
        updatedAt: a.updatedAt,
      }));
    return response.json({ data: { articles } });
  }

  const rows = await prisma.knowledgeArticle.findMany({
    where: {
      status: "PUBLISHED",
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { summary: { contains: search, mode: "insensitive" } },
              { content: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      category: { select: { id: true, name: true } },
      feedback: { select: { helpful: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const articles = rows.map((a) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    summary: a.summary ?? a.content.slice(0, 140),
    content: a.content,
    category: a.category,
    helpfulYes: a.feedback.filter((f) => f.helpful).length,
    helpfulNo: a.feedback.filter((f) => !f.helpful).length,
    updatedAt: a.updatedAt.toISOString(),
  }));

  response.json({ data: { articles } });
});

knowledgeRouter.get("/articles/:slug", requireAuth, async (request, response) => {
  if (useInMemoryStore()) {
    const article = store.knowledgeArticles.find((a) => a.slug === request.params.slug && a.status === "PUBLISHED");
    if (!article) throw new AuthError("Artikel tidak ditemukan", 404, "ARTICLE_NOT_FOUND");
    return response.json({
      data: {
        article: {
          id: article.id,
          title: article.title,
          slug: article.slug,
          summary: article.summary,
          content: article.content,
          category: {
            id: article.categoryId,
            name: store.knowledgeCategories.find((c) => c.id === article.categoryId)?.name ?? "Umum",
          },
          helpfulYes: article.helpfulYes,
          helpfulNo: article.helpfulNo,
          updatedAt: article.updatedAt,
        },
      },
    });
  }

  const slug = String(request.params.slug);
  const article = await prisma.knowledgeArticle.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: {
      category: { select: { id: true, name: true } },
      feedback: { select: { helpful: true } },
    },
  });
  if (!article) throw new AuthError("Artikel tidak ditemukan", 404, "ARTICLE_NOT_FOUND");
  response.json({
    data: {
      article: {
        id: article.id,
        title: article.title,
        slug: article.slug,
        summary: article.summary ?? article.content.slice(0, 140),
        content: article.content,
        category: article.category,
        helpfulYes: article.feedback.filter((f) => f.helpful).length,
        helpfulNo: article.feedback.filter((f) => !f.helpful).length,
        updatedAt: article.updatedAt.toISOString(),
      },
    },
  });
});

knowledgeRouter.post("/articles/:id/feedback", requireAuth, async (request, response) => {
  const id = z.string().uuid().parse(request.params.id);
  const { helpful } = z.object({ helpful: z.boolean() }).parse(request.body);

  if (useInMemoryStore()) {
    const article = store.knowledgeArticles.find((a) => a.id === id);
    if (!article) throw new AuthError("Artikel tidak ditemukan", 404, "ARTICLE_NOT_FOUND");
    if (helpful) article.helpfulYes += 1;
    else article.helpfulNo += 1;
    return response.json({ data: { helpfulYes: article.helpfulYes, helpfulNo: article.helpfulNo } });
  }

  const article = await prisma.knowledgeArticle.findUnique({ where: { id } });
  if (!article) throw new AuthError("Artikel tidak ditemukan", 404, "ARTICLE_NOT_FOUND");
  await prisma.knowledgeFeedback.upsert({
    where: { articleId_userId: { articleId: id, userId: request.auth!.id } },
    update: { helpful },
    create: { articleId: id, userId: request.auth!.id, helpful },
  });
  const feedback = await prisma.knowledgeFeedback.findMany({ where: { articleId: id }, select: { helpful: true } });
  response.json({
    data: {
      helpfulYes: feedback.filter((f) => f.helpful).length,
      helpfulNo: feedback.filter((f) => !f.helpful).length,
    },
  });
});
