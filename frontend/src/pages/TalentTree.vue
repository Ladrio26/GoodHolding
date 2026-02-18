<template>
  <div class="page">
    <h1>🌳 Arbre de talents</h1>

    <p class="points">
      <strong>Points disponibles :</strong> {{ treeStore.talentPoints }}
    </p>

    <p v-if="treeStore.error" class="error">{{ treeStore.error }}</p>
    <p v-else-if="treeStore.loading" class="loading">Chargement…</p>

    <div v-else class="tree-container" ref="treeContainerRef">
      <section v-for="branch in branches" :key="branch.key" class="branch-section">
        <h2 class="branch-title">{{ branch.name }}</h2>

        <div class="tree-inverted">
          <div
            v-for="(row, rowIndex) in getRowsForBranch(branch.key)"
            :key="branch.key + '-row-' + rowIndex"
            class="tree-row-wrap"
          >
            <svg
              v-if="rowIndex > 0 && connectorEdges[branch.key + '-' + rowIndex]?.length > 0"
              class="tree-connectors"
              width="100%"
              height="32"
              preserveAspectRatio="none"
            >
              <defs>
                <marker
                  :id="'arrow-' + branch.key + '-' + rowIndex"
                  markerWidth="10"
                  markerHeight="7"
                  refX="9"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 10 3.5, 0 7" fill="var(--border)" />
                </marker>
              </defs>
              <g
                v-for="(edge, ei) in connectorEdges[branch.key + '-' + rowIndex]"
                :key="'e-' + edge.fromId + '-' + edge.toId"
              >
                <line
                  :x1="edge.x1"
                  :y1="0"
                  :x2="edge.x2"
                  :y2="32"
                  stroke="var(--border)"
                  stroke-width="2"
                  :marker-end="'url(#arrow-' + branch.key + '-' + rowIndex + ')'"
                />
              </g>
            </svg>
            <div class="tree-row" :class="{ 'tree-row-roots': rowIndex === 0 }">
              <div
                v-for="node in row"
                :key="node.id"
                class="node-card"
                :data-node-id="node.id"
                :class="{
                  locked: isHoldingDisabled(node) || node.locked,
                  unlocked: !isHoldingDisabled(node) && node.unlocked,
                  owned: node.owned,
                  'branch-disabled': isHoldingDisabled(node),
                  purchasable: !isHoldingDisabled(node) && !node.owned && node.unlocked && !node.locked && treeStore.talentPoints >= 1,
                }"
                @click="onNodeClick(node)"
              >
                <h3>{{ node.name }}</h3>
                <p v-if="node.description && !isHoldingDisabled(node)" class="description">{{ node.description }}</p>
                <p v-else-if="isHoldingDisabled(node)" class="description coming-soon">Bientôt disponible</p>
                <p class="cost">1 point</p>
                <span v-if="isHoldingDisabled(node)" class="badge locked">À venir</span>
                <span v-else-if="node.owned" class="badge owned">Acheté</span>
                <span v-else-if="node.unlocked" class="badge unlocked">Disponible</span>
                <span v-else class="badge locked">Verrouillé</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <div class="reset-area">
      <p class="reset-cost">
        Réinitialiser : {{ formatEuros(resetCost.euros_cents) }} € et {{ formatNumber(resetCost.skill) }} comp.
        <span v-if="treeStore.resetCount > 0">(×{{ treeStore.resetCount + 1 }})</span>
      </p>
      <button
        type="button"
        class="btn-reset"
        :disabled="!canReset"
        @click="onReset"
      >
        Réinitialiser les talents
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch, nextTick } from 'vue';
import { useTalentTreeStore } from '../stores/talentTreeStore.js';
import { useGameStore } from '../stores/gameStore.js';

const treeStore = useTalentTreeStore();
const gameStore = useGameStore();
const treeContainerRef = ref(null);

const branches = [
  { key: 'production', name: 'Production' },
  { key: 'projects', name: 'Projets' },
  { key: 'holding', name: 'Holding' },
];

const HOLDING_BRANCH_DISABLED = false;

function isHoldingDisabled(node) {
  return HOLDING_BRANCH_DISABLED && node.branch === 'holding';
}

/** Prérequis → talent : required_talent_id mène à talent_id */
function buildChildMap(nodes) {
  const childMap = new Map();
  for (const n of nodes) {
    const reqs = n.required_talent_ids ?? [];
    for (const rid of reqs) {
      if (!childMap.has(rid)) childMap.set(rid, []);
      childMap.get(rid).push(n.id);
    }
  }
  return childMap;
}

