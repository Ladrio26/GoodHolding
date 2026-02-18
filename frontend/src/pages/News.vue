<template>
  <div class="news-page">
    <h1>News</h1>
    <p class="intro">Retrouvez ici les dernières modifications du jeu.</p>

    <div v-if="newsItems.length === 0" class="empty">Aucune actualité pour le moment.</div>

    <article
      v-for="item in newsItems"
      :key="item.id"
      class="news-card"
      :class="{ 'news-major': item.type === 'major' }"
    >
      <header class="news-header">
        <span class="news-date">{{ formatDate(item.publishedAt) }}</span>
        <span v-if="item.type === 'major'" class="news-type news-type-major">Majeur</span>
        <span v-else class="news-type news-type-minor">Mineur</span>
      </header>
      <h2 class="news-title">{{ item.title }}</h2>
      <ul class="news-items">
        <li v-for="(sub, idx) in item.items" :key="idx">
          <strong>{{ sub.title }}</strong> — {{ sub.description }}
        </li>
      </ul>
    </article>
  </div>
</template>

<script setup>
import { onMounted } from 'vue';
import { NEWS_ITEMS } from '../data/news.js';
import { useNewsStore } from '../stores/newsStore.js';

const newsStore = useNewsStore();
const newsItems = NEWS_ITEMS;

onMounted(() => {
  newsStore.initFromStorage();
  newsStore.markAsVisited();
});

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', {
    timeZone: 'Europe/Paris',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}
</script>

<style scoped>
.news-page {
  padding: 0.25rem 0 1rem;
  max-width: 720px;
  margin: 0 auto;
}

.news-page h1 {
  margin: 0 0 0.25rem 0;
  font-size: 1.25rem;
}

.intro {
  margin: 0 0 1rem 0;
  font-size: 0.95rem;
  color: var(--text-muted);
}

.empty {
  padding: 1rem;
  background: var(--bg-card);
  border-radius: 8px;
  color: var(--text-muted);
}

.news-card {
  margin-bottom: 1rem;
  padding: 0.75rem 1rem;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
}

.news-card.news-major {
  border-left: 4px solid var(--accent);
}

.news-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
}

.news-date {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.news-type {
  font-size: 0.7rem;
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
}

.news-type-major {
  background: rgba(129, 140, 248, 0.25);
  color: var(--accent-hover);
}

.news-type-minor {
  background: rgba(148, 163, 184, 0.2);
  color: var(--text-muted);
}

.news-title {
  margin: 0 0 0.5rem 0;
  font-size: 1rem;
  font-weight: 600;
}

.news-items {
  margin: 0;
  padding-left: 1.25rem;
}

.news-items li {
  margin-bottom: 0.35rem;
  font-size: 0.9rem;
  line-height: 1.4;
}

.news-items li:last-child {
  margin-bottom: 0;
}
</style>
