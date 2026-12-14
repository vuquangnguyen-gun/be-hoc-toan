# Bé Học Toán: hướng dẫn cho bố mẹ

App web (PWA) dạy bé cộng, trừ theo hàng dọc, có giọng đọc và nghe giọng bé. Chạy trên **iPad (Safari)** và **Android (Chrome)**, không cần cài từ App Store.

**Link app:** https://vuquangnguyen-gun.github.io/be-hoc-toan/ (đã đưa lên GitHub Pages, có thể bỏ qua mục 1 và làm từ mục 2)

---

## 1. Đưa app lên mạng (miễn phí, làm 1 lần)

> App đã được đưa lên GitHub Pages ở link trên. Mục này chỉ để tham khảo, khi muốn đưa lên chỗ khác.
>
> **Cập nhật app**: sửa file trong repo `be-hoc-toan` trên GitHub (hoặc nhờ Claude sửa rồi đẩy lên). Khoảng 1–2 phút sau link sẽ chạy bản mới; trên iPad đóng tab rồi mở lại link.

iPad chỉ cho trang web dùng micro khi trang chạy bằng **https**. Vì vậy cần đưa cả thư mục `be-hoc-toan` lên một nơi lưu trữ miễn phí. Chọn **một** trong hai cách sau.

### Cách A: Netlify (dễ nhất, kéo-thả)
1. Trên máy tính, vào **https://app.netlify.com/drop**, đăng ký tài khoản miễn phí (email hoặc Google).
2. Kéo **cả thư mục `be-hoc-toan`** thả vào ô kéo-thả trên trang.
3. Vài giây sau bạn có link dạng `https://ten-gi-do.netlify.app`. Có thể đổi tên trong phần cài đặt của site (*Site configuration → Change site name*).
4. Khi cần cập nhật app: mở site trên Netlify, vào mục **Deploys**, kéo-thả thư mục mới vào.

### Cách B: GitHub Pages
1. Tạo tài khoản ở **https://github.com**.
2. Bấm **New repository**, đặt tên `be-hoc-toan`, chọn **Public**, bấm *Create repository*.
3. Bấm **uploading an existing file**, kéo **tất cả file và thư mục `icons`** bên trong `be-hoc-toan` vào, rồi bấm *Commit changes*.
4. Vào **Settings → Pages**: *Source* chọn **Deploy from a branch**, *Branch* chọn **main** và **/(root)**, bấm *Save*.
5. Khoảng 1–2 phút sau, link sẽ là `https://<tên-tài-khoản>.github.io/be-hoc-toan/`.

> App không chứa thông tin cá nhân. Số sao và từ điển phát âm của bé chỉ lưu trên chính iPad, không lưu trên mạng.

---

## 2. Chuẩn bị iPad (làm 1 lần)

1. **Bật Đọc chính tả**: *Cài đặt → Cài đặt chung → Bàn phím → bật “Bật Đọc chính tả”*. Nếu chưa có bàn phím Tiếng Việt thì thêm: *Bàn phím → Bàn phím → Thêm bàn phím mới → Tiếng Việt*.
2. **Tải giọng đọc tiếng Việt hay hơn** (nên làm): *Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Việt → Linh*, chọn bản **Nâng cao** nếu có.
3. Mở link app bằng **Safari**. Lần đầu bé bấm micro, iPad sẽ hỏi quyền dùng micro và nhận dạng giọng nói: chọn **Cho phép**.
4. Tạo biểu tượng cho bé mở nhanh: trong Safari bấm **Chia sẻ → Thêm vào MH chính**.
   - Nếu màn hình đó có công tắc kiểu *“Mở dưới dạng ứng dụng web”*, hãy **tắt** nó để app mở trong Safari.
   - Lý do: theo các báo cáo của nhà phát triển, iPad thường **không cho nhận giọng nói** khi trang chạy dạng “ứng dụng web” từ màn hình chính. Nếu mở từ biểu tượng mà micro không chạy, cứ mở link bằng Safari.
5. **Kiểm tra**: trong app, **giữ nút cài đặt** (góc trên bên trái trang chủ) khoảng 1 giây, bấm **Thử micro**, nói *“mười ba trừ chín bằng bốn”*. App phải hiện lại đúng câu đó.

**Cần có Internet** để app nghe được giọng bé. iPad gửi đoạn giọng nói lên máy chủ của Apple để chuyển thành chữ (Android thì gửi lên Google). Các phần còn lại (giọng đọc, sinh đề, chấm bài) chạy ngay trên máy.

### Android
Mở link bằng **Chrome**, cho phép micro. Muốn có biểu tượng thì vào menu **⋮ → Thêm vào màn hình chính**.

---

## 3. Bé học như thế nào

1. Bé bấm **Bắt đầu**, chọn **Phép cộng / Phép trừ**, rồi chọn **2 chữ số / 3 chữ số**.
2. **Xếp số hàng trên**: bé kéo các chữ số vào ô (hoặc chạm vào chữ số rồi chạm vào ô; chạm vào số đã xếp để lấy ra), xong bấm **Xong**.
   - Xếp sai: cô hỏi từng chữ số *“Số 6 là số hàng chục hay hàng đơn vị?”* → *“Số hàng chục nằm đằng trước hay đằng sau?”*… Bé trả lời đúng hết thì được xếp lại.
