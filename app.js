const STANCE_ORDER = [
  "supportive",
  "constructive",
  "warning",
  "critical",
  "adjacent"
];

const STANCE_STYLES = {
  supportive: { color: "#2f7d5c", soft: "rgba(47, 125, 92, 0.15)", label: "Supportive" },
  constructive: { color: "#2f5f8f", soft: "rgba(47, 95, 143, 0.14)", label: "Constructive" },
  warning: { color: "#c86b2a", soft: "rgba(200, 107, 42, 0.16)", label: "Warning" },
  critical: { color: "#b03a2e", soft: "rgba(176, 58, 46, 0.14)", label: "Critical" },
  adjacent: { color: "#7f6f8e", soft: "rgba(127, 111, 142, 0.15)", label: "Adjacent" }
};

const GROUP_STYLES = {
  multilateral: { shape: "star", color: "#1f6a4f" },
  program: { shape: "hexagon", color: "#d6a650" },
  government: { shape: "box", color: "#6f7f65" },
  partner: { shape: "diamond", color: "#5b8f78" },
  person: { shape: "dot", color: "#3f5f8a" },
  community: { shape: "ellipse", color: "#bb7b38" },
  media: { shape: "triangle", color: "#72556f" },
  institution: { shape: "database", color: "#68748e" },
  company: { shape: "square", color: "#87664d" }
};

const state = {
  data: null,
  network: null,
  nodesDataSet: null,
  edgesDataSet: null,
  nodeMap: new Map(),
  edgeMap: new Map(),
  articleMap: new Map(),
  selectedNodeId: null
};

const metricsEl = document.getElementById("metrics");
const legendEl = document.getElementById("legend");
const detailTitleEl = document.getElementById("detail-title");
const detailContentEl = document.getElementById("detail-content");
const methodContentEl = document.getElementById("method-content");
const searchInputEl = document.getElementById("node-search");
const focusIfadButton = document.getElementById("focus-ifad");
const resetViewButton = document.getElementById("reset-view");

bootstrap();

async function bootstrap() {
  const response = await fetch("./data/opinion-network.json");
  const data = await response.json();
  state.data = data;
  state.nodeMap = new Map(data.nodes.map((node) => [node.id, node]));
  state.edgeMap = new Map(data.edges.map((edge) => [edge.id, edge]));
  state.articleMap = new Map(data.articles.map((article) => [article.id, article]));

  renderMetrics(data);
  renderLegend();
  renderMethod(data.meta.method);
  renderNetwork(data);
  renderOverview();
  bindControls();
  window.__IFAD_NETWORK__ = {
    focusNode: (nodeId) => focusNode(nodeId),
    clearSelection: () => clearSelection(),
    selectedNode: () => state.selectedNodeId
  };
}

function bindControls() {
  focusIfadButton.addEventListener("click", () => {
    focusNode(state.data.meta.ifadNodeId);
  });

  resetViewButton.addEventListener("click", () => {
    clearSelection();
    state.network.fit({
      animation: { duration: 550, easingFunction: "easeInOutQuad" }
    });
  });

  searchInputEl.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") {
      return;
    }

    const query = searchInputEl.value.trim().toLowerCase();
    if (!query) {
      return;
    }

    const match = state.data.nodes.find((node) =>
      node.label.toLowerCase().includes(query)
    );

    if (match) {
      focusNode(match.id);
    }
  });
}

function renderMetrics(data) {
  const warningEdges = data.edges.filter((edge) =>
    ["warning", "critical"].includes(edge.stance)
  ).length;
  const developmentEdges = data.edges.filter((edge) =>
    ["supportive", "constructive"].includes(edge.stance)
  ).length;
  const countryContexts = new Set(data.articles.map((article) => article.country)).size;

  const metrics = [
    {
      label: "Articles",
      value: data.articles.length,
      note: "News sources mentioning IFAD or FIDA."
    },
    {
      label: "Entities",
      value: data.nodes.length,
      note: "People, programs, governments, companies, and communities."
    },
    {
      label: "Country Contexts",
      value: countryContexts,
      note: "Distinct country or regional contexts represented in the corpus."
    },
    {
      label: "Risk Links",
      value: warningEdges,
      note: `${developmentEdges} additional links are framed as project, policy, or partnership progress.`
    }
  ];

  metricsEl.innerHTML = metrics
    .map(
      (metric) => `
        <article class="metric-card">
          <p class="metric-label">${escapeHtml(metric.label)}</p>
          <p class="metric-value">${escapeHtml(String(metric.value))}</p>
          <p class="metric-note">${escapeHtml(metric.note)}</p>
        </article>
      `
    )
    .join("");
}

