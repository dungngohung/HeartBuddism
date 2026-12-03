# Hướng dẫn Subagent — Khu vườn Tri thức Tương tức (*Trái Tim Của Bụt*)

Tài liệu chuẩn dành cho mọi AI / Subagent (Claude, Codex/ChatGPT, Cursor, Gemini, Antigravity) khi chuyển hóa một khái niệm người dùng đọc được từ sách thành dữ liệu hiển thị trên ứng dụng web.

---

## 1. Mục đích & Nguyên tắc bất biến

1. **Độc nguồn sách gốc**: Mọi nội dung, ẩn dụ, thuật ngữ và câu trích dẫn tiếng Anh (`quote`) phải trích xuất trực tiếp từ kho văn bản thuần UTF-8 `book/chapters/*.txt` (tách nguyên văn 538/538 trang từ *The Heart of the Buddha's Teaching* — Thích Nhất Hạnh, bản Rider/Random House, kèm mốc `=== [PAGE N] ===`). File `.pdf` gốc đã được gỡ bỏ để tránh phình token đa phương thức; **không** bịa đặt, không pha nguồn ngoài.
2. **Kiến trúc tĩnh `0` cài đặt (`file://` an toàn)**:
   - Chỉ sửa dữ liệu tại `data/concepts.js` (biến toàn cục `window.KNOWLEDGE_DATA`).
   - Tuyệt đối không thêm `package.json`, `npm`, CDN ngoài, `<script type="module">` hay `fetch()`.
3. **Bảo mật bản quyền**: Toàn bộ thư mục `book/` (gồm `book-index.json`, `chapters/*.txt`) đã nằm trong `.gitignore`. **Tuyệt đối không** `git add` hoặc commit `book/` lên Git.

---

## 2. Bản đồ tệp hệ thống

| Đường dẫn | Vai trò |
| :--- | :--- |
| `book/book-index.json` | Mục lục & chỉ mục khái niệm (`parts`, `chapters[].pageLines`, `subjectIndex[].textRanges`) ánh xạ chính xác từng trang `1..538` sang `StartLine..EndLine` của từng file `.txt`. |
| `book/chapters/*.txt` | Kho văn bản gốc 35 file theo chương (`00-front-matter.txt` → `33-back-matter.txt`), giữ nguyên dấu mốc `=== [PAGE N] ===`. Nguồn chuẩn duy nhất để đọc sách. |
| `data/concepts.js` | Kho dữ liệu duy nhất nạp vào web qua `window.KNOWLEDGE_DATA` (`meta`, `categories`, `nodes`, `links`). |
| `index.html` | Khung HTML5 thuần, nạp classic scripts theo thứ tự: `data/concepts.js` → `js/graph.js` → `js/app.js`. |
| `js/graph.js` | Bộ vẽ sơ đồ SVG (`KnowledgeGraph`): kéo thả hạt, pan/zoom, đường cong Bezier có nhãn, `focusNode()`. |
| `js/app.js` | Tìm kiếm không dấu/có dấu, lọc chủ đề, Ngăn đọc chi tiết, Góc học Tiếng Anh, Flashcard, `localStorage`. |

---

## 3. Quy trình 4 bước chuyển hóa 1 khái niệm

### Bước 1: Tra vị trí sách tiết kiệm token
1. Mở `book/book-index.json`, tìm từ khóa trong `subjectIndex` (đọc `textRanges[].textFile`, `startLine..endLine`) hoặc tra `chapters[].keyConceptsEn` và `chapters[].pageLines`.
2. Nếu từ khóa hiếm chưa có trong `subjectIndex`, tìm trong file `book/chapters/32-index.txt` để xác định khái niệm liên quan, rồi đối chiếu lại chương tương ứng trong `book/book-index.json`.
3. Dùng `read_file` đọc đúng `StartLine..EndLine` (thường ~80–250 dòng) trên file `book/chapters/<file>.txt` tương ứng. **Không** đọc toàn bộ nhiều chương cùng lúc.

### Bước 2: Chắt lọc nội dung chuẩn Sư Ông
1. **Song ngữ & Thuật ngữ gốc**: Chốt `titleVi`, `titleEn`, `sanskritPali`, `chapterRef` (dựa theo `=== [PAGE N] ===` trong `.txt`).
2. **`essenceVi`**: 1–2 câu cốt lõi, súc tích, dễ nhớ.
3. **`explanationVi`**: Mảng các đoạn văn tiếng Việt trong sáng, ấm áp, giữ đúng mạch và **các hình ảnh ẩn dụ đặc sắc** của Sư Ông trong đoạn sách vừa đọc (hỗ trợ `**in đậm**` và `*in nghiêng*`).
4. **`englishCorner`**: Chọn 4–6 từ khóa hoặc cụm diễn đạt tiếng Anh đắt giá kèm `meaningVi` và `quote` (trích nguyên văn câu từ `book/chapters/*.txt`).
5. **Tương tức (`links`)**: Xác định khái niệm mới nối với những hạt nào đã có trong `data/concepts.js` (nêu rõ `labelVi`, `labelEn`, `reasonVi`).

### Bước 3: Cập nhật `data/concepts.js`
1. **Nâng cấp hạt giống chờ (`seed` → `learned`)**: Nếu khái niệm đã tồn tại với `status: "seed"`, **bắt buộc giữ nguyên `id`** (và tọa độ `x`, `y` nếu hợp lý), chỉ đổi `status` thành `"learned"` và điền đầy đủ nội dung để bảo toàn toàn bộ `links` hiện có.
2. **Gieo hạt mới**: Nếu là khái niệm hoàn toàn mới, thêm node `learned` với `id` dạng `kebab-case` và tọa độ `x`, `y` cân đối (tránh đè lên node khác, mỗi thẻ rộng `176×76`). Có thể gieo thêm 1–3 node `status: "seed"` cho các khái niệm liên quan chưa đọc tới.
3. **Danh sách `category` hợp lệ hiện có**:
   - `"nhap-mon-nhan-thuc"` (*Nhận thức & Thực tại*)
   - `"giao-phap-cot-loi"` (*Giáo pháp Cốt lõi*)
   - `"tam-giai-thoat"` (*Tam Giải Thoát Môn*)

#### Schema chuẩn xác của `data/concepts.js`
```js
// Node đã đọc (status: "learned")
{
  id: "ten-khai-niem",
  status: "learned",
  titleVi: "Tên tiếng Việt",
  titleEn: "English Title",
  sanskritPali: "Sanskrit / Pali",
  category: "giao-phap-cot-loi",
  chapterRef: "Chapter X: Title (pp. 10–15)",
  addedDate: "YYYY-MM-DD",
  x: 0,
  y: 0,
  essenceVi: "1-2 câu cốt lõi dễ nhớ.",
  explanationVi: [
    "Đoạn 1 có thể dùng **in đậm** và *in nghiêng*.",
    "Đoạn 2 gắn liền hình ảnh ẩn dụ của Sư Ông."
  ],
  englishCorner: [
    {
      term: "Key English term",
      meaningVi: "Nghĩa tiếng Việt ngắn gọn",
      quote: "Exact verbatim sentence from the book."
    }
  ],
  personalNote: "Câu hỏi gợi ý chiêm nghiệm ban đầu."
}

// Node hạt giống chờ (status: "seed")
{
  id: "hat-giong-moi",
  status: "seed",
  titleVi: "Tên hạt giống",
  titleEn: "Seed Title",
  sanskritPali: "Sanskrit / Pali",
  category: "nhap-mon-nhan-thuc",
  chapterRef: "Chapter Y (pp. 20–25)",
  addedDate: "YYYY-MM-DD",
  x: 180,
  y: 160,
  seedTeaserVi: "1-2 câu khơi gợi vì sao nên đọc tiếp khái niệm này.",
  essenceVi: "Tóm tắt ngắn.",
  explanationVi: [],
  englishCorner: [],
  personalNote: ""
}

// Liên kết tương tức (trong mảng links)
{
  id: "link-nguon-dich",
  source: "id-node-nguon",
  target: "id-node-dich",
  labelVi: "động từ nối tiếng Việt",
  labelEn: "english link label",
  reasonVi: "Giải thích ngắn gọn vì sao hai khái niệm này tương tức."
}
```

### Bước 4: Kiểm tra toàn vẹn & Git Commit
Chạy lệnh kiểm tra cú pháp, tính duy nhất của `id`, và tính toàn vẹn của mọi `links` trước khi commit:

```powershell
node --check data/concepts.js
node -e "const fs=require('fs'),vm=require('vm');const ctx={window:{}};vm.runInNewContext(fs.readFileSync('data/concepts.js','utf8'),ctx);const d=ctx.window.KNOWLEDGE_DATA;const ids=new Set(d.nodes.map(n=>n.id));if(ids.size!==d.nodes.length)throw new Error('Duplicate node id');for(const l of d.links){if(!ids.has(l.source)||!ids.has(l.target))throw new Error('Broken link: '+l.id);}console.log('OK:',d.nodes.length,'nodes,',d.links.length,'links');"
git status
```

Đảm bảo `git status` không có `book/` hay `*.pdf`, sau đó commit lên nhánh `main`:
```powershell
git add data/concepts.js
git commit -m "feat: add <concept-slug> to knowledge map"
```