/** Niveau de chaque nœud : 0 = racine, 1 = après racines, etc. */
function computeDepths(nodes) {
  const depthById = new Map();
  const reqByTalent = new Map();
  for (const n of nodes) {
    reqByTalent.set(n.id, n.required_talent_ids ?? []);
  }
  function depth(id) {
    if (depthById.has(id)) return depthById.get(id);
    const reqs = reqByTalent.get(id) ?? [];
    if (reqs.length === 0) {
      depthById.set(id, 0);
      return 0;
    }
    const d = 1 + Math.max(...reqs.map((r) => depth(r)));
    depthById.set(id, d);
    return d;
  }
  for (const n of nodes) depth(n.id);
  return depthById;
}

/** Pour une branche : lignes de nœuds, racines (déblocables dès le début) en haut. */
function getRowsForBranch(branchKey) {
  const nodes = (treeStore.nodes ?? []).filter((n) => n.branch === branchKey);
  if (nodes.length === 0) return [];
  const depthById = computeDepths(nodes);
  const byDepth = new Map();
  for (const n of nodes) {
    const d = depthById.get(n.id) ?? 0;
    if (!byDepth.has(d)) byDepth.set(d, []);
    byDepth.get(d).push(n);
  }
  const depths = Array.from(byDepth.keys()).sort((a, b) => a - b);
  for (const d of depths) {
    byDepth.get(d).sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || a.id - b.id);
  }
  return depths.map((d) => byDepth.get(d));
}

/** Positions des nœuds par id (x, y relatifs à la section, sectionKey). */
const nodePositions = ref({});
/** Arêtes avec coordonnées pour le SVG (mis à jour après mesure). */
const connectorEdges = ref({});

function computeConnectorEdges() {
  const pos = nodePositions.value;
  const out = {};
  for (const branch of branches) {
    const rows = getRowsForBranch(branch.key);
    for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
      const prevRow = rows[rowIndex - 1];
      const currRow = rows[rowIndex];
      const edges = [];
      for (const child of currRow) {
        const reqs = child.required_talent_ids ?? [];
        for (const parentId of reqs) {
          if (!prevRow.some((n) => n.id === parentId)) continue;
          const fromPos = pos[parentId];
          const toPos = pos[child.id];
          if (fromPos && toPos && fromPos.sectionKey === branch.key && toPos.sectionKey === branch.key) {
            edges.push({
              fromId: parentId,
              toId: child.id,
              x1: fromPos.x + fromPos.w / 2,
              y1: 0,
              x2: toPos.x + toPos.w / 2,
              y2: 32,
            });
          }
        }
      }
      out[branch.key + '-' + rowIndex] = edges;
    }
  }
  connectorEdges.value = out;
}

function updateNodePositions() {
  if (!treeContainerRef.value) return;
  const container = treeContainerRef.value;
  const containerRect = container.getBoundingClientRect();
  const sections = container.querySelectorAll('.branch-section');
  const next = {};
  sections.forEach((section, i) => {
    const branchKey = branches[i]?.key;
    if (!branchKey) return;
    const sectionRect = section.getBoundingClientRect();
    const cards = section.querySelectorAll('.node-card[data-node-id]');
    cards.forEach((el) => {
      const id = Number(el.getAttribute('data-node-id'));
      const r = el.getBoundingClientRect();
      next[id] = {
        x: r.left - sectionRect.left,
        y: r.top - sectionRect.top,
        w: r.width,
        h: r.height,
        sectionKey: branchKey,
      };
    });
  });
  nodePositions.value = next;
  computeConnectorEdges();
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', () => nextTick(updateNodePositions));
  }
  treeStore.fetchTree().then(() => {
    nextTick(() => setTimeout(updateNodePositions, 50));
  }).catch(() => {});
});

watch(
  () => treeStore.nodes,
  () => nextTick(() => setTimeout(updateNodePositions, 30)),
  { deep: true }
);

watch(treeContainerRef, (el) => {
  if (el) nextTick(() => setTimeout(updateNodePositions, 30));
});

const resetCost = computed(() => treeStore.resetCost);

const canReset = computed(() => {
  const c = treeStore.resetCost;
  const eurosCents = (gameStore.euros ?? 0) * 100;
  const skill = gameStore.skill ?? 0;
  return treeStore.nodes.some((n) => n.owned) && eurosCents >= (c.euros_cents ?? 0) && skill >= (c.skill ?? 0);
});

function formatEuros(cents) {
  return Math.round(Number(cents ?? 0) / 100).toLocaleString('fr-FR');
}

function formatNumber(num) {
  return Number(num ?? 0).toLocaleString('fr-FR');
}

async function onNodeClick(node) {
  if (isHoldingDisabled(node) || node.owned || node.locked) return;
  if (treeStore.talentPoints < 1) return;
  treeStore.error = null;
  try {
    await treeStore.buyNode(node.id);
    await nextTick(updateNodePositions);
  } catch {
    // error in store
  }
}