function renderLegend() {
  legendEl.innerHTML = STANCE_ORDER.map((stance) => {
    const style = STANCE_STYLES[stance];
    return `
      <span class="legend-chip">
        <span class="legend-dot" style="background:${style.color}"></span>
        ${style.label}
      </span>
    `;
  }).join("");
}

function renderMethod(methodSteps) {
  const cards = [
    {
      title: "Extraction",
      copy: methodSteps[0]
    },
    {
      title: "Curation",
      copy: methodSteps[1]
    },
    {
      title: "Interpretation",
      copy: `${methodSteps[2]} Paths are calculated as the shortest route back to IFAD across the curated graph.`
    }
  ];

  methodContentEl.innerHTML = cards
    .map(
      (card) => `
        <article class="method-card">
          <h3>${escapeHtml(card.title)}</h3>
          <p>${escapeHtml(card.copy)}</p>
        </article>
      `
    )
    .join("");
}

function renderNetwork(data) {
  const nodes = data.nodes.map((node) => decorateNode(node));
  const edges = data.edges.map((edge) => decorateEdge(edge));
  state.nodesDataSet = new vis.DataSet(nodes);
  state.edgesDataSet = new vis.DataSet(edges);

  const container = document.getElementById("network");
  const graphData = {
    nodes: state.nodesDataSet,
    edges: state.edgesDataSet
  };

  const options = {
    autoResize: true,
    interaction: {
      hover: true,
      selectConnectedEdges: false,
      navigationButtons: true,
      keyboard: {
        enabled: true,
        bindToWindow: false
      },
      tooltipDelay: 120
    },
    layout: {
      improvedLayout: true
    },
    physics: {
      solver: "barnesHut",
      barnesHut: {
        gravitationalConstant: -7800,
        springLength: 170,
        springConstant: 0.04,
        damping: 0.18
      },
      stabilization: {
        enabled: true,
        iterations: 220
      }
    },
    nodes: {
      borderWidth: 1.6,
      borderWidthSelected: 3,
      font: {
        face: "Manrope",
        size: 16,
        color: "#1d2b26",
        strokeWidth: 6,
        strokeColor: "rgba(255, 251, 245, 0.9)"
      },
      shapeProperties: {
        borderDashes: false
      },
      scaling: {
        min: 16,
        max: 40
      }
    },
    edges: {
      arrows: {
        to: {
          enabled: true,
          scaleFactor: 0.55
        }
      },
      smooth: {
        type: "dynamic"
      },
      selectionWidth: 1,
      hoverWidth: 0.6,
      widthConstraint: {
        maximum: 6
      },
      font: {
        face: "Manrope",
        size: 0
      }
    }
  };

  state.network = new vis.Network(container, graphData, options);

  state.network.once("stabilizationIterationsDone", () => {
    state.network.fit({
      animation: { duration: 650, easingFunction: "easeInOutQuad" }
    });
  });

  state.network.on("selectNode", ({ nodes: nodeIds }) => {
    const [nodeId] = nodeIds;
    if (!nodeId || !state.nodeMap.has(nodeId)) {
      return;
    }
    focusNode(nodeId, false);
  });

  state.network.on("selectEdge", ({ edges: edgeIds }) => {
    const [edgeId] = edgeIds;
    if (!edgeId || !state.edgeMap.has(edgeId)) {
      return;
    }
    if (state.network.getSelectedNodes().length > 0) {
      return;
    }
    renderEdgeDetail(edgeId);
    highlightEdge(edgeId);
  });

  state.network.on("deselectNode", ({ previousSelection }) => {
    if (!previousSelection.edges.length) {
      return;
    }
    const [edgeId] = previousSelection.edges;
    if (!state.edgeMap.has(edgeId)) {
      return;
    }
    renderEdgeDetail(edgeId);
  });

  state.network.on("deselectEdge", () => {
    if (!state.selectedNodeId) {
      clearSelection();
    }
  });
}

