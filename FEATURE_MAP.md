<!-- AI-MAP-RULES
1. READ FIRST before broad grep/search. Keep total <= 100 lines.
2. UPDATE ONLY affected rows when adding/editing/removing files, UI hooks, or APIs.
3. NO changelogs, constants, or prose explanations; keep the 3 sections below intact.
-->
# FEATURE_MAP — Quick Reference (AI Map)

## 1. Core Files

| File / Directory | Primary Role |
| :--- | :--- |
| `index.html` | App shell, SVG graph stage, study/flashcard view, and detail drawer (`file://` safe). |
| `css/styles.css` | Light/dark theme tokens, layout styles, graph SVG, drawer, and flashcard styles. |
| `data/concepts.js` | Static dataset (`window.KNOWLEDGE_DATA`: `categories`, `nodes`, `links`). |
| `js/graph.js` | Zero-dependency SVG `KnowledgeGraph` engine (drag, pan, zoom, Bezier links, highlights). |
| `js/app.js` | Main UI controller (search, filters, views, drawer, flashcards, `localStorage`). |
| `subagent.md` | Agent instructions & workflow for updating concepts/knowledge data. |
| `push-github.bat` | Windows batch helper to push local `main` commits to GitHub. |
| `.gitignore` | Excludes private `book/` source data from Git tracking. |

## 2. Layout / Architecture Overview

```text
+-------------------------------------------------------------------+
| TOP HEADER: Brand | #search-input | #btn-view-graph / study | Theme|
+-------------------------------------------------------------------+
| FILTER BAR: #category-filters (pills) | #garden-stats             |
+---------------------------------------+---------------------------+
| MAIN STAGE                            | CONCEPT DRAWER (slide-over|
|  - #graph-view (SVG #graph-svg:       |  / bottom-sheet)          |
|    pan/zoom/drag nodes & links)       |  - Essence & Explanation  |
|  - #study-view (#panel-concept-cards  |  - English Corner         |
|    & #panel-flashcards)               |  - Interbeing Links & Note|
+---------------------------------------+---------------------------+
Data: data/concepts.js (window.KNOWLEDGE_DATA) -> js/graph.js + js/app.js -> localStorage
```

## 3. Feature Mapping (Trigger -> Contract -> Handler -> State)

| Feature | UI / CLI Trigger | API / Event Contract | Handler & State |
| :--- | :--- | :--- | :--- |
| **Theme Toggle** | `#theme-toggle` | `click` -> `theme-light`/`theme-dark` | `js/app.js` (`applyTheme`), `localStorage` (`trai_tim_cua_but_theme`) |
| **Search Concepts** | `#search-input`, `#search-clear` | `input` / `click` -> `normalizeText()` match | `js/app.js` (`getSearchMatchedMap`, `applyFiltersAndSearch`), `state.searchQuery` |
| **Category Filter** | `#category-filters` (`.filter-pill`) | `click` `[data-cat]` -> `graph.setFilter()` | `js/app.js` (`renderFilters`, `applyFiltersAndSearch`), `state.activeCategory` |
| **View Switcher** | `#btn-view-graph`, `#btn-view-study` | `click` `[data-view]` -> toggle `.active` | `js/app.js` (`switchView`), `state.activeView` |
| **Graph Pan & Zoom** | `#zoom-in`, `#zoom-out`, `#zoom-reset`, wheel/drag | `click`, `wheel`, `pointer*` on `#graph-svg` | `js/graph.js` (`zoomBy`, `resetView`, `onMove`), `scale`, `tx`, `ty` |
| **Node Drag & Select** | `.graph-node`, `.graph-link-group` | `pointerdown`/`move`/`up`, `click` | `js/graph.js` (`_attachNodeDrag`, `focusNode`), `onSelectNode` |
| **Concept Drawer** | Node/link click, `[data-card-id]`, `#drawer-close`, `Esc` | `openDrawer(nodeId)` / `closeDrawer()` | `js/app.js` (`openDrawer`, `closeDrawer`), `state.selectedNodeId` |
| **Interbeing Jump** | `[data-jump-id]` inside `#drawer-body` | `click` -> switch to graph + focus node | `js/app.js` (`switchView("graph")`, `openDrawer`), `js/graph.js` (`focusNode`) |
| **English Meaning Toggle** | `#toggle-vi-meaning`, `.vocab-card` | `click` -> toggle `.is-vi-hidden` | `js/app.js` (`openDrawer`), `state.hideVietnameseMeaning` |
| **Personal Note** | `#drawer-note-input` | `input` (300ms debounce) -> `safeStorageSet` | `js/app.js` (`openDrawer`), `localStorage` (`trai_tim_cua_but_note_<id>`) |
| **Study Sub-tabs** | `#tab-concept-cards`, `#tab-flashcards` | `click` -> toggle `.study-subpanel.active` | `js/app.js` (`switchStudyTab`), `state.activeStudyTab` |
| **Concept Cards Grid** | `#concept-cards-grid` (`[data-card-id]`) | `click` -> `focusNode(id)` + `openDrawer(id)` | `js/app.js` (`renderConceptCards`), `js/graph.js` (`focusNode`) |
| **Flashcards Deck** | `#fc-dir-en-vi`, `#fc-dir-vi-en`, `#fc-shuffle` | `click` -> rebuild/shuffle `state.fcDeck` | `js/app.js` (`buildFlashcardDeck`, `renderFlashcard`), `state.fcDirection` |
| **Flashcards Nav & Flip** | `#flashcard-card`, `#fc-flip`, `#fc-prev`, `#fc-next` | `click`, `keydown` (`Space`/`Enter`) | `js/app.js` (`flipFlashcard`, `renderFlashcard`), `state.fcIndex`, `state.fcFlipped` |
