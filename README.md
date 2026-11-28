# Super Pip: Pixel Kingdom (Web Game 2D)

Một trò chơi platformer 2D phong cách Mario cổ điển kết hợp pixel art hiện đại, xây dựng hoàn toàn bằng **HTML5, CSS3, JavaScript thuần (ES6+), Canvas 2D API** và **Web Audio API** (không sử dụng React, Vue, Angular hay backend).

## Tính năng nổi bật

- **Màn hình mở đầu phong cách pixel-art**: Bảng điều khiển trước khi vào game, nút bắt đầu rõ ràng, chọn màn, hướng dẫn phím và thống kê tiến trình.
- **Giao diện retro nâng cấp**: Viền pixel, nút nổi khối, hiệu ứng scanline/vignette nhẹ và bố cục menu thích ứng với màn hình nhỏ.
- **5 Thế giới đa dạng**:
  1. `1-1` **Green Hills** — Đồng cỏ xanh, đường ống, đồi núi parallax, Nấm quái & Rùa đi bộ.
  2. `2-1` **Mushroom Forest** — Rừng nấm, nền tảng tán nấm một chiều, khu vực bí mật trên cao, Quái vật bay.
  3. `3-1` **Underground Cave** — Hang động pha lê, bẫy gai, nền tảng di chuyển, Lính canh gác biết lao tới.
  4. `4-1` **Lava Castle** — Lâu đài dung nham, cầu sắt, cột lửa theo nhịp và Boss **Magma Warden**.
  5. `5-1` **Final Castle** — Thử thách cuối cùng và trận chiến Boss **Emperor Rex** với thanh máu và pháo hoa chiến thắng.
- **Nhân vật đầy đủ 9 trạng thái**: Idle, Walk, Run, Jump, Fall, Land, Hurt, Death, Victory kèm hiệu ứng squash-and-stretch, coyote time, jump buffering.
- **Hệ thống vật phẩm**: Đồng xu, Nấm tăng kích thước (Super), Nấm tăng tốc (Speed), Hoa lửa (bắn đạn cầu lửa bằng phím `X`), Ngôi sao bất tử (nhấp nháy cầu vồng) và 1-UP.
- **Âm thanh Chiptune Web Audio API**: Nhạc nền riêng cho Menu, Overworld, Hang động, Lâu đài và đầy đủ hiệu ứng âm thanh (nhảy, ăn xu, phá gạch, tiêu diệt quái, chiến thắng, thua cuộc).
- **Lưu tiến trình `localStorage`**: Tự động lưu màn chơi đã mở khóa, điểm cao nhất từng màn, tổng số xu và cài đặt âm thanh/điều khiển.
- **Hỗ trợ đa thiết bị**: Bàn phím trên PC và nút cảm ứng đa chạm (giữ liên tục) trên điện thoại/tablet.

## Cách chạy trò chơi

### Cách 1: Dùng Live Server trong Visual Studio Code (Khuyên dùng)
1. Mở thư mục dự án trong **Visual Studio Code**.
2. Cài đặt extension **Live Server** (Ritwick Dey).
3. Nhấp chuột phải vào `index.html` → chọn **Open with Live Server**.
4. Trình duyệt sẽ tự động mở trò chơi tại `http://127.0.0.1:5500/index.html`.

### Cách 2: Dùng Vite / Node.js
```bash
npm install
npm run dev
```
Sau đó mở `http://localhost:3000`.

### Cách 3: Dùng Python HTTP Server
```bash
python3 -m http.server 8080
```
Mở `http://localhost:8080`.

> Lưu ý: Vì game sử dụng ES6 Modules (`<script type="module">`), cần chạy qua một HTTP server (Live Server, Vite, Python...) thay vì mở trực tiếp `file://`.

## Điều khiển

| Hành động | Bàn phím (PC) | Cảm ứng (Mobile) |
| :--- | :--- | :--- |
| Di chuyển trái / phải | `A` / `D` hoặc `←` / `→` | Nút `◀` / `▶` |
| Nhảy | `Space`, `W`, hoặc `↑` | Nút `JUMP` |
| Chạy nhanh | Giữ `Shift` | Giữ `RUN` |
| Bắn cầu lửa (Hoa lửa) | `X` hoặc `J` | Nút `FIRE` |
| Tạm dừng | `Esc` hoặc `P` | Nút Pause góc trên phải |
| Tắt / Bật âm thanh | `M` | Nút Loa góc trên phải |
| Chơi lại nhanh khi thua | `R` | Nút `TRY AGAIN` |

## Cấu trúc thư mục

```text
mario-web-game/
├── index.html
├── css/
│   ├── style.css
│   ├── menu.css
│   ├── game.css
│   └── responsive.css
├── js/
│   ├── main.js
│   ├── game.js
│   ├── player.js
│   ├── enemy.js
│   ├── physics.js
│   ├── collision.js
│   ├── camera.js
│   ├── level.js
│   ├── item.js
│   ├── sprites.js
│   ├── input.js
│   ├── audio.js
│   ├── ui.js
│   └── storage.js
├── assets/
│   ├── images/
│   │   ├── player/
│   │   ├── enemies/
│   │   ├── tiles/
│   │   ├── items/
│   │   ├── backgrounds/
│   │   └── effects/
│   ├── audio/
│   │   ├── music/
│   │   └── sfx/
│   └── fonts/
└── README.md
```
