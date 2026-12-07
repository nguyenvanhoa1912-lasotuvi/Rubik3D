// Giáo trình Rubik — từ nhập môn đến chuyên gia.
// Mỗi công thức (alg) được minh họa bằng cách đặt khối về trạng thái "nghịch đảo công thức" rồi phát công thức.
// Quy ước: Vàng trên (U), Trắng dưới (D), Xanh lá trước (F), Cam phải (R).

const OLL = [
  ['OLL 1 · Chấm', "R U2 R2 F R F' U2 R' F R F'"],
  ['OLL 2 · Chấm', "F R U R' U' F' f R U R' U' f'"],
  ['OLL 3 · Chấm', "f R U R' U' f' U' F R U R' U' F'"],
  ['OLL 4 · Chấm', "f R U R' U' f' U F R U R' U' F'"],
  ['OLL 5 · Hình vuông', "r' U2 R U R' U r"],
  ['OLL 6 · Hình vuông', "r U2 R' U' R U' r'"],
  ['OLL 7 · Tia chớp', "r U R' U R U2 r'"],
  ['OLL 8 · Tia chớp', "r' U' R U' R' U2 r"],
  ['OLL 9 · Con cá', "R U R' U' R' F R2 U R' U' F'"],
  ['OLL 10 · Con cá', "R U R' U R' F R F' R U2 R'"],
  ['OLL 11 · Tia chớp', "r U R' U R' F R F' R U2 r'"],
  ['OLL 12 · Tia chớp', "M' R' U' R U' R' U2 R U' R r'"],
  ['OLL 13 · Chữ P ngắn', "F U R U' R2 F' R U R U' R'"],
  ['OLL 14 · Chữ P ngắn', "R' F R U R' F' R F U' F'"],
  ['OLL 15 · Chữ P ngắn', "r' U' r R' U' R U r' U r"],
  ['OLL 16 · Chữ P ngắn', "r U r' R U R' U' r U' r'"],
  ['OLL 17 · Chấm', "R U R' U R' F R F' U2 R' F R F'"],
  ['OLL 18 · Chấm', "r U R' U R U2 r2 U' R U' R' U2 r"],
  ['OLL 19 · Chấm', "r' R U R U R' U' M' R' F R F'"],
  ['OLL 20 · Chấm', "r U R' U' M2 U R U' R' U' M'"],
  ['OLL 21 · Chữ thập H', "R U2 R' U' R U R' U' R U' R'"],
  ['OLL 22 · Chữ thập Pi', "R U2 R2 U' R2 U' R2 U2 R"],
  ['OLL 23 · Đèn pha', "R2 D' R U2 R' D R U2 R"],
  ['OLL 24 · Chữ T', "r U R' U' r' F R F'"],
  ['OLL 25 · Nơ', "F' r U R' U' r' F R"],
  ['OLL 26 · Antisune', "R U2 R' U' R U' R'"],
  ['OLL 27 · Sune', "R U R' U R U2 R'"],
  ['OLL 28 · Góc đã định', "r U R' U' M U R U' R'"],
  ['OLL 29 · Chữ W', "R U R' U' R U' R' F' U' F R U R'"],
  ['OLL 30 · Chữ W', "F R' F R2 U' R' U' R U R' F2"],
  ['OLL 31 · Chữ P', "R' U' F U R U' R' F' R"],
  ['OLL 32 · Chữ P', "L U F' U' L' U L F L'"],
  ['OLL 33 · Chữ T', "R U R' U' R' F R F'"],
  ['OLL 34 · Chữ C', "R U R2 U' R' F R U R U' F'"],
  ['OLL 35 · Con cá', "R U2 R2 F R F' R U2 R'"],
  ['OLL 36 · Chữ W', "L' U' L U' L' U L U L F' L' F"],
  ['OLL 37 · Con cá', "F R' F' R U R U' R'"],
  ['OLL 38 · Chữ W', "R U R' U R U' R' U' R' F R F'"],
  ['OLL 39 · Chữ L lớn', "L F' L' U' L U F U' L'"],
  ['OLL 40 · Chữ L lớn', "R' F R U R' U' F' U R"],
  ['OLL 41 · Chữ W', "R U R' U R U2 R' F R U R' U' F'"],
  ['OLL 42 · Chữ W', "R' U' R U' R' U2 R F R U R' U' F'"],
  ['OLL 43 · Chữ P', "F' U' L' U L F"],
  ['OLL 44 · Chữ P', "F U R U' R' F'"],
  ['OLL 45 · Chữ T', "F R U R' U' F'"],
  ['OLL 46 · Chữ C', "R' U' R' F R F' U R"],
  ['OLL 47 · Chữ L nhỏ', "R' U' R' F R F' R' F R F' U R"],
  ['OLL 48 · Chữ L nhỏ', "F R U R' U' R U R' U' F'"],
  ['OLL 49 · Chữ L nhỏ', "r U' r2 U r2 U r2 U' r"],
  ['OLL 50 · Chữ L nhỏ', "r' U r2 U' r2 U' r2 U r'"],
  ['OLL 51 · Đường thẳng', "F U R U' R' U R U' R' F'"],
  ['OLL 52 · Đường thẳng', "R U R' U R U' B U' B' R'"],
  ['OLL 53 · Chữ L nhỏ', "r' U' R U' R' U R U' R' U2 r"],
  ['OLL 54 · Chữ L nhỏ', "r U R' U R U' R' U R U2 r'"],
  ['OLL 55 · Đường thẳng', "R' F R U R U' R2 F' R2 U' R' U R U R'"],
  ['OLL 56 · Đường thẳng', "r' U' r U' R' U R U' R' U R r' U r"],
  ['OLL 57 · Chữ H (cạnh)', "R U R' U' M' U R U' r'"],
];

