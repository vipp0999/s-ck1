const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');

const filesToMerge = [
  'theory_notes.js',
  'questions_chude1.js',
  'questions_chude2.js',
  'questions_bai6.js',
  'questions_bai7.js',
  'questions_bai8.js',
  'questions_bai9.js',
  'extra_bai1.js',
  'extra_bai2.js',
  'extra_bai3.js',
  'extra_bai4.js',
  'extra_bai5.js',
  'extra_bai6.js',
  'extra_bai7.js',
  'extra_bai8.js',
  'extra_bai9.js'
];

let combinedDataJS = filesToMerge
  .map(f => fs.readFileSync(path.join(SRC, f), 'utf8'))
  .join('\n\n');

combinedDataJS += `\n\nconst QUESTION_BANK = [
  ...QUESTIONS_CHUDE1,
  ...EXTRA_BAI1,
  ...EXTRA_BAI2,
  ...EXTRA_BAI3,
  ...QUESTIONS_CHUDE2,
  ...EXTRA_BAI4,
  ...EXTRA_BAI5,
  ...QUESTIONS_BAI6,
  ...EXTRA_BAI6,
  ...QUESTIONS_BAI7,
  ...EXTRA_BAI7,
  ...QUESTIONS_BAI8,
  ...EXTRA_BAI8,
  ...QUESTIONS_BAI9,
  ...EXTRA_BAI9
].sort((a, b) => (a.lesson - b.lesson) || (a.type === b.type ? 0 : (a.type === 'mcq' ? -1 : 1)));\n`;

// Validate data in isolated VM context
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(combinedDataJS + '\nthis.__LESSONS = LESSONS; this.__QUESTION_BANK = QUESTION_BANK;', sandbox);

const lessons = sandbox.__LESSONS;
const bank = sandbox.__QUESTION_BANK;

if (!Array.isArray(lessons) || lessons.length !== 9) {
  throw new Error('Expected exactly 9 lessons, got ' + (lessons && lessons.length));
}

const seenIds = new Set();
const validLevels = new Set(['NB', 'TH', 'VD', 'VDC']);
const statsByLesson = {};

for (const q of bank) {
  if (!q.id || seenIds.has(q.id)) {
    throw new Error('Duplicate or missing question id: ' + q.id);
  }
  seenIds.add(q.id);
  if (q.lesson < 1 || q.lesson > 9) {
    throw new Error('Invalid lesson number in ' + q.id);
  }
  if (!validLevels.has(q.level)) {
    throw new Error('Invalid level in ' + q.id + ': ' + q.level);
  }
  statsByLesson[q.lesson] = statsByLesson[q.lesson] || { mcq: 0, tf: 0, milestone: 0 };
  if (q.milestone) statsByLesson[q.lesson].milestone++;

  if (q.type === 'mcq') {
    statsByLesson[q.lesson].mcq++;
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      throw new Error('MCQ must have 4 options: ' + q.id);
    }
    if (![0, 1, 2, 3].includes(q.ans)) {
      throw new Error('Invalid MCQ ans index in ' + q.id);
    }
    if (!q.q || !q.explain) {
      throw new Error('Missing stem or explain in ' + q.id);
    }
  } else if (q.type === 'tf') {
    statsByLesson[q.lesson].tf++;
    if (!q.passage || !Array.isArray(q.items) || q.items.length !== 4) {
      throw new Error('TF must have passage and 4 items: ' + q.id);
    }
    const labels = ['a', 'b', 'c', 'd'];
    q.items.forEach((it, idx) => {
      if (it.label !== labels[idx]) throw new Error('Invalid TF label in ' + q.id);
      if (typeof it.ans !== 'boolean') throw new Error('TF ans must be boolean in ' + q.id);
      if (!it.text || !it.explain) throw new Error('Missing text/explain in TF item ' + q.id);
    });
  } else {
    throw new Error('Unknown question type in ' + q.id);
  }
}

for (let l = 1; l <= 9; l++) {
  const st = statsByLesson[l];
  if (!st || st.mcq !== 45 || st.tf !== 5) {
    throw new Error(`Lesson ${l} expected 45 MCQ + 5 TF (50 total), got ${JSON.stringify(st)}`);
  }
}

const template = fs.readFileSync(path.join(SRC, 'template.html'), 'utf8');
const marker = '/*__INJECT_DATA_HERE__*/';
if (!template.includes(marker)) {
  throw new Error('Template marker not found!');
}

const finalHTML = template.split(marker).join(combinedDataJS);

// Syntax-check embedded <script> block
const scriptMatch = finalHTML.match(/<script>([\s\S]*)<\/script>/);
if (!scriptMatch) {
  throw new Error('Could not extract <script> block for syntax verification!');
}
new vm.Script(scriptMatch[1], { filename: 'index.inline.js' });

// Write index.html and standalone Vietnamese offline copy
fs.writeFileSync(path.join(ROOT, 'index.html'), finalHTML, 'utf8');
fs.writeFileSync(path.join(ROOT, 'On_Tap_Lich_Su_12_Bai1_9_Azota_Offline.html'), finalHTML, 'utf8');
fs.writeFileSync(path.join(ROOT, '.nojekyll'), '', 'utf8');

