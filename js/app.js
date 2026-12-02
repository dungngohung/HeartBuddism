/**
 * Main Application Controller (0-install, file:// safe)
 * Khu vườn Tri thức Tương tức — Trái Tim Của Bụt
 */
(function (global) {
  "use strict";

  var STORAGE_PREFIX = "trai_tim_cua_but_";

  function safeStorageGet(key) {
    try {
      return global.localStorage.getItem(STORAGE_PREFIX + key);
    } catch (e) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      global.localStorage.setItem(STORAGE_PREFIX + key, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  function normalizeText(str) {
    if (!str) return "";
    return String(str)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "d");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatRichText(str) {
    var safe = escapeHtml(str);
    safe = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/\*(.+?)\*/g, "<em>$1</em>");
    return safe;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var data = global.KNOWLEDGE_DATA;
    if (!data) return;

    var state = {
      activeView: "graph", // "graph" | "study"
      activeStudyTab: "concepts", // "concepts" | "flashcards"
      activeCategory: "all",
      searchQuery: "",
      selectedNodeId: null,
      hideVietnameseMeaning: false,
      fcDirection: "en-vi", // "en-vi" | "vi-en"
      fcDeck: [],
      fcIndex: 0,
      fcFlipped: false
    };

    var categoriesMap = {};
    data.categories.forEach(function (c) {
      categoriesMap[c.id] = c;
    });

    var nodeMap = {};
    data.nodes.forEach(function (n) {
      nodeMap[n.id] = n;
    });

    // DOM References
    var bodyEl = document.body;
    var themeToggleBtn = document.getElementById("theme-toggle");
    var themeIcon = document.getElementById("theme-icon");
    var searchInput = document.getElementById("search-input");
    var searchClear = document.getElementById("search-clear");
    var categoryFiltersEl = document.getElementById("category-filters");
    var gardenStatsEl = document.getElementById("garden-stats");

    var btnViewGraph = document.getElementById("btn-view-graph");
    var btnViewStudy = document.getElementById("btn-view-study");
    var graphViewEl = document.getElementById("graph-view");
    var studyViewEl = document.getElementById("study-view");

    var drawerEl = document.getElementById("concept-drawer");
    var drawerBadgesEl = document.getElementById("drawer-badges");
    var drawerBodyEl = document.getElementById("drawer-body");
    var drawerCloseBtn = document.getElementById("drawer-close");

    var tabConceptCards = document.getElementById("tab-concept-cards");
    var tabFlashcards = document.getElementById("tab-flashcards");
    var panelConceptCards = document.getElementById("panel-concept-cards");
    var panelFlashcards = document.getElementById("panel-flashcards");
    var conceptCardsGrid = document.getElementById("concept-cards-grid");

    var fcDirEnVi = document.getElementById("fc-dir-en-vi");
    var fcDirViEn = document.getElementById("fc-dir-vi-en");
    var fcCounter = document.getElementById("fc-counter");
    var fcShuffleBtn = document.getElementById("fc-shuffle");
    var flashcardEl = document.getElementById("flashcard-card");
    var fcFrontBadge = document.getElementById("fc-front-badge");
    var fcFrontMain = document.getElementById("fc-front-main");
    var fcBackBadge = document.getElementById("fc-back-badge");
    var fcBackMain = document.getElementById("fc-back-main");
    var fcBackQuote = document.getElementById("fc-back-quote");
    var fcPrevBtn = document.getElementById("fc-prev");
    var fcFlipBtn = document.getElementById("fc-flip");
    var fcNextBtn = document.getElementById("fc-next");

    // Initialize Theme
    function applyTheme(theme) {
      if (theme === "dark") {
        bodyEl.classList.remove("theme-light");
        bodyEl.classList.add("theme-dark");
        themeIcon.textContent = "☀";
      } else {
        bodyEl.classList.remove("theme-dark");
        bodyEl.classList.add("theme-light");
        themeIcon.textContent = "☾";
      }
    }

    var savedTheme = safeStorageGet("theme") || "light";
    applyTheme(savedTheme);

    themeToggleBtn.addEventListener("click", function () {
      var isDark = bodyEl.classList.contains("theme-dark");
      var next = isDark ? "light" : "dark";
      applyTheme(next);
      safeStorageSet("theme", next);
    });

    // Initialize SVG Graph
    var graph = new global.KnowledgeGraph({
      svg: document.getElementById("graph-svg"),
      viewport: document.getElementById("graph-viewport"),
      linksLayer: document.getElementById("graph-links"),
      nodesLayer: document.getElementById("graph-nodes"),
      onSelectNode: function (nodeId) {
        openDrawer(nodeId);
      },
      onClearSelection: function () {
        closeDrawer(false);
      }
    });

    graph.setData(data);

    document.getElementById("zoom-in").addEventListener("click", function () {
      graph.zoomBy(1.18);
    });
    document.getElementById("zoom-out").addEventListener("click", function () {
      graph.zoomBy(0.84);
    });
    document.getElementById("zoom-reset").addEventListener("click", function () {
      graph.resetView();
    });

    // Render Category Filters & Stats
    function renderFilters() {
      var html = '<button class="filter-pill ' + (state.activeCategory === "all" ? "active" : "") + '" data-cat="all" type="button">Tất cả</button>';
      data.categories.forEach(function (cat) {
        var activeClass = state.activeCategory === cat.id ? "active" : "";
        html +=
          '<button class="filter-pill ' +
          activeClass +
          '" data-cat="' +
          escapeHtml(cat.id) +
          '" type="button">' +
          '<span class="filter-dot" style="background:' +
          escapeHtml(cat.color) +
          '"></span>' +
          escapeHtml(cat.nameVi) +
          "</button>";
      });
      categoryFiltersEl.innerHTML = html;

      var learnedCount = data.nodes.filter(function (n) {
        return n.status === "learned";
      }).length;
      var seedCount = data.nodes.length - learnedCount;
      gardenStatsEl.textContent = learnedCount + " hạt đã đọc · " + seedCount + " hạt giống chờ";
    }

    categoryFiltersEl.addEventListener("click", function (e) {
      var btn = e.target.closest(".filter-pill");
      if (!btn) return;
      state.activeCategory = btn.getAttribute("data-cat");
      renderFilters();
      applyFiltersAndSearch();
    });

    // Search Logic (supports Vietnamese with/without diacritics & English)
    function getSearchMatchedMap() {
      var q = normalizeText(state.searchQuery.trim());
      if (!q) return null;

      var matched = {};
      data.nodes.forEach(function (node) {
        var haystackParts = [
          node.titleVi,
          node.titleEn,
          node.sanskritPali,
          node.chapterRef,
          node.essenceVi,
          node.seedTeaserVi || ""
        ];
        if (Array.isArray(node.explanationVi)) {
          haystackParts = haystackParts.concat(node.explanationVi);
        }
        if (Array.isArray(node.englishCorner)) {
          node.englishCorner.forEach(function (item) {
            haystackParts.push(item.term, item.meaningVi, item.quote);
          });
        }
        var haystack = normalizeText(haystackParts.join(" "));
        if (haystack.indexOf(q) !== -1) {
          matched[node.id] = true;
        }
      });
      return matched;
    }

    function applyFiltersAndSearch() {
      var matchedMap = getSearchMatchedMap();
      graph.setFilter(state.activeCategory, matchedMap);
      renderConceptCards(matchedMap);
    }

    searchInput.addEventListener("input", function () {
      state.searchQuery = searchInput.value;
      searchClear.classList.toggle("hidden", state.searchQuery.length === 0);
      applyFiltersAndSearch();
    });

    searchClear.addEventListener("click", function () {
      searchInput.value = "";
      state.searchQuery = "";
      searchClear.classList.add("hidden");
      applyFiltersAndSearch();
      searchInput.focus();
    });

    // View Switching
    function switchView(viewName) {
      state.activeView = viewName;
      btnViewGraph.classList.toggle("active", viewName === "graph");
      btnViewStudy.classList.toggle("active", viewName === "study");
      graphViewEl.classList.toggle("active", viewName === "graph");
      studyViewEl.classList.toggle("active", viewName === "study");
      if (viewName === "graph") {
        // Re-center gently if needed
        setTimeout(function () {
          if (state.selectedNodeId) {
            graph.focusNode(state.selectedNodeId);
          }
        }, 40);
      }
    }

    btnViewGraph.addEventListener("click", function () {
      switchView("graph");
    });
    btnViewStudy.addEventListener("click", function () {
      switchView("study");
    });

    // Study Sub-tabs
    function switchStudyTab(tabName) {
      state.activeStudyTab = tabName;
      var isConcepts = tabName === "concepts";
      tabConceptCards.classList.toggle("active", isConcepts);
      tabFlashcards.classList.toggle("active", !isConcepts);
      tabConceptCards.setAttribute("aria-selected", String(isConcepts));
      tabFlashcards.setAttribute("aria-selected", String(!isConcepts));
      panelConceptCards.classList.toggle("active", isConcepts);
      panelFlashcards.classList.toggle("active", !isConcepts);
    }

    tabConceptCards.addEventListener("click", function () {
      switchStudyTab("concepts");
    });
    tabFlashcards.addEventListener("click", function () {
      switchStudyTab("flashcards");
    });

    // Drawer Rendering
    function getConnectedLinks(nodeId) {
      return data.links
        .filter(function (l) {
          return l.source === nodeId || l.target === nodeId;
        })
        .map(function (l) {
          var otherId = l.source === nodeId ? l.target : l.source;
          return {
            link: l,
            other: nodeMap[otherId]
          };
        })
        .filter(function (item) {
          return Boolean(item.other);
        });
    }

    function openDrawer(nodeId) {
      var node = nodeMap[nodeId];
      if (!node) return;
      state.selectedNodeId = nodeId;
      state.hideVietnameseMeaning = false;

      var cat = categoriesMap[node.category];
      var statusBadge =
        node.status === "learned"
          ? '<span class="badge badge-learned">Đã đọc · Hạt đã gieo</span>'
          : '<span class="badge badge-seed">Hạt giống chờ</span>';
      var catBadge = cat
        ? '<span class="badge badge-category">' + escapeHtml(cat.nameVi) + "</span>"
        : "";
      drawerBadgesEl.innerHTML = statusBadge + catBadge;

      var html = "";
      html += '<h2 class="drawer-title-vi">' + escapeHtml(node.titleVi) + "</h2>";
      html += '<p class="drawer-title-en">' + escapeHtml(node.titleEn) + "</p>";
      if (node.sanskritPali) {
        html += '<p class="drawer-sanskrit">' + escapeHtml(node.sanskritPali) + "</p>";
      }
      html += '<div class="drawer-chapter">📖 ' + escapeHtml(node.chapterRef) + "</div>";

      if (node.status === "learned") {
        // Essence Callout
        html +=
          '<div class="essence-callout">' +
          '<div class="callout-label">Ý cốt lõi</div>' +
          '<p class="essence-text">' +
          formatRichText(node.essenceVi) +
          "</p>" +
          "</div>";

        // Explanation
        if (Array.isArray(node.explanationVi) && node.explanationVi.length > 0) {
          html += '<section class="drawer-section">';
          html += '<h3 class="section-title">Giải thích &amp; Hình ảnh ẩn dụ</h3>';
          html += '<div class="explanation-prose">';
          node.explanationVi.forEach(function (para) {
            html += "<p>" + formatRichText(para) + "</p>";
          });
          html += "</div></section>";
        }

        // English Corner
        if (Array.isArray(node.englishCorner) && node.englishCorner.length > 0) {
          html += '<section class="drawer-section">';
          html += '<div class="section-header-row">';
          html += '<h3 class="section-title">Góc học Tiếng Anh</h3>';
          html +=
            '<button id="toggle-vi-meaning" class="toggle-vi-btn" type="button">Ẩn nghĩa Việt để tự nhẩm</button>';
          html += "</div>";
          html += '<div class="vocab-list">';
          node.englishCorner.forEach(function (item, idx) {
            html +=
              '<div class="vocab-card" data-vocab-idx="' +
              idx +
              '" title="Bấm để ẩn/hiện nghĩa tiếng Việt">' +
              '<div class="vocab-term-row">' +
              '<span class="vocab-term">' +
              escapeHtml(item.term) +
              "</span>" +
              '<span class="vocab-hint">Bấm để ẩn/hiện</span>' +
              "</div>" +
              '<div class="vocab-meaning">' +
              escapeHtml(item.meaningVi) +
              "</div>" +
              (item.quote
                ? '<blockquote class="vocab-quote">“' + escapeHtml(item.quote) + "”</blockquote>"
                : "") +
              "</div>";
          });
          html += "</div></section>";
        }
      } else {
        // Seed Node Invitation
        html +=
          '<div class="seed-invitation">' +
          '<h3 class="seed-invitation-title">🌱 Hạt giống chờ gieo trong khu vườn</h3>' +
          "<p>" +
          escapeHtml(node.seedTeaserVi || node.essenceVi) +
          "</p>" +
          '<p><em>Gợi ý đọc tiếp: ' +
          escapeHtml(node.chapterRef) +
          "</em></p>" +
          "</div>";
      }

      // Connected Interbeing Network
      var connections = getConnectedLinks(node.id);
      if (connections.length > 0) {
        html += '<section class="drawer-section">';
        html += '<h3 class="section-title">Mạng lưới Tương tức</h3>';
        html += '<div class="related-list">';
        connections.forEach(function (conn) {
          var other = conn.other;
          var link = conn.link;
          html +=
            '<button class="related-item" type="button" data-jump-id="' +
            escapeHtml(other.id) +
            '">' +
            '<div class="related-top">' +
            '<span class="related-target">' +
            escapeHtml(other.titleVi) +
            " · <em>" +
            escapeHtml(other.titleEn) +
            "</em></span>" +
            '<span class="related-label">' +
            escapeHtml(link.labelVi) +
            "</span>" +
            "</div>" +
            '<p class="related-reason">' +
            escapeHtml(link.reasonVi) +
            "</p>" +
            "</button>";
        });
        html += "</div></section>";
      }

      // Personal Note
      var savedNote = safeStorageGet("note_" + node.id);
      var noteValue = savedNote !== null ? savedNote : node.personalNote || "";
      html += '<section class="drawer-section">';
      html += '<h3 class="section-title">Chiêm nghiệm cá nhân</h3>';
      html +=
        '<textarea id="drawer-note-input" class="note-textarea" placeholder="Ghi lại điều bạn thấy sáng rõ hoặc câu hỏi thực tập cho riêng mình...">' +
        escapeHtml(noteValue) +
        "</textarea>";
      html += '<div id="drawer-note-status" class="note-status"></div>';
      html += "</section>";

      drawerBodyEl.innerHTML = html;
      drawerEl.classList.add("is-open");
      drawerEl.setAttribute("aria-hidden", "false");

      // Bind drawer internal interactions
      var toggleViBtn = document.getElementById("toggle-vi-meaning");
      if (toggleViBtn) {
        toggleViBtn.addEventListener("click", function () {
          state.hideVietnameseMeaning = !state.hideVietnameseMeaning;
          toggleViBtn.classList.toggle("active", state.hideVietnameseMeaning);
          toggleViBtn.textContent = state.hideVietnameseMeaning
            ? "Hiện lại nghĩa Việt"
            : "Ẩn nghĩa Việt để tự nhẩm";

          var cards = drawerBodyEl.querySelectorAll(".vocab-card");
          cards.forEach(function (card) {
            card.classList.toggle("is-vi-hidden", state.hideVietnameseMeaning);
          });
        });
      }

      drawerBodyEl.querySelectorAll(".vocab-card").forEach(function (card) {
        card.addEventListener("click", function () {
          card.classList.toggle("is-vi-hidden");
        });
      });

      drawerBodyEl.querySelectorAll("[data-jump-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var targetId = btn.getAttribute("data-jump-id");
          switchView("graph");
          graph.focusNode(targetId);
          openDrawer(targetId);
        });
      });

      var noteInput = document.getElementById("drawer-note-input");
      var noteStatus = document.getElementById("drawer-note-status");
      if (noteInput) {
        var saveTimer = null;
        noteInput.addEventListener("input", function () {
          if (saveTimer) clearTimeout(saveTimer);
          noteStatus.textContent = "Đang lưu...";
          saveTimer = setTimeout(function () {
            var ok = safeStorageSet("note_" + node.id, noteInput.value);
            noteStatus.textContent = ok
              ? "Đã lưu chiêm nghiệm trên trình duyệt."
              : "Không thể lưu vào bộ nhớ trình duyệt (chế độ riêng tư).";
          }, 300);
        });
      }
    }

    function closeDrawer(clearGraph) {
      drawerEl.classList.remove("is-open");
      drawerEl.setAttribute("aria-hidden", "true");
      state.selectedNodeId = null;
      if (clearGraph !== false) {
        graph.clearSelection();
      }
    }

    drawerCloseBtn.addEventListener("click", function () {
      closeDrawer(true);
    });

    // Concept Cards Grid (Study View)
    function renderConceptCards(matchedMap) {
      var filtered = data.nodes.filter(function (node) {
        var catOk = state.activeCategory === "all" || node.category === state.activeCategory;
        var searchOk = !matchedMap || matchedMap[node.id] === true;
        return catOk && searchOk;
      });

      if (filtered.length === 0) {
        conceptCardsGrid.innerHTML =
          '<p style="color:var(--text-muted);">Không tìm thấy khái niệm nào phù hợp.</p>';
        return;
      }

      var html = "";
      filtered.forEach(function (node) {
        var cat = categoriesMap[node.category];
        var isSeed = node.status === "seed";
        html +=
          '<article class="concept-card ' +
          (isSeed ? "is-seed" : "") +
          '" data-card-id="' +
          escapeHtml(node.id) +
          '">' +
          '<div class="concept-card-top">' +
          '<span class="badge ' +
          (isSeed ? "badge-seed" : "badge-learned") +
          '">' +
          (isSeed ? "Hạt giống chờ" : "Đã đọc") +
          "</span>" +
          (cat ? '<span class="badge badge-category">' + escapeHtml(cat.nameVi) + "</span>" : "") +
          "</div>" +
          "<div>" +
          "<h3>" +
          escapeHtml(node.titleVi) +
          "</h3>" +
          '<div class="concept-card-en">' +
          escapeHtml(node.titleEn) +
          "</div>" +
          "</div>" +
          '<p class="concept-card-essence">' +
          escapeHtml(isSeed ? node.seedTeaserVi || node.essenceVi : node.essenceVi) +
          "</p>" +
          '<div class="concept-card-footer">' +
          "<span>" +
          escapeHtml(node.chapterRef) +
          "</span>" +
          "<span>Mở đọc →</span>" +
          "</div>" +
          "</article>";
      });
      conceptCardsGrid.innerHTML = html;
    }

    conceptCardsGrid.addEventListener("click", function (e) {
      var card = e.target.closest("[data-card-id]");
      if (!card) return;
      var id = card.getAttribute("data-card-id");
      graph.focusNode(id);
      openDrawer(id);
    });

    // Flashcards Engine
    function buildFlashcardDeck() {
      var deck = [];
      data.nodes.forEach(function (node) {
        if (Array.isArray(node.englishCorner)) {
          node.englishCorner.forEach(function (item) {
            deck.push({
              conceptTitleVi: node.titleVi,
              conceptTitleEn: node.titleEn,
              term: item.term,
              meaningVi: item.meaningVi,
              quote: item.quote || ""
            });
          });
        }
      });
      state.fcDeck = deck;
      state.fcIndex = 0;
      state.fcFlipped = false;
    }

    function renderFlashcard() {
      if (state.fcDeck.length === 0) {
        fcCounter.textContent = "0 / 0";
        fcFrontMain.textContent = "Chưa có từ vựng nào.";
        return;
      }

      var card = state.fcDeck[state.fcIndex];
      fcCounter.textContent = state.fcIndex + 1 + " / " + state.fcDeck.length;
      flashcardEl.classList.toggle("is-flipped", state.fcFlipped);

      fcFrontBadge.textContent = card.conceptTitleVi + " · " + card.conceptTitleEn;
      if (state.fcDirection === "en-vi") {
        fcFrontMain.textContent = card.term;
        fcBackBadge.textContent = "Nghĩa tiếng Việt & Trích dẫn";
        fcBackMain.textContent = card.meaningVi;
      } else {
        fcFrontMain.textContent = card.meaningVi;
        fcBackBadge.textContent = "Thuật ngữ Tiếng Anh & Trích dẫn";
        fcBackMain.textContent = card.term;
      }

      if (card.quote) {
        fcBackQuote.textContent = "“" + card.quote + "”";
        fcBackQuote.classList.remove("hidden");
      } else {
        fcBackQuote.classList.add("hidden");
      }
    }

    function flipFlashcard() {
      state.fcFlipped = !state.fcFlipped;
      flashcardEl.classList.toggle("is-flipped", state.fcFlipped);
    }

    flashcardEl.addEventListener("click", flipFlashcard);
    fcFlipBtn.addEventListener("click", flipFlashcard);

    flashcardEl.addEventListener("keydown", function (e) {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        flipFlashcard();
      }
    });

    fcPrevBtn.addEventListener("click", function () {
      if (state.fcDeck.length === 0) return;
      state.fcIndex = (state.fcIndex - 1 + state.fcDeck.length) % state.fcDeck.length;
      state.fcFlipped = false;
      renderFlashcard();
    });

    fcNextBtn.addEventListener("click", function () {
      if (state.fcDeck.length === 0) return;
      state.fcIndex = (state.fcIndex + 1) % state.fcDeck.length;
      state.fcFlipped = false;
      renderFlashcard();
    });

    fcShuffleBtn.addEventListener("click", function () {
      for (var i = state.fcDeck.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = state.fcDeck[i];
        state.fcDeck[i] = state.fcDeck[j];
        state.fcDeck[j] = tmp;
      }
      state.fcIndex = 0;
      state.fcFlipped = false;
      renderFlashcard();
    });

    fcDirEnVi.addEventListener("click", function () {
      state.fcDirection = "en-vi";
      state.fcFlipped = false;
      fcDirEnVi.classList.add("active");
      fcDirViEn.classList.remove("active");
      renderFlashcard();
    });

    fcDirViEn.addEventListener("click", function () {
      state.fcDirection = "vi-en";
      state.fcFlipped = false;
      fcDirViEn.classList.add("active");
      fcDirEnVi.classList.remove("active");
      renderFlashcard();
    });

    // Global Escape to close drawer
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && drawerEl.classList.contains("is-open")) {
        closeDrawer(true);
      }
    });

    // Initial render
    renderFilters();
    renderConceptCards(null);
    buildFlashcardDeck();
    renderFlashcard();
  });
})(window);