const PLL = [
  ['Aa · Hoán vị góc', "x R' U R' D2 R U' R' D2 R2 x'"],
  ['Ab · Hoán vị góc', "x R2 D2 R U R' D2 R U' R x'"],
  ['E · Hoán vị góc', "x' R U' R' D R U R' D' R U R' D R U' R' D' x"],
  ['F', "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"],
  ['Ga', "R2 U R' U R' U' R U' R2 U' D R' U R D'"],
  ['Gb', "R' U' R U D' R2 U R' U R U' R U' R2 D"],
  ['Gc', "R2 U' R U' R U R' U R2 U D' R U' R' D"],
  ['Gd', "R U R' U' D R2 U' R U' R' U R' U R2 D'"],
  ['H · Hoán vị cạnh', "M2 U M2 U2 M2 U M2"],
  ['Ja', "L' U' L F L' U' L U L F' L2 U L"],
  ['Jb', "R U R' F' R U R' U' R' F R2 U' R'"],
  ['Na', "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"],
  ['Nb', "R' U R U' R' F' U' F R U R' F R' F' R U' R"],
  ['Ra', "R U' R' U' R U R D R' U' R D' R' U2 R'"],
  ['Rb', "R2 F R U R U' R' F' R U2 R' U2 R"],
  ['T', "R U R' U' R' F R2 U' R' U' R U R' F'"],
  ['Ua · Hoán vị cạnh', "M2 U M U2 M' U M2"],
  ['Ub · Hoán vị cạnh', "M2 U' M U2 M' U' M2"],
  ['V', "R' U R' U' R D' R' D R' U D' R2 U' R2 D R2"],
  ['Y', "F R U' R' U' R U R' F' R U R' U' R' F R F'"],
  ['Z · Hoán vị cạnh', "M' U M2 U M2 U M' U2 M2"],
];

const F2L = [
  ['F2L 1 · Chèn phải cơ bản', "U R U' R'"],
  ['F2L 2 · Chèn trước cơ bản', "U' F' U F"],
  ['F2L 3 · Chèn trước trực tiếp', "F' U' F"],
  ['F2L 4 · Chèn phải trực tiếp', "R U R'"],
  ['F2L 5', "U' R U R' U2 R U' R'"],
  ['F2L 6', "U F' U' F U2 F' U F"],
  ['F2L 7', "U' R U2 R' U2 R U' R'"],
  ['F2L 8', "U F' U2 F U2 F' U F"],
  ['F2L 9', "U' R U' R' U F' U' F"],
  ['F2L 10', "U' R U R' U R U R'"],
  ['F2L 11', "U' R U2 R' U F' U' F"],
  ['F2L 12', "R U' R' U R U' R' U2 R U' R'"],
  ['F2L 13', "U F' U F U' F' U' F"],
  ['F2L 14', "U' R U' R' U R U R'"],
  ['F2L 15', "R U' R' U2 F' U' F"],
  ['F2L 16', "R U2 R' U' R U R'"],
  ['F2L 17', "F' U2 F U F' U' F"],
  ['F2L 18', "U R U2 R' U R U' R'"],
  ['F2L 19', "U' F' U2 F U' F' U F"],
  ['F2L 20', "U2 R U R' U R U' R'"],
  ['F2L 21', "U2 F' U' F U' F' U F"],
  ['F2L 22 · Cặp nằm sai trong ô', "R U' R' U' R U R' U2 R U' R'"],
  ['F2L 23 · Góc trong ô, cạnh trên', "U R U' R' U' F' U F"],
  ['F2L 24 · Góc trong ô, cạnh trên', "U' F' U F U R U' R'"],
];

