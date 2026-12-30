# Grade 1 Learning World – Toán 1, Bài 1 (bản chạy thử)

## Chạy trên máy tính
ES Modules không chạy khi mở file trực tiếp (file://). Dùng máy chủ cục bộ:
    python3 -m http.server 8000
Mở http://localhost:8000

## Tạo giọng đọc (tùy chọn, nên làm)
    GOOGLE_TTS_API_KEY=xxxx node tools/generate_audio.mjs
Khi không có file, app dùng giọng máy của thiết bị.

## Kiểm thử logic
    node --test tests/

## Đưa lên iPad
1. Đưa thư mục lên GitHub Pages (HTTPS, cần cho Service Worker).
2. Mở đường dẫn trong Safari, chọn Chia sẻ → Thêm vào Màn hình chính.
3. Mở từng bài một lần khi có mạng để trình duyệt lưu file âm thanh.
4. Khi cập nhật, tăng hằng số CACHE trong sw.js.

## Kiểm tra trên iPad
- [ ] Làm đủ 8 câu, đúng/sai đều có phản hồi.
- [ ] Sai lần 1 có gợi ý; sai lần 2 có làm mẫu, không bị kẹt.
- [ ] Nút Dừng hoạt động bất cứ lúc nào, không có thông báo phạt.
- [ ] Đóng Safari giữa phiên, mở lại: các lượt đã làm vẫn còn trong Phụ huynh.
- [ ] Bật chế độ máy bay, mở lại app và làm bài.
- [ ] Phụ huynh: tiến độ chỉ hiện "Chưa có dữ liệu" khi chưa làm.
- [ ] Xuất sao lưu, xóa, rồi nhập lại thành công.
- [ ] Ch