/**
 * SVG Knowledge Graph Engine (Zero-dependency, file:// safe)
 * Hỗ trợ kéo thả hạt (mouse & touch), kéo nền để pan, cuộn/nút để zoom,
 * đường cong Bezier có nhãn pill, highlight chùm tương tức và focusNode(nodeId).
 */
(function (global) {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var NODE_WIDTH = 176;
  var NODE_HEIGHT = 76;

  function createSvgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) {
          el.setAttribute(k, attrs[k]);
        }
      }
    }
    return el;
  }

  function KnowledgeGraph(options) {
    this.svg = options.svg;
    this.viewport = options.viewport;
    this.linksLayer = options.linksLayer;
    this.nodesLayer = options.nodesLayer;
    this.onSelectNode = options.onSelectNode || function () {};
    this.onClearSelection = options.onClearSelection || function () {};

    this.nodes = [];
    this.links = [];
    this.categoriesMap = {};
    this.nodeMap = {};

    this.selectedNodeId = null;
    this.hoveredNodeId = null;
    this.activeCategory = "all";
    this.searchMatchedIds = null; // null = no active search

    // Transform state (world -> screen)
    this.scale = 1;
    this.tx = 0;
    this.ty = 0;

    // Interaction state
    this.activePointerId = null;
    this.draggingNode = null;
    this.isPanning = false;
    this.pointerMoved = false;
    this.startX = 0;
    this.startY = 0;
    this.nodeStartX = 0;
    this.nodeStartY = 0;
    this.panStartTx = 0;
    this.panStartTy = 0;

    this.nodeElements = {};
    this.linkElements = {};

    this._bindEvents();
  }

  KnowledgeGraph.prototype.setData = function (data) {
    var self = this;
    this.categoriesMap = {};
    (data.categories || []).forEach(function (cat) {
      self.categoriesMap[cat.id] = cat;
    });

    this.nodes = (data.nodes || []).map(function (n, idx) {
      var angle = (idx / Math.max(1, data.nodes.length)) * Math.PI * 2;
      return {
        id: n.id,
        raw: n,
        x: typeof n.x === "number" ? n.x : Math.cos(angle) * 200,
        y: typeof n.y === "number" ? n.y : Math.sin(angle) * 160
      };
    });

    this.nodeMap = {};
    this.nodes.forEach(function (n) {
      self.nodeMap[n.id] = n;
    });

    this.links = (data.links || []).filter(function (l) {
      return self.nodeMap[l.source] && self.nodeMap[l.target];
    });

    this.render();
    this.resetView();
  };

  KnowledgeGraph.prototype.render = function () {
    var self = this;
    this.linksLayer.innerHTML = "";
    this.nodesLayer.innerHTML = "";
    this.linkElements = {};
    this.nodeElements = {};

    // Render links first so nodes sit on top
    this.links.forEach(function (link, idx) {
      var src = self.nodeMap[link.source];
      var tgt = self.nodeMap[link.target];
      var isSeedLink = src.raw.status === "seed" || tgt.raw.status === "seed";

      var g = createSvgEl("g", {
        "class": "graph-link-group",
        "data-link-id": link.id
      });

      var path = createSvgEl("path", {
        "class": "graph-link-path" + (isSeedLink ? " is-seed-link" : "")
      });

      var labelTextStr = link.labelVi || link.labelEn || "";
      var labelWidth = Math.max(88, labelTextStr.length * 7 + 26);

      var labelBg = createSvgEl("rect", {
        "class": "graph-link-label-bg",
        width: labelWidth,
        height: 26,
        x: -labelWidth / 2,
        y: -13
      });

      var labelText = createSvgEl("text", {
        "class": "graph-link-label-text",
        x: 0,
        y: 0
      });
      labelText.textContent = labelTextStr;

      var labelGroup = createSvgEl("g", { "class": "graph-link-label" });
      labelGroup.appendChild(labelBg);
      labelGroup.appendChild(labelText);

      g.appendChild(path);
      g.appendChild(labelGroup);

      g.addEventListener("click", function (e) {
        e.stopPropagation();
        // Clicking a link selects its target or source for easy exploration
        self.focusNode(tgt.id);
        self.onSelectNode(tgt.id);
      });

      self.linksLayer.appendChild(g);
      self.linkElements[link.id] = {
        group: g,
        path: path,
        labelGroup: labelGroup,
        link: link,
        curveSign: idx % 2 === 0 ? 1 : -1
      };
    });

    // Render nodes
    this.nodes.forEach(function (node) {
      var raw = node.raw;
      var cat = self.categoriesMap[raw.category];
      var accent = cat ? cat.color : "#8C5A3C";

      var g = createSvgEl("g", {
        "class": "graph-node " + (raw.status === "learned" ? "is-learned" : "is-seed"),
        "data-node-id": node.id,
        style: "--node-accent: " + accent + ";"
      });

      var rect = createSvgEl("rect", {
        "class": "node-card-rect",
        x: -NODE_WIDTH / 2,
        y: -NODE_HEIGHT / 2,
        width: NODE_WIDTH,
        height: NODE_HEIGHT
      });

      var statusDot = createSvgEl("circle", {
        "class": "node-status-dot",
        cx: -NODE_WIDTH / 2 + 16,
        cy: -NODE_HEIGHT / 2 + 16,
        r: 4.5,
        fill: raw.status === "learned" ? accent : "transparent",
        stroke: accent,
        "stroke-width": 1.5
      });

      var badgeText = createSvgEl("text", {
        "class": "node-badge-text",
        x: 8,
        y: -NODE_HEIGHT / 2 + 19
      });
      badgeText.textContent = raw.status === "learned" ? "ĐÃ ĐỌC" : "HẠT GIỐNG CHỜ";

      var titleVi = createSvgEl("text", {
        "class": "node-title-vi",
        x: 0,
        y: 4
      });
      titleVi.textContent = raw.titleVi;

      var titleEn = createSvgEl("text", {
        "class": "node-title-en",
        x: 0,
        y: 23
      });
      titleEn.textContent = raw.titleEn;

      g.appendChild(rect);
      g.appendChild(statusDot);
      g.appendChild(badgeText);
      g.appendChild(titleVi);
      g.appendChild(titleEn);

      g.addEventListener("pointerenter", function (e) {
        if (e.pointerType === "touch") return;
        self.hoveredNodeId = node.id;
        self._updateHighlights();
      });
      g.addEventListener("pointerleave", function (e) {
        if (e.pointerType === "touch") return;
        if (self.hoveredNodeId === node.id) {
          self.hoveredNodeId = null;
          self._updateHighlights();
        }
      });

      self._attachNodeDrag(g, node);
      self.nodesLayer.appendChild(g);
      self.nodeElements[node.id] = g;
    });

    this._updatePositions();
    this._updateHighlights();
  };

  KnowledgeGraph.prototype._updatePositions = function () {
    var self = this;

    // Update nodes
    this.nodes.forEach(function (node) {
      var g = self.nodeElements[node.id];
      if (g) {
        g.setAttribute("transform", "translate(" + node.x + "," + node.y + ")");
      }
    });

    // Update curved Bezier links & labels
    this.links.forEach(function (link) {
      var el = self.linkElements[link.id];
      if (!el) return;
      var src = self.nodeMap[link.source];
      var tgt = self.nodeMap[link.target];

      var dx = tgt.x - src.x;
      var dy = tgt.y - src.y;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;

      // Gentle quadratic curve perpendicular to segment
      var mx = (src.x + tgt.x) / 2;
      var my = (src.y + tgt.y) / 2;
      var nx = -dy / dist;
      var ny = dx / dist;
      var offset = Math.min(42, dist * 0.14) * el.curveSign;

      var cx = mx + nx * offset;
      var cy = my + ny * offset;

      var d = "M " + src.x + " " + src.y + " Q " + cx + " " + cy + " " + tgt.x + " " + tgt.y;
      el.path.setAttribute("d", d);

      // Quadratic Bezier midpoint at t = 0.5: 0.25*P0 + 0.5*C + 0.25*P1
      var lx = 0.25 * src.x + 0.5 * cx + 0.25 * tgt.x;
      var ly = 0.25 * src.y + 0.5 * cy + 0.25 * tgt.y;
      el.labelGroup.setAttribute("transform", "translate(" + lx + "," + ly + ")");
    });
  };

  KnowledgeGraph.prototype._applyTransform = function () {
    this.viewport.setAttribute(
      "transform",
      "translate(" + this.tx + "," + this.ty + ") scale(" + this.scale + ")"
    );
  };

  KnowledgeGraph.prototype.resetView = function () {
    var rect = this.svg.getBoundingClientRect();
    var w = rect.width || 800;
    var h = rect.height || 560;

    // Fit all nodes comfortably
    if (this.nodes.length === 0) {
      this.scale = 1;
      this.tx = w / 2;
      this.ty = h / 2;
      this._applyTransform();
      return;
    }

    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    this.nodes.forEach(function (n) {
      minX = Math.min(minX, n.x - NODE_WIDTH / 2);
      maxX = Math.max(maxX, n.x + NODE_WIDTH / 2);
      minY = Math.min(minY, n.y - NODE_HEIGHT / 2);
      maxY = Math.max(maxY, n.y + NODE_HEIGHT / 2);
    });

    var contentW = Math.max(200, maxX - minX + 120);
    var contentH = Math.max(200, maxY - minY + 120);
    var scaleX = w / contentW;
    var scaleY = h / contentH;
    this.scale = Math.max(0.55, Math.min(1.08, Math.min(scaleX, scaleY)));

    var centerX = (minX + maxX) / 2;
    var centerY = (minY + maxY) / 2;
    this.tx = w / 2 - centerX * this.scale;
    this.ty = h / 2 - centerY * this.scale;
    this._applyTransform();
  };

  KnowledgeGraph.prototype.zoomBy = function (factor) {
    var rect = this.svg.getBoundingClientRect();
    var cx = (rect.width || 800) / 2;
    var cy = (rect.height || 560) / 2;
    this._zoomAt(cx, cy, factor);
  };

  KnowledgeGraph.prototype._zoomAt = function (screenX, screenY, factor) {
    var newScale = Math.max(0.4, Math.min(2.2, this.scale * factor));
    var ratio = newScale / this.scale;
    this.tx = screenX - (screenX - this.tx) * ratio;
    this.ty = screenY - (screenY - this.ty) * ratio;
    this.scale = newScale;
    this._applyTransform();
  };

  KnowledgeGraph.prototype.focusNode = function (nodeId) {
    var node = this.nodeMap[nodeId];
    if (!node) return;
    this.selectedNodeId = nodeId;
    this._updateHighlights();

    var rect = this.svg.getBoundingClientRect();
    var w = rect.width || 800;
    var h = rect.height || 560;

    // On desktop, offset slightly left when drawer is open
    var offsetX = w > 768 ? -120 : 0;
    this.tx = w / 2 + offsetX - node.x * this.scale;
    this.ty = h / 2 - node.y * this.scale;
    this._applyTransform();
  };

  KnowledgeGraph.prototype.clearSelection = function () {
    this.selectedNodeId = null;
    this._updateHighlights();
  };

  KnowledgeGraph.prototype.setFilter = function (categoryId, searchMatchedIds) {
    this.activeCategory = categoryId || "all";
    this.searchMatchedIds = searchMatchedIds || null;
    this._updateHighlights();
  };

  KnowledgeGraph.prototype._isNodeVisible = function (node) {
    var catOk = this.activeCategory === "all" || node.raw.category === this.activeCategory;
    var searchOk = !this.searchMatchedIds || this.searchMatchedIds[node.id] === true;
    return catOk && searchOk;
  };

  KnowledgeGraph.prototype._updateHighlights = function () {
    var self = this;
    var focusId = this.hoveredNodeId || this.selectedNodeId;
    var connectedSet = {};

    if (focusId) {
      connectedSet[focusId] = true;
      this.links.forEach(function (l) {
        if (l.source === focusId) connectedSet[l.target] = true;
        if (l.target === focusId) connectedSet[l.source] = true;
      });
    }

    this.nodes.forEach(function (node) {
      var g = self.nodeElements[node.id];
      if (!g) return;
      var visible = self._isNodeVisible(node);
      var isSelected = self.selectedNodeId === node.id;
      var isSearchMatch = self.searchMatchedIds && self.searchMatchedIds[node.id] === true;

      g.classList.toggle("is-selected", isSelected);
      g.classList.toggle("is-search-match", Boolean(isSearchMatch));

      var dimmed = !visible || (focusId && !connectedSet[node.id]);
      g.classList.toggle("is-dimmed", Boolean(dimmed));
    });

    this.links.forEach(function (link) {
      var el = self.linkElements[link.id];
      if (!el) return;
      var src = self.nodeMap[link.source];
      var tgt = self.nodeMap[link.target];
      var bothVisible = self._isNodeVisible(src) && self._isNodeVisible(tgt);
      var touchesFocus = focusId && (link.source === focusId || link.target === focusId);

      el.group.classList.toggle("is-highlighted", Boolean(touchesFocus));
      var dimmed = !bothVisible || (focusId && !touchesFocus);
      el.group.classList.toggle("is-dimmed", Boolean(dimmed));
    });
  };

  KnowledgeGraph.prototype._attachNodeDrag = function (g, node) {
    var self = this;

    g.addEventListener("pointerdown", function (e) {
      if (!e.isPrimary || e.button !== 0 || self.activePointerId !== null) return;
      e.stopPropagation();
      g.setPointerCapture(e.pointerId);
      self.activePointerId = e.pointerId;
      self.draggingNode = node;
      self.pointerMoved = false;
      self.startX = e.clientX;
      self.startY = e.clientY;
      self.nodeStartX = node.x;
      self.nodeStartY = node.y;
    });
  };

  KnowledgeGraph.prototype._bindEvents = function () {
    var self = this;

    function onSvgStart(e) {
      if (!e.isPrimary || e.button !== 0 || self.activePointerId !== null) return;
      if (e.target !== self.svg && e.target.id !== "graph-viewport") {
        // Allow panning when clicking empty background
        if (e.target.closest && e.target.closest(".graph-node")) return;
      }
      self.activePointerId = e.pointerId;
      self.isPanning = true;
      self.pointerMoved = false;
      self.startX = e.clientX;
      self.startY = e.clientY;
      self.panStartTx = self.tx;
      self.panStartTy = self.ty;
      self.svg.classList.add("is-panning");
    }

    function onMove(e) {
      if (e.pointerId !== self.activePointerId) return;
      var dx = e.clientX - self.startX;
      var dy = e.clientY - self.startY;
      var dragThreshold = e.pointerType === "touch" ? 10 : 4;
      if (!self.pointerMoved) {
        if (Math.abs(dx) <= dragThreshold && Math.abs(dy) <= dragThreshold) return;
        self.pointerMoved = true;
        var nodeGroup = self.draggingNode && self.nodeElements[self.draggingNode.id];
        if (nodeGroup) nodeGroup.classList.add("is-dragging");
      }

      if (self.draggingNode) {
        self.draggingNode.x = self.nodeStartX + dx / self.scale;
        self.draggingNode.y = self.nodeStartY + dy / self.scale;
        self._updatePositions();
      } else if (self.isPanning) {
        self.tx = self.panStartTx + dx;
        self.ty = self.panStartTy + dy;
        self._applyTransform();
      }
    }

    function onEnd(e) {
      if (e.pointerId !== self.activePointerId) return;
      self.activePointerId = null;
      var isTap = e.type === "pointerup" && !self.pointerMoved;
      if (self.draggingNode) {
        var node = self.draggingNode;
        var g = self.nodeElements[node.id];
        if (g) g.classList.remove("is-dragging");
        self.draggingNode = null;

        if (isTap) {
          self.focusNode(node.id);
          self.onSelectNode(node.id);
        }
      } else if (self.isPanning) {
        self.isPanning = false;
        self.svg.classList.remove("is-panning");
        if (isTap) {
          self.clearSelection();
          self.onClearSelection();
        }
      }
    }

    this.svg.addEventListener("pointerdown", onSvgStart);
    global.addEventListener("pointermove", onMove);
    global.addEventListener("pointerup", onEnd);
    global.addEventListener("pointercancel", onEnd);
    global.addEventListener("lostpointercapture", onEnd);

    this.svg.addEventListener(
      "wheel",
      function (e) {
        e.preventDefault();
        var rect = self.svg.getBoundingClientRect();
        var sx = e.clientX - rect.left;
        var sy = e.clientY - rect.top;
        var factor = e.deltaY < 0 ? 1.1 : 0.9;
        self._zoomAt(sx, sy, factor);
      },
      { passive: false }
    );
  };

  global.KnowledgeGraph = KnowledgeGraph;
})(window);