const alg = (name, a, extra = {}) => ({ name, alg: a, ...extra });

export const LEVELS = [
  {
    id: 'lv1', title: 'Cấp 1 · Nhập môn', badge: '🟢', desc: 'Cấu tạo khối, ký hiệu xoay, thao tác cơ bản',
    lessons: [
      {
        id: 'anatomy', title: 'Cấu tạo khối Rubik',
        sections: [
          { p: `Khối 3×3 gồm <b>26 mảnh</b>: <b>6 tâm</b> (1 màu, không bao giờ đổi vị trí tương đối với nhau), <b>12 cạnh</b> (2 màu) và <b>8 góc</b> (3 màu).` },
          { p: `<b>Tâm quyết định màu của mặt.</b> Mặt có tâm vàng là mặt vàng — vì vậy ta không "giải màu" mà đưa từng mảnh cạnh/góc về đúng vị trí giữa các tâm.` },
          { p: `Cặp màu đối diện chuẩn: <b>Vàng ↔ Trắng</b>, <b>Xanh lá ↔ Xanh dương</b>, <b>Cam ↔ Đỏ</b>. Trong app: Vàng trên, Trắng dưới, Xanh lá trước, Cam phải.` },
          { tip: `Mẹo: bấm "Xem" ở công thức bất kỳ để khối 3D phía trên tự trình diễn. Vuốt vào nền (ngoài khối) để xoay góc nhìn.` },
        ],
      },
      {
        id: 'notation', title: 'Ký hiệu xoay (Notation)',
        sections: [
          { p: `Mỗi chữ cái là một mặt, xoay <b>theo chiều kim đồng hồ khi nhìn thẳng vào mặt đó</b>:` },
          { moves: ['R', 'L', 'U', 'D', 'F', 'B'] },
          { p: `Dấu phẩy <b>'</b> (đọc "phẩy"/"prime") = xoay ngược chiều kim đồng hồ. Số <b>2</b> = xoay 180°.` },
          { moves: ["R'", "U'", 'R2', 'U2', "F'", 'D2'] },
          { p: `<b>Xoay 2 tầng (wide)</b>: chữ thường hoặc thêm "w" — r = Rw = tầng phải + tầng giữa. <b>Tầng giữa</b>: M (theo chiều L), E (theo chiều D), S (theo chiều F).` },
          { moves: ['r', 'M', 'E', 'S', "M'"] },
          { p: `<b>Xoay cả khối</b> (không làm đổi trạng thái giải): x (theo R), y (theo U), z (theo F).` },
          { moves: ['x', 'y', 'z', "y'"] },
          { tip: `Bấm vào từng ký hiệu để xem khối 3D xoay đúng nước đó.` },
        ],
      },
      {
        id: 'triggers', title: 'Các "trigger" nền tảng',
        sections: [
          { p: `Hầu hết công thức được ghép từ vài chuỗi ngắn. Luyện thuần tay các chuỗi này trước khi học công thức dài.` },
          { algs: [
            alg('Sexy move', "R U R' U'", { note: 'Lặp 6 lần sẽ trở lại trạng thái ban đầu — bài tập khởi động chuẩn.' }),
            alg('Sledgehammer', "R' F R F'", { note: 'Dùng nhiều trong OLL & F2L.' }),
            alg('Sune', "R U R' U R U2 R'", { note: 'Công thức "vàng" của người mới: lật góc vàng.' }),
            alg('Sexy move × 6 = trở về', "R U R' U' R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'", { setup: '', note: 'Khối bắt đầu ở trạng thái đã giải và kết thúc… vẫn đã giải!' }),
          ] },
        ],
      },
      {
        id: 'app-controls', title: 'Cách điều khiển trong app',
        sections: [
          { p: `<b>Xoay tầng:</b> đặt ngón tay lên một ô màu rồi vuốt theo hướng muốn xoay.` },
          { p: `<b>Xoay góc nhìn:</b> vuốt ở khoảng trống quanh khối.` },
          { p: `<b>Bàn phím ký hiệu:</b> ở tab Chơi, bật "Bàn phím" để bấm R, U, F… — cách luyện ký hiệu nhanh nhất.` },
          { p: `<b>Đồng hồ:</b> bấm "Xáo trộn", đồng hồ chạy khi bạn xoay nước đầu tiên và dừng khi khối được giải.` },
        ],
      },
    ],
  },
  {
    id: 'lv2', title: 'Cấp 2 · Cơ bản (Phương pháp tầng — LBL)', badge: '🟡', desc: '7 bước giải trọn khối 3×3, chỉ cần ~7 công thức',
    lessons: [
      {
        id: 'b1', title: 'Bước 1 · Thập tự trắng',
        sections: [
          { p: `Mục tiêu: 4 cạnh trắng nằm ở mặt dưới, <b>màu thứ hai của mỗi cạnh khớp với tâm bên cạnh</b>.` },
          { p: `Cách dễ nhất — <b>"Hoa cúc"</b>: đưa 4 cạnh trắng lên quanh tâm vàng (mặt trên). Sau đó xoay U cho màu bên của một cạnh khớp tâm, rồi xoay mặt đó 180° (F2) để đưa cạnh xuống đáy. Lặp cho 4 cạnh.` },
          { algs: [
            alg('Đưa cạnh từ trên xuống', 'F2', { mask: 'cross', note: 'Cạnh trắng ở trên, màu xanh lá đã khớp tâm trước → F2.' }),
            alg('Cạnh bị lật ở đáy', "F' U' R U", { setup: "U' R' U F", mask: 'cross', note: 'Lấy cạnh lên rồi chèn lại đúng chiều. Ghi nhớ ý tưởng, không cần học thuộc.' }),
          ] },
          { tip: `Mục tiêu nâng cao: làm thập tự trực tiếp ở mặt dưới trong ≤ 8 nước, không qua hoa cúc.` },
        ],
      },
      {
        id: 'b2', title: 'Bước 2 · Góc trắng (hoàn thành tầng 1)',
        sections: [
          { p: `Đưa góc trắng lên tầng trên, ngay phía trên vị trí cần chèn (góc trước-phải). Sau đó lặp <b>R U R' U'</b> cho đến khi góc vào đúng — tối đa 5 lần.` },
          { algs: [
            alg('Trắng quay phải', "R U R'", { mask: 'firstlayer' }),
            alg('Trắng quay trước', "F' U' F", { mask: 'firstlayer' }),
            alg('Trắng quay lên trên', "R U2 R' U' R U R'", { mask: 'firstlayer' }),
            alg('Lặp Sexy move', "R U R' U' R U R' U' R U R' U'", { mask: 'firstlayer', note: 'Cách "không cần suy nghĩ": lặp tới khi góc vào đúng.' }),
          ] },
        ],
      },
      {
        id: 'b3', title: 'Bước 3 · Cạnh tầng 2',
        sections: [
          { p: `Lật khối để mặt trắng ở dưới (mặc định của app). Tìm cạnh ở tầng trên <b>không có màu vàng</b>, xoay U để màu mặt trước của cạnh khớp tâm trước, tạo hình chữ T ngược.` },
          { algs: [
            alg('Chèn sang phải', "U R U' R' U' F' U F", { mask: 'f2lonly' }),
            alg('Chèn sang trái', "U' L' U L U F U' F'", { mask: 'f2lonly' }),
          ] },
          { tip: `Cạnh nằm sai chỗ ở tầng 2? Dùng một trong hai công thức để đẩy nó lên tầng trên, rồi chèn lại.` },
        ],
      },
      {
        id: 'b4', title: 'Bước 4 · Thập tự vàng',
        sections: [
          { p: `Chỉ quan tâm 4 cạnh mặt trên có màu vàng hướng lên. Có 3 hình: <b>chấm</b>, <b>chữ L</b>, <b>đường thẳng</b>.` },
          { algs: [
            alg('Đường thẳng (nằm ngang)', "F R U R' U' F'", { view: 'top', mask: 'oll' }),
            alg('Chữ L (ở góc sau-trái)', "F U R U' R' F'", { view: 'top', mask: 'oll' }),
            alg('Chấm', "F R U R' U' F' U2 F U R U' R' F'", { view: 'top', mask: 'oll' }),
          ] },
        ],
      },
      {
        id: 'b5', title: 'Bước 5 · Mặt vàng (Sune)',
        sections: [
          { p: `Dùng Sune. Nếu có đúng <b>1 góc vàng hướng lên</b> (hình con cá), đặt góc đó ở trước-trái rồi làm Sune. Nếu 0 hoặc 2 góc: đặt sao cho góc trước-trái có vàng quay sang trái, làm Sune rồi xét lại.` },
          { algs: [
            alg('Sune', "R U R' U R U2 R'", { view: 'top', mask: 'oll' }),
            alg('Antisune', "R U2 R' U' R U' R'", { view: 'top', mask: 'oll', note: 'Hình con cá ngược — tiết kiệm 1 lần Sune.' }),
          ] },
        ],
      },
      {
        id: 'b6', title: 'Bước 6 · Hoán vị góc vàng',
        sections: [
          { p: `Tìm 2 góc cùng màu ở một mặt bên (<b>"đèn pha"</b>). Đặt đèn pha ra phía sau và làm công thức. Không có đèn pha: làm 1 lần ở hướng bất kỳ, sẽ xuất hiện đèn pha.` },
          { algs: [
            alg('Hoán vị góc (Aa)', "x R' U R' D2 R U' R' D2 R2 x'", { view: 'top' }),
          ] },
        ],
      },
      {
        id: 'b7', title: 'Bước 7 · Hoán vị cạnh vàng — hoàn tất!',
        sections: [
          { p: `Đặt mặt đã hoàn chỉnh (nếu có) ra phía sau. 3 cạnh còn lại quay vòng theo chiều kim đồng hồ hoặc ngược lại.` },
          { algs: [
            alg('Ua · 3 cạnh xoay ngược chiều kim', "R U' R U R U R U' R' U' R2", { view: 'top' }),
            alg('Ub · 3 cạnh xoay thuận chiều kim', "R2 U R U R' U' R' U' R' U R'", { view: 'top' }),
          ] },
          { tip: `Chúc mừng — bạn đã giải trọn khối Rubik! Thời gian mục tiêu với LBL: dưới 2 phút, sau đó dưới 1 phút.` },
        ],
      },
      {
        id: 'b2x2', title: 'Bonus · Giải khối 2×2', n: 2,
        sections: [
          { p: `2×2 chỉ có 8 góc — giải giống các bước góc của 3×3: (1) làm mặt trắng + tầng 1 bằng R U R' U', (2) mặt vàng bằng Sune, (3) hoán vị bằng công thức dưới đây.` },
          { algs: [
            alg('Sune trên 2×2', "R U R' U R U2 R'", { n: 2, view: 'top', mask: 'oll' }),
            alg('Hoán vị kề (đèn pha)', "R U R' U' R' F R2 U' R' U' R U R' F'", { n: 2, view: 'top', note: 'Đèn pha đặt bên trái (T-perm).' }),
            alg('Hoán vị chéo', "F R U' R' U' R U R' F' R U R' U' R' F R F'", { n: 2, view: 'top', note: 'Không có đèn pha nào (Y-perm).' }),
          ] },
        ],
      },
    ],
  },
  {
    id: 'lv3', title: 'Cấp 3 · Trung cấp (4-Look Last Layer)', badge: '🟠', desc: '2-look OLL + 2-look PLL: 16 công thức, hướng tới sub-60s',
    lessons: [
      {
        id: 'oll2a', title: 'OLL bước 1 · Định hướng cạnh',
        sections: [
          { p: `Giống bước 4 LBL nhưng nhanh hơn: chấm dùng 1 công thức duy nhất.` },
          { algs: [
            alg('Đường thẳng', "F R U R' U' F'", { view: 'top', mask: 'oll' }),
            alg('Chữ L', "f R U R' U' f'", { view: 'top', mask: 'oll' }),
            alg('Chấm', "F R U R' U' F' f R U R' U' f'", { view: 'top', mask: 'oll' }),
          ] },
        ],
      },
      {
        id: 'oll2b', title: 'OLL bước 2 · Định hướng góc (7 ca)',
        sections: [
          { algs: [
            alg('Sune', "R U R' U R U2 R'", { view: 'top', mask: 'oll' }),
            alg('Antisune', "R U2 R' U' R U' R'", { view: 'top', mask: 'oll' }),
            alg('Chữ H', "R U R' U R U' R' U R U2 R'", { view: 'top', mask: 'oll' }),
            alg('Pi', "R U2 R2 U' R2 U' R2 U2 R", { view: 'top', mask: 'oll' }),
            alg('Đèn pha (U)', "R2 D' R U2 R' D R U2 R", { view: 'top', mask: 'oll' }),
            alg('Chữ T', "r U R' U' r' F R F'", { view: 'top', mask: 'oll' }),
            alg('Nơ (L)', "F' r U R' U' r' F R", { view: 'top', mask: 'oll' }),
          ] },
        ],
      },
      {
        id: 'pll2a', title: 'PLL bước 1 · Hoán vị góc',
        sections: [
          { algs: [
            alg('Đèn pha (Aa) — đặt đèn pha bên trái', "x R' U R' D2 R U' R' D2 R2 x'", { view: 'top' }),
            alg('Chéo (Y)', "F R U' R' U' R U R' F' R U R' U' R' F R F'", { view: 'top' }),
          ] },
        ],
      },
      {
        id: 'pll2b', title: 'PLL bước 2 · Hoán vị cạnh',
        sections: [
          { algs: [
            alg('Ua', "M2 U M U2 M' U M2", { view: 'top' }),
            alg('Ub', "M2 U' M U2 M' U' M2", { view: 'top' }),
            alg('H', "M2 U M2 U2 M2 U M2", { view: 'top' }),
            alg('Z', "M' U M2 U M2 U M' U2 M2", { view: 'top' }),
          ] },
          { tip: `Lộ trình: thuần thục 4LLL + F2L trực giác → sub-60s. Tiếp theo học full PLL (21) trước, OLL (57) sau.` },
        ],
      },
    ],
  },
  {
    id: 'lv4', title: 'Cấp 4 · Nâng cao (CFOP đầy đủ)', badge: '🔴', desc: 'F2L, 57 OLL, 21 PLL — phương pháp của tuyển thủ',
    lessons: [
      {
        id: 'cfop', title: 'Tổng quan CFOP',
        sections: [
          { p: `<b>C</b>ross (thập tự đáy, ≤ 8 nước) → <b>F</b>2L (4 cặp góc–cạnh, ghép và chèn cùng lúc) → <b>O</b>LL (lật toàn bộ mặt trên, 1 công thức) → <b>P</b>LL (hoán vị tầng trên, 1 công thức).` },
          { p: `Phân bổ thời gian tham khảo khi sub-20: Cross ~2s, F2L ~10s, OLL ~3s, PLL ~3s. <b>F2L là nơi tiết kiệm nhiều thời gian nhất.</b>` },
          { tip: `Luyện cross ở mặt dưới ngay từ đầu — đừng giữ thói quen làm thập tự ở trên rồi lật khối.` },
        ],
      },
      {
        id: 'f2l', title: 'F2L · Ghép cặp và chèn',
        sections: [
          { p: `Mỗi ca chèn cặp góc–cạnh vào ô <b>trước-phải</b>. Hình minh họa làm xám tầng trên, chỉ giữ 2 mảnh cần chèn. Ưu tiên hiểu ý tưởng (tách — ghép — chèn) hơn học thuộc.` },
          { algs: F2L.map(([n, a]) => alg(n, a, { mask: 'f2l' })) },
        ],
      },
      {
        id: 'oll57', title: 'Full OLL · 57 trường hợp',
        sections: [
          { p: `Thứ tự học gợi ý: các ca chữ T, chữ P, con cá, Sune (đã biết) → tia chớp, hình vuông → nhóm chấm học cuối.` },
          { algs: OLL.map(([n, a]) => alg(n, a, { view: 'top', mask: 'oll' })) },
        ],
      },
      {
        id: 'pll21', title: 'Full PLL · 21 trường hợp',
        sections: [
          { p: `Nhận diện PLL qua "đèn pha" và các khối 1×2/1×3 cùng màu ở mặt bên. Học theo nhóm: A, U, H, Z → T, J, R → G (4 ca) → F, V, Y, N, E.` },
          { algs: PLL.map(([n, a]) => alg(n, a, { view: 'top' })) },
        ],
      },
    ],
  },
  {
    id: 'lv5', title: 'Cấp 5 · Chuyên gia', badge: '🟣', desc: 'Look-ahead, finger tricks, lộ trình sub-20, 4×4',
    lessons: [
      {
        id: 'pro', title: 'Kỹ thuật tốc độ',
        sections: [
          { p: `<b>Look-ahead:</b> khi đang chèn cặp F2L hiện tại, mắt đã tìm cặp tiếp theo. Luyện bằng cách giải <b>chậm nhưng không dừng</b> — TPS đều quan trọng hơn bùng nổ.` },
          { p: `<b>Finger tricks:</b> U dùng ngón trỏ gạt (flick), U' dùng ngón trỏ trái; R/R' dùng cổ tay, không dùng cả cánh tay. Hạn chế xoay cả khối (y) trong F2L.` },
          { p: `<b>Inspection 15 giây:</b> lên kế hoạch cross hoàn chỉnh, cố gắng dự đoán cả cặp F2L đầu tiên (X-cross là mục tiêu cao).` },
          { p: `<b>Đo tiến bộ:</b> dùng ao5/ao12 (trung bình bỏ cao nhất & thấp nhất) — tab Thống kê tự tính.` },
        ],
      },
      {
        id: 'roadmap', title: 'Lộ trình luyện tập',
        sections: [
          { p: `<b>Sub-2 phút:</b> thuộc LBL, giải 10 lần/ngày.<br><b>Sub-60s:</b> 4LLL + cross ở đáy + F2L trực giác.<br><b>Sub-30s:</b> full PLL, F2L không xoay khối, 50% OLL.<br><b>Sub-20s:</b> full OLL, look-ahead, cross ≤ 8 nước, phân tích lại các lần giải chậm.` },
          { tip: `Mỗi buổi: 10 phút khởi động trigger → 20 phút luyện riêng F2L/công thức mới (dùng nút "Tự làm") → 1 lượt ao12 ghi lại vào Thống kê.` },
        ],
      },
      {
        id: 'b4x4', title: 'Khối 4×4 · Phương pháp Reduction & Parity', n: 4,
        sections: [
          { p: `4×4 không có tâm cố định. Phương pháp Reduction: (1) ghép 6 tâm 2×2, (2) ghép 12 cặp cạnh, (3) giải như 3×3. Có 2 tình huống "parity" không có trên 3×3:` },
          { algs: [
            alg('OLL Parity (1 cạnh đôi bị lật)', "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", { n: 4, view: 'top', mask: 'oll', note: '2R = chỉ tầng thứ 2 bên phải (lát trong), 2L = lát trong bên trái. Đặt cạnh đôi bị lật ở phía trước.' }),
            alg('PLL Parity (đổi 2 cạnh đối diện)', "2R2 U2 2R2 Uw2 2R2 2U2", { n: 4, view: 'top', note: 'Đổi chỗ cạnh trước và cạnh sau. 2U = chỉ tầng thứ 2 từ trên.' }),
          ] },
        ],
      },
    ],
  },
];

export function allAlgs() {
  const out = [];
  for (const lv of LEVELS)
    for (const ls of lv.lessons)
      for (const sec of ls.sections)
        if (sec.algs) for (const a of sec.algs) out.push({ ...a, n: a.n || ls.n || 3, lesson: ls.id });
  return out;
}

const pick = (id) => {
  for (const lv of LEVELS) for (const ls of lv.lessons) if (ls.id === id) return ls.sections.flatMap((s) => (s.algs || []).map((a) => [a.name, a.alg]));
  return [];
};
export const OLL_LIST = OLL;
export const PLL_LIST = PLL.map(([n, a]) => [n + ' perm', a]);
export const F2L_LIST = F2L;
export const OLL2_LIST = [...pick('oll2a').map(([n, a]) => ['Cạnh · ' + n, a]), ...pick('oll2b').map(([n, a]) => ['Góc · ' + n, a])];
export const PLL2_LIST = [...pick('pll2a'), ...pick('pll2b')];
