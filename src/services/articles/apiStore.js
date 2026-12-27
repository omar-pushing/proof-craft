import { createStore, useStore } from '@/lib/store.js';
import { toast } from '@/state/toast.js';

/**
 * Newsletter articles backed by the production content API when VITE_API_URL is
 * configured; otherwise falls back to this browser's localStorage so previews still work.
 * Images are stored as data URLs in the database (see backend article routes).
 */
const KEY = 'pc:newsletter:articles';
export const DEFAULT_NEWSLETTER_CATEGORIES = [];
const STORE_VERSION = 2;
const store = createStore({ articles: [], categories: DEFAULT_NEWSLETTER_CATEGORIES }, { key: KEY, version: STORE_VERSION });

const apiBase = import.meta.env.VITE_API_URL || '';
const useApi = !!apiBase;

async function apiFetch(path, options = {}) {
  const res = await fetch(`${apiBase}${path}`, { credentials: 'include', headers: { 'Content-Type': 'application/json', ...options.headers }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Article request failed.'), { code: data.code, status: res.status });
  return data;
}

const mapArticle = (row) => (row ? {
  ...row,
  sections: Array.isArray(row.sections) ? row.sections : [],
  quote: row.quote || '',
  tool: Array.isArray(row.tool) ? row.tool : null,
  cover: row.cover || 'a',
  imageAlt: row.imageAlt || '',
  publishedAt: row.publishedAt ? Date.parse(row.publishedAt) : 0,
} : row);

export async function loadArticlesFromApi() {
  let items = [];
  try {
    items = (await apiFetch('/admin/articles')).items || [];
  } catch {
    items = (await apiFetch('/articles')).items || [];
  }
  let categories = [];
  try {
    categories = (await apiFetch('/article-categories')).items || [];
  } catch { /* keep local categories */ }
  store.set({ articles: items.map(mapArticle), categories });
}

if (typeof window !== 'undefined') {
  if (useApi) loadArticlesFromApi().catch(() => {});
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY || !event.newValue || useApi) return;
    try { const value = JSON.parse(event.newValue); if (value.v === STORE_VERSION && Array.isArray(value.d?.articles)) store.replace({ articles: value.d.articles, categories: Array.isArray(value.d?.categories) ? value.d.categories : DEFAULT_NEWSLETTER_CATEGORIES }); } catch { /* ignore invalid external data */ }
  });
}

export const useNewsletterArticles = () => useStore(store, (state) => state.articles);
export const useNewsletterCategories = () => useStore(store, (state) => state.categories);
export const listNewsletterArticles = () => store.get().articles;

export function saveNewsletterArticle(article) {
  const next = [article, ...store.get().articles.filter((item) => item.slug !== article.slug)];
  store.set({ articles: next });
  if (useApi) {
    apiFetch('/admin/articles', {
      method: 'POST',
      body: JSON.stringify({
        slug: article.slug, title: article.title, dek: article.dek || '', image: article.image || null,
        imageAlt: article.imageAlt || '', tag: article.tag || '', categoryId: article.categoryId || null,
        mins: article.mins || 5, published: !!article.published, sections: article.sections || [],
        quote: article.quote || '', tool: article.tool || null, cover: article.cover || 'a',
      }),
    }).then(() => loadArticlesFromApi()).catch(() => toast('Saved on this device only — server publish failed.'));
  }
  return article;
}

export function removeNewsletterArticle(slug) {
  store.set({ articles: store.get().articles.filter((item) => item.slug !== slug) });
  if (useApi) {
    apiFetch(`/admin/articles/${encodeURIComponent(slug)}`, { method: 'DELETE' })
      .then(() => loadArticlesFromApi())
      .catch(() => toast('Removed on this device only — server delete failed.'));
  }
}

export function saveNewsletterCategory(category) {
  const name = String(category.name || '').trim().slice(0, 40);
  if (!name || store.get().categories.some((item) => item.name.toLowerCase() === name.toLowerCase())) return false;
  store.set({ categories: [...store.get().categories, { ...category, name }] });
  if (useApi) {
    apiFetch('/admin/article-categories', { method: 'POST', body: JSON.stringify({ id: category.id, name, icon: category.icon, tone: category.tone }) })
      .then(() => loadArticlesFromApi())
      .catch(() => toast('Category saved on this device only — server save failed.'));
  }
  return true;
}

export function removeNewsletterCategory(id) {
  const state = store.get();
  if (!state.categories.some((item) => item.id === id) || state.articles.some((article) => article.categoryId === id)) return false;
  store.set({ categories: state.categories.filter((item) => item.id !== id) });
  if (useApi) {
    apiFetch(`/admin/article-categories/${encodeURIComponent(id)}`, { method: 'DELETE' })
      .then(() => loadArticlesFromApi())
      .catch(() => toast('Removed on this device only — server delete failed.'));
  }
  return true;
}