function decorateNode(node) {
  const group = GROUP_STYLES[node.group] || GROUP_STYLES.partner;
  return {
    id: node.id,
    label: node.label,
    shape: group.shape,
    value: node.size,
    title: `${node.label}\n${node.description}`,
    color: {
      background: soften(group.color, 0.15),
      border: group.color,
      highlight: {
        background: soften(group.color, 0.04),
        border: group.color
      },
      hover: {
        background: soften(group.color, 0.08),
        border: group.color
      }
    }
  };
}

function decorateEdge(edge) {
  const stance = STANCE_STYLES[edge.stance];
  return {
    id: edge.id,
    from: edge.from,
    to: edge.to,
    width: 1.4 + edge.strength * 0.65,
    color: {
      color: toAlpha(stance.color, 0.5),
      highlight: stance.color,
      hover: stance.color,
      inherit: false
    },
    selectionWidth: 0,
    title: `${edge.relation}\n${edge.summary}`
  };
}

function renderOverview() {
  detailTitleEl.textContent = "Network Overview";

  const topArticles = [...state.data.articles].sort((left, right) => {
    return left.date < right.date ? 1 : -1;
  });

  detailContentEl.innerHTML = `
    <section class="detail-block">
      <div class="badge-row">
        <span class="type-badge">Corpus Summary</span>
        <span class="stance-badge stance-supportive">Project-heavy coverage</span>
        <span class="stance-badge stance-warning">Risk cluster on fertilizer shock</span>
      </div>
      <p>
        Most of the corpus presents IFAD as a development partner, co-financier,
        or program steward across Africa, South Asia, Latin America, the Pacific,
        and Japan. The strongest negative pressure still does not target IFAD
        itself; it appears in reporting where IFAD officials warn about fertilizer
        inflation, climate vulnerability, and fragile food systems.
      </p>
    </section>

    <section class="detail-block">
      <h3>What stands out</h3>
      <ul>
        <li>West Africa remains heavily partnership-driven, but the map now also includes a larger resilience cluster spanning Chad, Zimbabwe, Guatemala, Bangladesh, Moldova, Brazil, Fiji and Japan.</li>
        <li>New markdown sources broaden the graph from project finance into gender-responsive agriculture, Rome-based food governance, irrigation infrastructure and bilateral cooperation.</li>
        <li>The warning cluster is still concentrated around fertilizer costs, food inflation and climate vulnerability, especially through Alvaro Lario and regional IFAD voices.</li>
      </ul>
    </section>

    <section class="detail-block">
      <h3>All Source Articles</h3>
      ${renderArticleCards(topArticles)}
    </section>
  `;
}

function renderNodeDetail(nodeId) {
  const node = state.nodeMap.get(nodeId);
  const edges = state.data.edges.filter(
    (edge) => edge.from === nodeId || edge.to === nodeId
  );
  const articleIds = [...new Set(edges.flatMap((edge) => edge.articleIds))];
  const articles = articleIds
    .map((articleId) => state.articleMap.get(articleId))
    .filter(Boolean)
    .sort((left, right) => (left.date < right.date ? 1 : -1));

  const path = findPath(state.data.meta.ifadNodeId, nodeId);
  const dominantStance = getDominantStance(edges.map((edge) => edge.stance));
  const relationships = edges
    .map((edge) => {
      const otherId = edge.from === nodeId ? edge.to : edge.from;
      const otherNode = state.nodeMap.get(otherId);
      return {
        edge,
        otherNode,
        direction: edge.from === nodeId ? "outgoing" : "incoming"
      };
    })
    .sort((left, right) => right.edge.strength - left.edge.strength);

  detailTitleEl.textContent = node.label;
  detailContentEl.innerHTML = `
    <section class="detail-block">
      <div class="badge-row">
        <span class="type-badge">${escapeHtml(node.group)}</span>
        <span class="type-badge">${escapeHtml(node.cluster)}</span>
        <span class="stance-badge stance-${dominantStance}">
          ${escapeHtml(STANCE_STYLES[dominantStance].label)}
        </span>
      </div>
      <p>${escapeHtml(node.description)}</p>
    </section>

    <section class="detail-block">
      <h3>Path From IFAD</h3>
      ${
        path.length
          ? renderPath(path)
          : `<p>This is the central IFAD node.</p>`
      }
    </section>

    <section class="detail-block">
      <h3>Connected Relationships</h3>
      <div class="detail-grid">
        ${relationships
          .map(
            ({ edge, otherNode }) => `
              <div class="article-card">
                <div class="badge-row">
                  <span class="stance-badge stance-${edge.stance}">
                    ${escapeHtml(STANCE_STYLES[edge.stance].label)}
                  </span>
                  <span class="type-badge">${escapeHtml(otherNode.label)}</span>
                </div>
                <p><strong>${escapeHtml(edge.relation)}</strong></p>
                <p>${escapeHtml(edge.summary)}</p>
              </div>
            `
          )
          .join("")}
      </div>
    </section>

    <section class="detail-block">
      <h3>Source Articles</h3>
      ${renderArticleCards(articles)}
    </section>
  `;
}