// Write manifest.json
const iconSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'%3E%3Crect width='192' height='192' rx='40' fill='%230062ff'/%3E%3Ctext x='96' y='118' font-family='Arial,sans-serif' font-size='78' font-weight='900' text-anchor='middle' fill='%23ffffff'%3EA10%3C/text%3E%3Ccircle cx='150' cy='46' r='16' fill='%23ffd43b'/%3E%3C/svg%3E";
const manifest = {
  name: "Azota Lịch Sử 12 – 450 Câu Ôn Tập Bài 1 Đến Bài 9 (50 Câu/Bài)",
  short_name: "Azota Sử 12",
  description: "Ngân hàng 450 câu hỏi lớn (585 lệnh hỏi — đúng 50 câu/bài sát SGK) ôn tập Lịch sử 12 từ Bài 1 đến Bài 9 từ cơ bản đến nâng cao dễ đạt 10, hỗ trợ làm Offline 100%.",
  start_url: "./index.html",
  scope: "./",
  display: "standalone",
  background_color: "#f2f5fa",
  theme_color: "#0062ff",
  icons: [
    { src: iconSvg, sizes: "192x192", type: "image/svg+xml", purpose: "any maskable" },
    { src: iconSvg, sizes: "512x512", type: "image/svg+xml", purpose: "any maskable" }
  ]
};
fs.writeFileSync(path.join(ROOT, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

// Write sw.js (Network-first with Offline fallback v3 — always gets latest update when online!)
const swCode = `const CACHE_NAME = 'azota-lichsu12-b1-9-v3';
const CORE_ASSETS = ['./', './index.html', './manifest.json'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      for (const asset of CORE_ASSETS) {
        try { await cache.add(new Request(asset, { cache: 'reload' })); } catch (e) {}
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' }).then(res => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(event.request, copy)).catch(() => {});
      }
      return res;
    }).catch(async () => {
      const cached = await caches.match(event.request, { ignoreSearch: true });
      if (cached) return cached;
      if (event.request.mode === 'navigate') {
        return (await caches.match('./index.html', { ignoreSearch: true }))
            || (await caches.match('./', { ignoreSearch: true }));
      }
    })
  );
});
`;
fs.writeFileSync(path.join(ROOT, 'sw.js'), swCode, 'utf8');

// Write README.md
const readme = `# Azota Lịch Sử 12 – 450 Câu Ôn Tập Bài 1 Đến Bài 9 (50 Câu/Bài Sát SGK)

Ứng dụng web ôn tập và thi thử môn **Lịch sử 12 (Chương trình GDPT 2018 – dùng chung cho cả 3 bộ sách Kết nối tri thức, Chân trời sáng tạo, Cánh Diều)** thiết kế theo phong cách **Azota**, sẵn sàng đẩy lên **GitHub Pages / Cloudflare Pages / Netlify** và hỗ trợ **làm Offline 100% không cần mạng**.

## ✨ Điểm nổi bật
- **Ngân hàng 450 câu hỏi lớn = 585 lệnh hỏi độc lập (đúng 50 câu mỗi bài)**:
  - **Phần I:** 405 câu trắc nghiệm 4 phương án (45 câu/bài) bám sát từng mục, ngày tháng, văn kiện, chiến dịch trong SGK và phân hóa 4 cấp độ \`Nhận biết → Thông hiểu → Vận dụng → Vận dụng cao\`.
  - **Phần II:** 45 câu trắc nghiệm Đúng/Sai (5 câu/bài = 180 mệnh đề \`a, b, c, d\`) chấm điểm bậc thang chuẩn quy chế mới của Bộ GD&ĐT (\`0,1 – 0,25 – 0,50 – 1,00 điểm\`).
  - **Chuyên đề 🕰️ Ôn Mốc Thời Gian & Sự Kiện SGK:** Lọc riêng các câu hỏi mốc lịch sử, ngày tháng, hội nghị, văn kiện cho từng bài hoặc xuyên suốt cả 9 bài để ghi nhớ siêu chắc.
- **Đầy đủ 9 bài học trọng tâm (Chủ đề 1, 2, 3 — mỗi bài đúng 50 câu)**:
  1. **Bài 1:** Liên hợp quốc *(50 câu)*
  2. **Bài 2:** Trật tự thế giới trong Chiến tranh lạnh *(50 câu)*
  3. **Bài 3:** Trật tự thế giới sau Chiến tranh lạnh *(50 câu)*
  4. **Bài 4:** Sự ra đời và phát triển của Hiệp hội các quốc gia Đông Nam Á (ASEAN) *(50 câu)*
  5. **Bài 5:** Cộng đồng ASEAN: Từ ý tưởng đến hiện thực *(50 câu)*
  6. **Bài 6:** Cách mạng tháng Tám năm 1945 *(50 câu)*
  7. **Bài 7:** Cuộc kháng chiến chống thực dân Pháp (1945 – 1954) *(50 câu)*
  8. **Bài 8:** Cuộc kháng chiến chống Mỹ, cứu nước (1954 – 1975) *(50 câu)*
  9. **Bài 9:** Cuộc đấu tranh bảo vệ Tổ quốc từ sau tháng 4 năm 1975 đến nay & Bài học lịch sử *(50 câu)*

## 🚀 Triển khai & Sử dụng Offline
- **GitHub Pages (hoặc Cloudflare Pages / Netlify với repo Private):** Upload 4 tệp \`index.html\`, \`manifest.json\`, \`sw.js\`, \`.nojekyll\`.
- **Làm Offline không cần Internet:** Mở trực tiếp tệp \`On_Tap_Lich_Su_12_Bai1_9_Azota_Offline.html\` (hoặc bấm nút \`💾 Lưu về làm Offline\` trên web).
`;
fs.writeFileSync(path.join(ROOT, 'README.md'), readme, 'utf8');

const totalMcq = bank.filter(q => q.type === 'mcq').length;
const totalTf = bank.filter(q => q.type === 'tf').length;
console.log('BUILD SUCCESS!');
console.log(`Total questions: ${bank.length} (${totalMcq} MCQ + ${totalTf} TF = ${totalMcq + totalTf * 4} prompts)`);
console.log('Per-lesson breakdown:', statsByLesson);