3. **Xếp số hàng dưới** theo cách tương tự. Ví dụ với 53 − 9, bé phải đặt số 9 vào ô hàng đơn vị (bên phải).
4. **Điền kết quả** bằng bàn phím số (bắt đầu từ ô hàng đơn vị), rồi bấm **Xong**.
   - Đúng: bé được khen và nhận 1 sao.
   - Sai: cô dẫn đi từng hàng, bắt đầu từ hàng đơn vị: *“Số 3 có trừ cho số 9 được không?”* → *“Vì sao không trừ được?”* (bé: *“vì 3 nhỏ hơn 9”*) → *“Không trừ được thì phải làm sao?”* (bé: *“mượn 1 từ số 5”*) → *“Số 3 mượn 1 thì thành mấy?”* → *“13 trừ 9 bằng mấy?”*… Sau mỗi hàng bé tự viết chữ số vào ô.
   - App **không gợi ý, không nói đáp án**. Bé phải trả lời đúng mới đi tiếp.

**Trả lời bằng giọng nói**: sau mỗi câu hỏi, app tự bật micro (nút micro chuyển màu đỏ). Nếu không thấy micro tự bật, bé bấm nút micro rồi nói. Nút 🔊 ở góc trên để nghe lại câu hỏi.

---

## 4. Khi bé phát âm chưa chuẩn

App xử lý theo 3 lớp:

1. **Tự châm chước**: app bỏ qua dấu thanh và các cặp âm trẻ hay nói lẫn, như *tr/ch, s/x, l/n, d/gi/r, c/t cuối, n/ng cuối*. Ví dụ app vẫn hiểu *“đằng chước”* là *đằng trước*, *“hàng trục”* là *hàng chục*, *“mười bống”* là *14*, *“nớn hơn”* là *lớn hơn*.
2. **Luyện giọng cho bé** (*Cài đặt → Luyện giọng cho bé*): bấm micro cạnh từng từ (*được, không, hàng chục, đằng trước, nhỏ hơn, mượn, các số 0–19…*). App đọc mẫu, bé nói theo:
   - App hiểu đúng thì hiện ✓.
   - App nghe sai thì **tự ghi nhớ** cách app nghe giọng bé để lần sau hiểu.
   - Nếu cách bé nói dễ lẫn với một từ khác (ví dụ app nghe thành “đằng sau” trong khi bé định nói “đằng trước”), app **không** ghi nhớ, để tránh chấm sai.
3. **Bố mẹ chấm** (nút ✓ / ✗ cạnh micro): nếu bé trả lời đúng mà app không hiểu, bố mẹ bấm ✓ để bé đi tiếp. App sẽ hỏi *“Ghi nhớ: bé nói … nghĩa là …?”*; bấm **Ghi nhớ** để lần sau app tự hiểu.

Mọi thứ app đã ghi nhớ nằm trong *Cài đặt → Từ điển phát âm của bé*. Dòng nào ghi nhầm thì bấm **Xoá**. Bố mẹ cũng có thể tự thêm bằng tay.

Nếu iPad không nghe được giọng nói (ví dụ không có mạng), bé vẫn học được: bé trả lời to, bố mẹ chấm bằng ✓ / ✗.

---

## 5. Cài đặt khác (giữ nút cài đặt 1 giây)

- **Giọng đọc, tốc độ đọc**.
- **Tự động nghe sau mỗi câu hỏi** (tắt đi nếu muốn bé tự bấm micro).
- **Hiện chữ “app nghe được”**: giúp bố mẹ biết app đã nghe bé nói gì.
- **Có nhớ / có mượn**: lúc có lúc không / luôn có / không có. Đề luôn nhớ hoặc mượn **nhiều nhất 1 lần**, kết quả cùng số chữ số với số thứ nhất, và các chữ số trong mỗi số không trùng nhau (để câu hỏi “số 6 là hàng gì” không bị nhập nhằng).
- **Hiện chữ câu hỏi** (tắt đi nếu muốn bé tập nghe).
- **Sao thưởng**: xem và đặt lại số sao.

---

## 6. Các file trong thư mục

| File | Nội dung |
|---|---|
| `index.html` | Trang chính |
| `styles.css` | Giao diện |
| `app.js` | Điều khiển bài học, giọng đọc, micro |
| `logic.js` | Sinh đề, kịch bản câu hỏi, chấm câu trả lời, từ điển phát âm |
| `sw.js`, `manifest.webmanifest`, `icons/` | Phần “web app” (biểu tượng, mở nhanh) |

**Thử trên máy tính**: trong thư mục này chạy `python -m http.server 8000`, rồi mở `http://localhost:8000` bằng Chrome hoặc Edge. Micro chạy được trên `localhost`, nhưng không chạy được khi mở thẳng file `index.html`.