function renderEdgeDetail(edgeId) {
  const edge = state.edgeMap.get(edgeId);
  const fromNode = state.nodeMap.get(edge.from);
  const toNode = state.nodeMap.get(edge.to);
  const articles = edge.articleIds
    .map((articleId) => state.articleMap.get(articleId))
    .filter(Boolean)
    .sort((left, right) => (left.date < right.date ? 1 : -1));

  detailTitleEl.textContent = `${fromNode.label} → ${toNode.label}`;
  detailContentEl.innerHTML = `
    <section class="detail-block">
      <div class="badge-row">
        <span class="type-badge">${escapeHtml(fromNode.group)}</span>
        <span class="type-badge">${escapeHtml(toNode.group)}</span>
        <span class="stance-badge stance-${edge.stance}">
          ${escapeHtml(STANCE_STYLES[edge.stance].label)}
        </span>
      </div>
      <p><strong>${escapeHtml(edge.relation)}</strong></p>
      <p>${escapeHtml(edge.summary)}</p>
    </section>

    <section class="detail-block">
      <h3>Evidence Trail</h3>
      ${renderArticleCards(articles)}
    </section>
  `;
}

function renderArticleCards(articles) {
  if (!articles.length) {
    return `<p>No linked source articles found for this selection.</p>`;
  }

  return articles
    .map((article) => {
      const extraLinks = (article.sourceLinks || [])
        .map(
          (link, index) => `
            <a class="article-link" href="${link}" target="_blank" rel="noreferrer">
              ${index === 0 ? "Open related official source" : "Open related link"}
            </a>
          `
        )
        .join("");

      return `
        <article class="article-card">
          <div class="badge-row">
            <span class="stance-badge stance-${article.stance}">
              ${escapeHtml(STANCE_STYLES[article.stance].label)}
            </span>
            <span class="type-badge">${escapeHtml(article.relevance)}</span>
          </div>
          <h4>${escapeHtml(article.title)}</h4>
          <div class="article-meta">
            ${escapeHtml(article.outlet)} · ${escapeHtml(article.date)} · ${escapeHtml(
              article.country
            )}
          </div>
          <p>${escapeHtml(article.summary)}</p>
          <a class="article-link" href="${article.url}" target="_blank" rel="noreferrer">
            Open article source ↗
          </a>
          ${extraLinks}
        </article>
      `;
    })
    .join("");
}

function renderPath(path) {
  if (path.length <= 1) {
    return `<p>This entity is IFAD itself.</p>`;
  }

  const items = [];
  path.forEach((nodeId, index) => {
    const node = state.nodeMap.get(nodeId);
    items.push(`<span class="path-chip">${escapeHtml(node.label)}</span>`);
    if (index < path.length - 1) {
      items.push(`<span class="path-separator">→</span>`);
    }
  });

  return `<div class="path-list">${items.join("")}</div>`;
}

function getDominantStance(stances) {
  if (!stances.length) {
    return "constructive";
  }

  const scores = {};
  STANCE_ORDER.forEach((stance) => {
    scores[stance] = 0;
  });
  stances.forEach((stance) => {
    scores[stance] += 1;
  });

  return [...STANCE_ORDER].sort((left, right) => scores[right] - scores[left])[0];
}