function onReset() {
  if (!window.confirm('Rembourser les points et réinitialiser tous les talents ? Le coût double à chaque reset.')) return;
  treeStore.error = null;
  treeStore.resetTree().catch(() => {});
}
</script>

<style scoped>
.page {
  width: 100%;
  max-width: none;
  margin: 0 -0.5rem;
  padding: 0.2rem 0.25rem 0;
  box-sizing: border-box;
}

h1 {
  text-align: center;
  margin-bottom: 0.25rem;
  font-size: 1.1rem;
}

.points {
  text-align: center;
  margin-bottom: 0.5rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.error {
  color: var(--danger);
  margin-bottom: 0.5rem;
  font-size: 0.8rem;
}

.loading {
  text-align: center;
  color: var(--text-muted);
  font-size: 0.8rem;
}

.tree-container {
  position: relative;
  width: 100%;
  display: grid;
  grid-template-columns: 1.5fr 1.5fr 1fr;
  gap: 0.35rem;
  align-items: start;
}

.branch-section {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 0.25rem 0.35rem;
  margin-bottom: 0;
}

.branch-title {
  margin: 0 0 0.4rem 0;
  font-size: 0.85rem;
  text-align: center;
  color: var(--accent-hover);
}

.tree-inverted {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
}

.tree-row-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.tree-connectors {
  flex-shrink: 0;
  margin-bottom: -2px;
}

.tree-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.35rem 0.5rem;
  width: 100%;
  min-height: 1px;
}

.tree-row-roots {
  margin-top: 0;
}

.tree-row-roots::before {
  content: '↓ Déblocable dès le début';
  width: 100%;
  text-align: center;
  font-size: 0.65rem;
  color: var(--text-muted);
  margin-bottom: 0.25rem;
  letter-spacing: 0.03em;
}

.node-card {
  flex-shrink: 0;
  width: 120px;
  border-radius: 6px;
  padding: 0.3rem 0.4rem;
  border: 1px solid;
  cursor: pointer;
  transition: transform 0.1s, box-shadow 0.15s;
}

.node-card.locked,
.node-card.branch-disabled {
  background: rgba(100, 100, 100, 0.25);
  border-color: var(--border);
  cursor: not-allowed;
  opacity: 0.85;
}

.coming-soon {
  font-style: italic;
  color: var(--text-muted);
}

.node-card.unlocked {
  background: rgba(250, 204, 21, 0.15);
  border-color: rgba(250, 204, 21, 0.6);
}

.node-card.unlocked:hover {
  transform: scale(1.02);
  box-shadow: 0 2px 8px rgba(250, 204, 21, 0.3);
}

/* purchasable = disponible + points de talent : on garde le style jaune (unlocked), pas de vert */
.node-card.purchasable:hover {
  box-shadow: 0 2px 8px rgba(250, 204, 21, 0.45);
}

.node-card.owned {
  background: rgba(34, 197, 94, 0.15);
  border-color: rgba(34, 197, 94, 0.6);
  cursor: default;
}

.node-card h3 {
  margin: 0 0 0.1rem 0;
  font-size: 0.72rem;
  color: var(--text);
  line-height: 1.2;
}

.description {
  margin: 0 0 0.08rem 0;
  font-size: 0.6rem;
  color: var(--text-muted);
  line-height: 1.2;
}

.cost {
  margin: 0 0 0.1rem 0;
  font-size: 0.6rem;
  color: var(--text-muted);
}

.badge {
  display: inline-block;
  padding: 0.08rem 0.25rem;
  border-radius: 3px;
  font-size: 0.6rem;
  font-weight: 600;
}

.badge.locked {
  background: var(--border);
  color: var(--text-muted);
}

.badge.unlocked {
  background: rgba(250, 204, 21, 0.4);
  color: #b45309;
}

.badge.owned {
  background: rgba(34, 197, 94, 0.4);
  color: #166534;
}

.reset-area {
  margin-top: 0.75rem;
  padding: 0 0.25rem;
  text-align: center;
}

.reset-cost {
  margin: 0 0 0.25rem 0;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.btn-reset {
  padding: 0.35rem 0.75rem;
  font-size: 0.75rem;
  border: none;
  border-radius: 4px;
  background: linear-gradient(135deg, #ef4444, #dc2626);
  color: #fff;
  cursor: pointer;
}

.btn-reset:hover:not(:disabled) {
  box-shadow: 0 4px 14px rgba(220, 38, 38, 0.5);
}

.btn-reset:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

@media (max-width: 900px) {
  .tree-container {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .tree-row {
    justify-content: center;
  }

  .node-card {
    width: 140px;
  }
}
</style>