function focusNode(nodeId, animate = true) {
  if (!nodeId || !state.nodeMap.has(nodeId)) {
    return;
  }

  const path = findPath(state.data.meta.ifadNodeId, nodeId);
  const pathNodeIds = new Set(path);
  const pathEdgeIds = new Set();

  for (let index = 0; index < path.length - 1; index += 1) {
    const current = path[index];
    const next = path[index + 1];
    const edge = state.data.edges.find(
      (item) =>
        (item.from === current && item.to === next) ||
        (item.from === next && item.to === current)
    );
    if (edge) {
      pathEdgeIds.add(edge.id);
    }
  }

  state.selectedNodeId = nodeId;
  applyDimmedState(pathNodeIds, pathEdgeIds);
  state.network.selectNodes([nodeId]);

  if (animate) {
    state.network.focus(nodeId, {
      scale: nodeId === state.data.meta.ifadNodeId ? 1 : 1.15,
      animation: {
        duration: 550,
        easingFunction: "easeInOutQuad"
      }
    });
  }

  renderNodeDetail(nodeId);
}

function highlightEdge(edgeId) {
  const edge = state.edgeMap.get(edgeId);
  const highlightedNodes = new Set([edge.from, edge.to]);
  const highlightedEdges = new Set([edgeId]);
  state.selectedNodeId = null;
  applyDimmedState(highlightedNodes, highlightedEdges);
}

function clearSelection() {
  state.selectedNodeId = null;
  state.network.unselectAll();
  state.nodesDataSet.update(state.data.nodes.map((node) => decorateNode(node)));
  state.edgesDataSet.update(state.data.edges.map((edge) => decorateEdge(edge)));
  renderOverview();
}

function applyDimmedState(highlightedNodeIds, highlightedEdgeIds) {
  const nodeUpdates = state.data.nodes.map((node) => {
    const base = decorateNode(node);
    const isHighlighted = highlightedNodeIds.has(node.id);
    const group = GROUP_STYLES[node.group] || GROUP_STYLES.partner;
    return {
      ...base,
      id: node.id,
      color: {
        background: isHighlighted ? soften(group.color, 0.04) : toAlpha(group.color, 0.12),
        border: isHighlighted ? group.color : toAlpha(group.color, 0.26),
        highlight: base.color.highlight,
        hover: base.color.hover
      },
      font: {
        color: isHighlighted ? "#1d2b26" : "rgba(29, 43, 38, 0.42)",
        face: "Manrope",
        size: 16,
        strokeWidth: 6,
        strokeColor: "rgba(255, 251, 245, 0.9)"
      }
    };
  });

  const edgeUpdates = state.data.edges.map((edge) => {
    const base = decorateEdge(edge);
    const style = STANCE_STYLES[edge.stance];
    const isHighlighted = highlightedEdgeIds.has(edge.id);
    return {
      ...base,
      id: edge.id,
      width: isHighlighted ? base.width + 1.8 : Math.max(1, base.width - 0.8),
      color: {
        color: isHighlighted ? style.color : toAlpha(style.color, 0.11),
        highlight: style.color,
        hover: style.color,
        inherit: false
      }
    };
  });

  state.nodesDataSet.update(nodeUpdates);
  state.edgesDataSet.update(edgeUpdates);
}

function findPath(startId, endId) {
  if (startId === endId) {
    return [startId];
  }

  const adjacency = new Map();
  state.data.nodes.forEach((node) => adjacency.set(node.id, new Set()));
  state.data.edges.forEach((edge) => {
    adjacency.get(edge.from).add(edge.to);
    adjacency.get(edge.to).add(edge.from);
  });

  const queue = [[startId]];
  const visited = new Set([startId]);

  while (queue.length) {
    const path = queue.shift();
    const current = path[path.length - 1];
    const neighbors = adjacency.get(current) || [];

    for (const neighbor of neighbors) {
      if (visited.has(neighbor)) {
        continue;
      }

      const nextPath = [...path, neighbor];
      if (neighbor === endId) {
        return nextPath;
      }

      visited.add(neighbor);
      queue.push(nextPath);
    }
  }

  return [];
}

function soften(hex, weight) {
  const [red, green, blue] = hexToRgb(hex);
  const r = Math.round(red + (255 - red) * weight);
  const g = Math.round(green + (255 - green) * weight);
  const b = Math.round(blue + (255 - blue) * weight);
  return `rgb(${r}, ${g}, ${b})`;
}

function toAlpha(hex, alpha) {
  const [red, green, blue] = hexToRgb(hex);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  const bigint = parseInt(normalized, 16);
  return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
