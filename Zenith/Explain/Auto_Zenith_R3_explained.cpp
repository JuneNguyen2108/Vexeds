// ==========================================================================
//  ZENITH 8386C - CHƯƠNG TRÌNH TỰ ĐỘNG (Auto Route 3)
//  Bản có chú thích để học. Code giống hệt trong sổ tay (Notebook Draft V2).
//  Chữ sau dấu // là lời giải thích, robot KHÔNG đọc.
//  ★ dễ   ★★ vừa   ★★★ khó (học sau cũng được)
//
//  MỤC LỤC:
//    Phần  1  ★    Gọi đồ nghề và giới thiệu bộ phận
//    Phần  2  ★★   Các con số khi chạy thẳng
//    Phần  3  ★★   Các con số khi quay
//    Phần  4  ★    Các con số máy bắn, tay L4 và pin
//    Phần  5  ★★★  Sổ nhớ và nút dừng khẩn cấp
//    Phần  6  ★★   Các công cụ nhỏ
//    Phần  7  ★★   Ra lệnh cho bánh xe và ghi màn hình
//    Phần  8  ★    Chuẩn bị bánh xe và cảnh báo pin
//    Phần  9  ★★   Tự kiểm tra trước khi thi (startupSequence)
//    Phần 10  ★★★  Đi thẳng thông minh (driveStraight)
//    Phần 11  ★★★  Quay đúng góc (turnTo)
//    Phần 12  ★★   Các con số của bài chạy và công cụ từng bước
//    Phần 13  ★★   Máy bắn chạy nền
//    Phần 14  ★★★  Đi theo giờ và đi theo bánh xe
//    Phần 15  ★★★  Vừa lùi vừa bắn, đặt lại con quay, dừng khẩn cấp
//    Phần 16  ★    P1: đặt túi vàng đầu tiên lên L4
//    Phần 17  ★★   P2 và P3: thêm hai túi vàng
//    Phần 18  ★★   P4 và P5: rời cột, ăn túi, ép thẳng vào tường
//    Phần 19  ★★   P6 và P7: bắn túi lên L3
//    Phần 20  ★    Báo lỗi, chạy kịch bản và main
// ==========================================================================


// ==========================================================================
//  PHẦN 1  ★  GỌI ĐỒ NGHỀ VÀ GIỚI THIỆU BỘ PHẬN
// --------------------------------------------------------------------------
// Phần này giống hệt chương trình lái: lấy thư viện ra, rồi dán thẻ tên cho từng motor.
// Auto là chương trình robot TỰ chạy, không cần tay cầm.
// CẨN THẬN: Cổng cắm phải giống y chương trình lái. Sai một cổng là robot đi lạc.
// ==========================================================================
#pragma region VEXcode Generated Robot Configuration  // Khối cấu hình VEXcode tự viết
#include <stdio.h>                            // Đồ nghề in chữ và số
#include <stdlib.h>                           // Đồ nghề chung
#include <stdbool.h>                          // Đồ nghề đúng/sai
// Đồ nghề toán: fabs (bỏ dấu trừ), sqrt (căn bậc hai), fmin (số nhỏ hơn), fmax (số lớn
// hơn)
#include <math.h>
#include <string.h>                           // Đồ nghề xử lý chữ
#include "vex.h"                              // Đồ nghề robot VEX IQ
using namespace vex;                          // Viết tên lệnh VEX ngắn gọn
brain Brain;                                  // Brain = bộ não
// Lệnh tắt có sẵn (không dùng)
#define waitUntil(condition)                                                 \
  do {                                                                       \
    wait(5, msec);                                                           \
  } while (!(condition))
// Lệnh tắt có sẵn (không dùng)
#define repeat(iterations)                                                   \
  for (int iterator = 0; iterator < iterations; iterator++)
inertial BrainInertial = inertial();          // Con quay trong Brain: biết robot đang hướng về đâu
controller Controller = controller();         // Tay cầm (chỉ dùng F Down để dừng và E Up để thử lại)
motor Left = motor(PORT7, true);              // Bánh trái, cổng 7
motor Right = motor(PORT12, false);           // Bánh phải, cổng 12
motor shootMotorA = motor(PORT8, false);      // Motor bắn A, cổng 8
motor shootMotorB = motor(PORT11, true);      // Motor bắn B, cổng 11
motor_group shoot = motor_group(shootMotorA, shootMotorB);  // Gộp 2 motor bắn thành nhóm "shoot"
motor arm = motor(PORT6, true);               // Tay nâng L4, cổng 6
motor intake = motor(PORT1, false);           // Intake, cổng 1
touchled TouchLED10 = touchled(PORT10);       // Nút đèn cảm ứng: chạm để bắt đầu Auto

void initializeRandomSeed() {                 // Phần VEXcode tự viết: chuẩn bị số ngẫu nhiên
  wait(100, msec);                            // Chờ 0,1 giây
  double xAxis = BrainInertial.acceleration(xaxis) * 1000;  // Độ rung trục X
  double yAxis = BrainInertial.acceleration(yaxis) * 1000;  // Độ rung trục Y
  double zAxis = BrainInertial.acceleration(zaxis) * 1000;  // Độ rung trục Z
  int seed = int(xAxis + yAxis + zAxis);      // Trộn thành hạt giống
  srand(seed);                                // Gieo hạt giống
}

void vexcodeInit() {                          // Hàm khởi tạo chuẩn
  initializeRandomSeed();                     // Gọi hàm ở trên
}

bool RemoteControlCodeEnabled = true;         // Biến có sẵn (không dùng)
#pragma endregion VEXcode Generated Robot Configuration  // Đóng khối cấu hình

// ==========================================================================
//  PHẦN 2  ★★  CÁC CON SỐ KHI CHẠY THẲNG
// --------------------------------------------------------------------------
// Bảng cài đặt cho việc đi thẳng. Robot vừa đi vừa nhìn con quay: nếu lệch trái thì đẩy
// nhẹ sang phải, giống em đi xe đạp giữ tay lái.
// THỬ ĐỔI: DRIVE_MAX_SPEED 85: GIẢM còn 50 -> Chậm hơn nhưng ít trượt, dễ đúng hơn
// THỬ ĐỔI: WHEEL_TRAVEL_MM 200: TĂNG lên 220 (khi robot đi quá xa) -> Robot quay bánh
//          ít hơn, đi ngắn lại
// THỬ ĐỔI: KP_HEAD 1.8: TĂNG lên 5 -> Sửa hướng quá gắt, robot lắc qua lắc lại
// THỬ ĐỔI: DRIVE_LEFT_TRIM 0.80: TĂNG lên 0.9 -> Bánh trái mạnh hơn, robot lệch phải
//          hơn
// CẨN THẬN: Các số này đo cho đúng robot Zenith trên đúng sân tập. Đổi pin, đổi bánh
//           thì phải đo lại.
// ==========================================================================
const double DRIVE_TRANSLATION_DIR = 1.0;     // 1 = tiến là tiến. Đổi -1 nếu robot đi ngược
const double DRIVE_TURN_DIR = 1.0;            // 1 = quay đúng chiều. Đổi -1 nếu quay ngược
const double DRIVE_LEFT_TRIM = 0.80;          // Sức bánh TRÁI trong Auto = 80% (để đi thẳng)
const double DRIVE_RIGHT_TRIM = 1.00;         // Sức bánh PHẢI = 100%
double WHEEL_TRAVEL_MM = 200.0;               // Một vòng bánh đi được 200 mm. Đo lại nếu đổi bánh
const double DRIVE_GEAR_RATIO = 1.0;          // Tỉ số bánh răng 1:1
const double DRIVE_MAX_SPEED = 85.0;          // Tốc độ đi thẳng nhanh nhất 85%
const double DRIVE_MIN_SPEED = 18.0;          // Tốc độ chậm nhất 18% (chậm hơn thì robot không nhúc nhích)
// Tăng tốc từ từ: mỗi 0,01 giây thêm tối đa 4%. TĂNG: vọt nhanh, dễ trượt
const double DRIVE_ACCEL_STEP = 4.0;
// Phanh sớm hay muộn khi gần tới. TĂNG: chạy nhanh tới sát mới phanh
const double DRIVE_DECEL_GAIN = 2.7;
const double KP_HEAD = 1.8;                   // P = sửa hướng theo độ lệch HIỆN TẠI. TĂNG: sửa mạnh hơn
const double KD_HEAD = 2.0;                   // D = hãm khi độ lệch đang đổi nhanh, giúp đỡ lắc
const double KI_HEAD = 0.02;                  // I chậm = nhớ độ lệch lâu dài qua nhiều đoạn
const double HEAD_TRIM_MAX = 0.15;            // Giới hạn phần nhớ lâu dài
const double HEAD_TRIM_INIT = 0.00;           // Phần nhớ lâu dài lúc đầu = 0
const double KI_HEAD_FAST = 2.0;              // I nhanh = bù độ lệch trong một đoạn. TĂNG quá: bù lố
const double HEAD_I_MAX = 6.0;                // Giới hạn phần bù nhanh
const double MAX_HEAD_CORR = 25.0;            // Sửa hướng tối đa 25%
const double DRIVE_LEAD_INIT = 0.06;          // Đoán trước robot trôi bao xa sau khi phanh (lúc đầu)
const double DRIVE_LEAD_MAX = 0.30;           // Giới hạn số đoán trôi
// Tới gần còn 5 mm thì coi như đã tới. GIẢM: chính xác hơn, tốn giờ hơn
const double DIST_TOL_MM = 5.0;
const double DIST_FIX_MM = 15.0;              // Hụt hơn 15 mm thì đi bù thêm
const double DRIVE_FIX_SPEED = 20.0;          // Tốc độ khi đi bù: 20%
const int DRIVE_REST_MS = 100;                // Nghỉ 0,1 giây sau mỗi đoạn
const double GYRO_SCALE = 1.00;               // Chỉnh con quay: 1.00 = tin đúng như nó báo

// ==========================================================================
//  PHẦN 3  ★★  CÁC CON SỐ KHI QUAY
// --------------------------------------------------------------------------
// Quay cũng giống đi thẳng: quay nhanh lúc còn xa, chậm lại khi gần tới góc cần quay.
// THỬ ĐỔI: TURN_MAX_SPEED 34: TĂNG lên 70 -> Quay nhanh hơn nhưng dễ quay lố
// THỬ ĐỔI: TURN_TOL_DEG 1: TĂNG lên 5 -> Dừng sớm, lệch tới 5 độ
// CẨN THẬN: Robot quay lố thì GIẢM TURN_MAX_SPEED trước, rồi mới đổi số khác.
// ==========================================================================
const double TURN_MAX_SPEED = 34.0;           // Quay nhanh nhất 34%
const double TURN_MIN_SPEED = 12.0;           // Quay chậm nhất 12%
const double TURN_DECEL_GAIN = 2.0;           // Giảm tốc khi gần tới góc. TĂNG: giảm muộn hơn
const double TURN_ACCEL_STEP = 3.0;           // Tăng tốc quay từ từ: mỗi nhịp 3%
const double KD_TURN = 0.10;                  // Hãm khi đang quay nhanh (chống lố)
const double TURN_TOL_DEG = 1.0;              // Còn lệch 1 độ là coi như xong
const double TURN_FIX_TOL_DEG = 1.0;          // Sau khi dừng, lệch hơn 1 độ thì chỉnh thêm
const double TURN_NUDGE_SPEED = 16.0;         // Tốc độ khi chỉnh nhẹ: 16%
const int TURN_NUDGES = 2;                    // Chỉnh thêm tối đa 2 lần
const double TURN_LEAD_INIT = 0.08;           // Đoán độ quay trôi sau khi dừng (lúc đầu)
const double TURN_LEAD_MAX = 0.25;            // Giới hạn số đoán trôi
const int TURN_REST_MS = 120;                 // Nghỉ 0,12 giây sau khi quay

// ==========================================================================
//  PHẦN 4  ★  CÁC CON SỐ MÁY BẮN, TAY L4 VÀ PIN
// --------------------------------------------------------------------------
// Giống chương trình lái: kéo dây bao lâu, thả bao lâu, nâng tay cao bao nhiêu, pin yếu
// là bao nhiêu.
// THỬ ĐỔI: ARM_UP_POS 465: GIẢM còn 430 -> Tay thấp hơn, túi có thể không vào L4
// THỬ ĐỔI: RELOAD_MSEC 2500: GIẢM còn 1500 -> Kéo chưa đủ, phát sau bắn yếu
// CẨN THẬN: ARM_SIGN chỉ đổi khi tay nâng chạy NGƯỢC. Đổi sai thì tay đập xuống sàn.
// ==========================================================================
const int RELOAD_MSEC = 2500;                 // Kéo dây lại 2,5 giây
const int PULL_MSEC = 5000;                   // Lúc khởi động kéo dây 5 giây
const int RELEASE_MSEC = 900;                 // Thả dây 0,9 giây
const int AFTER_SHOT_MSEC = 100;              // Nghỉ 0,1 giây
const int SETTLE_MSEC = 400;                  // Chờ cho yên 0,4 giây
const double ARM_SIGN = 1.0;                  // Chiều của tay L4 (1 hoặc -1)
const int ARM_INIT_MS = 1000;                 // Lúc khởi động hạ tay 1 giây
const double ARM_HOME_TOL_DEG = 15.0;         // Tay lệch dưới 15 độ so với đáy thì đạt
const double ARM_UP_POS = 465.0;              // Góc nâng L4 lần 1: 465 độ
const double ARM_UP2_POS = 460.0;             // Góc nâng L4 lần 2 và 3: 460 độ
const double ARM_UP_SPEED_L4_1 = 90.0;        // Tốc độ nâng lần 1: 90%
const double ARM_UP_SPEED_L4_2 = 100.0;       // Tốc độ nâng lần 2: 100%
const double ARM_UP_SPEED_L4_3 = 100.0;       // Tốc độ nâng lần 3: 100%
const double ARM_DOWN_SPEED = 100.0;          // Tốc độ hạ: 100%
const double ARM_TOL_DEG = 10.0;              // Sai số cho phép của tay: 10 độ
const int ARM_UP_TIMEOUT_MS = 4000;           // Chờ nâng tối đa 4 giây
const int ARM_DOWN_TIMEOUT_MS = 6000;         // Chờ hạ tối đa 6 giây
const int ARM_STALL_GRACE_MS = 300;           // Sau 0,3 giây mới bắt đầu kiểm tra tay kẹt
const int ARM_STALL_CHECK_MS = 100;           // Cứ 0,1 giây kiểm tra một lần
const double ARM_STALL_DEG = 3.0;             // Trong 0,1 giây mà quay chưa tới 3 độ = KẸT
const int LOW_BATTERY_PCT = 30;               // Trước Auto: pin từ 30% trở xuống thì cảnh báo
const int BATTERY_FLASHES = 3;                // Nháy đèn đỏ 3 lần
const int BATTERY_REPEAT_MS = 10000;          // Đang chờ thì 10 giây nhắc pin một lần
const int LOOP_MS = 10;                       // Mỗi nhịp tính toán dài 0,01 giây
const int MOVE_PAUSE_MS = 120;                // Nghỉ 0,12 giây giữa hai bước đi thẳng

// ==========================================================================
//  PHẦN 5  ★★★  SỔ NHỚ VÀ NÚT DỪNG KHẨN CẤP
// --------------------------------------------------------------------------
// Robot nhớ: đang quay mặt hướng nào, có bị yêu cầu dừng không, vì sao dừng. Khi có
// lỗi, nó ghi "nhật ký" để em đọc trên màn hình và sửa đúng chỗ.
// CẨN THẬN: Muốn dừng Auto ngay: bấm F Down.
// ==========================================================================
double targetHeading = 0.0;                   // Hướng robot CẦN nhìn (độ)
// Đoán trôi khi đi: [0] đi tới, [1] đi lùi
double driveLead[2] = {DRIVE_LEAD_INIT, DRIVE_LEAD_INIT};
double turnPeakOver = 0.0;                    // Góc quay lố lớn nhất
double headTrim = HEAD_TRIM_INIT;             // Phần bù lệch lâu dài
// Đoán trôi khi quay: [0] quay phải, [1] quay trái
double turnLead[2] = {TURN_LEAD_INIT, TURN_LEAD_INIT};
bool autoRunning = false;                     // Auto đang chạy?
bool autoAborted = false;                     // Đã bị yêu cầu dừng?

enum AbortReason {                            // Danh sách lý do dừng
  ABORT_NONE,                                 // Không dừng
  ABORT_FDOWN,                                // Do bấm F Down
  ABORT_DRIVE_TIMEOUT,                        // Do đi quá lâu (kẹt)
  ABORT_SHOT_TIMEOUT                          // Do bắn quá lâu
};

AbortReason abortReason = ABORT_NONE;         // Lý do hiện tại: chưa có
char currentStep[32] = "START";               // Tên bước đang làm (để in lên màn hình)

// Loại thông tin lỗi: không có, lỗi đi, lỗi bắn
enum AbortDetail { DETAIL_NONE, DETAIL_RAW, DETAIL_SHOT };

AbortDetail abortDetail = DETAIL_NONE;        // Lúc đầu: không có lỗi
double diagTargetCm = 0.0, diagTravelCm = 0.0;  // Ghi: cần đi bao nhiêu cm, đã đi bao nhiêu
double diagLeftDeg = 0.0, diagRightDeg = 0.0;  // Ghi: bánh trái, phải quay bao nhiêu độ
// Ghi: mất bao lâu, giới hạn, đứng yên bao lâu
int diagElapsedMs = 0, diagLimitMs = 0, diagNoProgressMs = 0;
int diagFiredAt = -1, diagReleasedAt = -1, diagShotPhase = 0;  // Ghi: lúc nào bắn, lúc nào thả xong

void requestAbort(AbortReason why) {          // Hàm "xin dừng" kèm lý do
  if (abortReason == ABORT_NONE) {            // Chỉ ghi lý do ĐẦU TIÊN
    abortReason = why;                        // Ghi lý do
  }
  autoAborted = true;                         // Bật cờ dừng
}

int logRow = 2;                               // Dòng màn hình đang viết

// 4 giai đoạn bắn: rảnh, thả, nghỉ, kéo
enum ShootPhase { SH_IDLE, SH_RELEASE, SH_PAUSE, SH_PULL };

ShootPhase shotPhase = SH_IDLE;               // Máy bắn đang rảnh
int phaseStartMs = 0;                         // Giai đoạn hiện tại bắt đầu lúc nào
void shootUpdate();                           // Báo trước: hàm shootUpdate viết ở phía dưới

// ==========================================================================
//  PHẦN 6  ★★  CÁC CÔNG CỤ NHỎ
// --------------------------------------------------------------------------
// Những "câu thần chú" nhỏ dùng khắp nơi. Quan trọng nhất là waitMs: khi chờ, robot vẫn
// tiếp tục điều khiển máy bắn, giống em vừa đợi nước sôi vừa thái rau.
// CẨN THẬN: Trong Auto hãy dùng waitMs thay vì wait, nếu không máy bắn bị đứng khi
//           robot chờ.
// ==========================================================================

void waitMs(int ms) {                         // Chờ "ms" mili giây mà máy bắn vẫn làm việc
  int t = 0;                                  // Đồng hồ đếm
  while (t < ms) {                            // Lặp tới khi đủ giờ
    shootUpdate();                            // Cập nhật máy bắn
    wait(10, msec);                           // Chờ 0,01 giây
    t += 10;                                  // Cộng giờ
  }
}

double clampd(double v, double limit) {       // Chặn số trong khoảng -limit đến +limit
  if (v > limit) {                            // Lớn quá?
    return limit;                             // Lấy giới hạn
  }
  if (v < -limit) {                           // Nhỏ quá?
    return -limit;                            // Lấy âm giới hạn
  }
  return v;                                   // Giữ nguyên
}

double signd(double v) {                      // Cho biết dấu: +1 (dương hoặc 0), -1 (âm)
  return (v >= 0.0) ? 1.0 : -1.0;             // Trả về dấu
}

bool abortNow() {                             // Kiểm tra: có phải dừng không?
  if (autoRunning && Controller.ButtonFDown.pressing()) {  // Đang chạy Auto mà bấm F Down?
    requestAbort(ABORT_FDOWN);                // Xin dừng
  }
  return autoAborted;                         // Trả lời đúng/sai
}

double heading() {                            // Đọc hướng robot (độ)
  return BrainInertial.rotation(degrees) * GYRO_SCALE;  // Con quay x hệ số chỉnh
}

double degPerMM() {                           // Đổi mm ra độ quay bánh
  // 1 mm = bao nhiêu độ (360 độ = 1 vòng = 200 mm)
  return 360.0 * DRIVE_GEAR_RATIO / WHEEL_TRAVEL_MM;
}

double wheelPos() {                           // Robot đã đi bao xa (tính bằng độ bánh)
  return DRIVE_TRANSLATION_DIR *              // Lấy trung bình
         (Left.position(degrees) + Right.position(degrees)) / 2.0;  // bánh trái và bánh phải
}

void stopDrive() {                            // Dừng xe
  Left.stop(brake);                           // Phanh bánh trái
  Right.stop(brake);                          // Phanh bánh phải
}

void waitStill(int minMs, int maxMs) {        // Chờ robot đứng yên hẳn
  waitMs(minMs);                              // Chờ tối thiểu
  double prev = heading();                    // Ghi hướng hiện tại
  int t = 0;                                  // Đồng hồ đếm
  while (t < maxMs) {                         // Không chờ quá maxMs
    waitMs(30);                               // Chờ 0,03 giây
    double h = heading();                     // Đọc hướng mới
    if (fabs(h - prev) < 0.15) {              // Gần như không đổi (dưới 0,15 độ)?
      break;                                  // Đã yên, thoát vòng lặp
    }
    prev = h;                                 // Nhớ hướng này để so tiếp
    t += 30;                                  // Cộng giờ
  }
}


// ==========================================================================
//  PHẦN 7  ★★  RA LỆNH CHO BÁNH XE VÀ GHI MÀN HÌNH
// --------------------------------------------------------------------------
// setDrive(trái, phải) là cách duy nhất Auto ra lệnh cho bánh. Nó đảm bảo không bánh
// nào vượt 100% và nhân hệ số giúp đi thẳng. Các hàm log viết kết quả từng đoạn lên màn
// hình.
// THỬ ĐỔI: setDrive(50, 50): Đổi thành setDrive(50, -50) -> Robot xoay tại chỗ
// CẨN THẬN: Số âm = bánh quay lùi.
// ==========================================================================
void setDrive(double l, double r) {           // Ra lệnh tốc độ: l = trái, r = phải
  double m = fmax(fabs(l), fabs(r));          // Tìm số lớn nhất trong hai bên
  if (m > 100.0) {                            // Vượt 100?
    l = l * 100.0 / m;                        // Thu nhỏ bên trái
    r = r * 100.0 / m;                        // Thu nhỏ bên phải (giữ đúng tỉ lệ)
  }
  double forwardPower = (l + r) / 2.0;        // Phần "đi tới" = trung bình
  double turnPower = (l - r) / 2.0;           // Phần "quay" = một nửa hiệu
  forwardPower *= DRIVE_TRANSLATION_DIR;      // Áp chiều tiến/lùi
  turnPower *= DRIVE_TURN_DIR;                // Áp chiều quay
  // Bánh trái = (tới + quay) x 0,80
  double leftPower = (forwardPower + turnPower) * DRIVE_LEFT_TRIM;
  // Bánh phải = (tới - quay) x 1,00
  double rightPower = (forwardPower - turnPower) * DRIVE_RIGHT_TRIM;
  double peak = fmax(fabs(leftPower), fabs(rightPower));  // Xem bên nào lớn hơn
  if (peak > 100.0) {                         // Vượt 100?
    leftPower *= 100.0 / peak;                // Thu nhỏ trái
    rightPower *= 100.0 / peak;               // Thu nhỏ phải
  }
  Left.setVelocity(leftPower, percent);       // Đặt tốc độ trái
  Right.setVelocity(rightPower, percent);     // Đặt tốc độ phải
  Left.spin(forward);                         // Chạy bánh trái
  Right.spin(forward);                        // Chạy bánh phải
}

void showLearned() {                          // In những gì robot đã "học"
  Brain.Screen.setCursor(7, 1);               // Dòng 7
  // Đoán trôi khi đi và quay, và phần bù lệch
  Brain.Screen.print("L D%.2f/%.2f T%.2f/%.2f b%.3f     ", driveLead[0],
                     driveLead[1], turnLead[0], turnLead[1], headTrim);
}

void logDrive(double mm, double errMM, double errHead) {  // In kết quả một đoạn đi thẳng
  Brain.Screen.setCursor(logRow, 1);          // Chọn dòng
  // Độ dài (mm), còn thiếu (mm), lệch hướng (độ)
  Brain.Screen.print("DRV %5.0f d%.0f h%.1f     ", mm, errMM, errHead);
  logRow++;                                   // Xuống dòng
  if (logRow > 6) {                           // Hết chỗ thì
    logRow = 2;                               // quay lại dòng 2
  }
  showLearned();                              // In thêm phần "học"
}

void logTurn(double angle, double err, int ms) {  // In kết quả một lần quay
  Brain.Screen.setCursor(logRow, 1);          // Chọn dòng
  // Góc, sai số, lố, thời gian
  Brain.Screen.print("TRN %4.0f e%.1f ov%.1f %dms ", angle, err, turnPeakOver,
                     ms);
  logRow++;                                   // Xuống dòng
  if (logRow > 6) {                           // Hết chỗ thì
    logRow = 2;                               // quay lại dòng 2
  }
  showLearned();                              // In thêm phần "học"
}


// ==========================================================================
//  PHẦN 8  ★  CHUẨN BỊ BÁNH XE VÀ CẢNH BÁO PIN
// --------------------------------------------------------------------------
// Trước khi chạy: đặt hướng hiện tại là 0 độ, cho bánh ở chế độ phanh, nháy đèn nếu pin
// yếu.
// THỬ ĐỔI: LOW_BATTERY_PCT: TĂNG lên 60 -> Nhắc thay pin sớm hơn
// CẨN THẬN: Pin yếu thì robot đi không đúng quãng đường. Thay pin trước khi thi.
// ==========================================================================
void zeroHeading() {                          // Đặt "phía trước" mới
  BrainInertial.setRotation(0.0, degrees);    // Con quay về 0 độ
  targetHeading = 0.0;                        // Hướng cần nhìn = 0
}

void initDrive() {                            // Chuẩn bị bánh xe
  Left.setStopping(brake);                    // Bánh trái: dừng thì phanh
  Right.setStopping(brake);                   // Bánh phải: dừng thì phanh
  Left.setMaxTorque(100.0, percent);          // Lực tối đa trái
  Right.setMaxTorque(100.0, percent);         // Lực tối đa phải
  Left.setVelocity(0.0, percent);             // Tốc độ trái = 0
  Right.setVelocity(0.0, percent);            // Tốc độ phải = 0
  Left.stop();                                // Dừng trái
  Right.stop();                               // Dừng phải
}

void blinkWait(int ms, color c1, color c2) {  // Vừa chờ vừa nháy hai màu
  int t = 0;                                  // Đồng hồ đếm
  bool f = false;                             // Đang ở màu nào
  while (t < ms) {                            // Lặp tới khi đủ giờ
    TouchLED10.setColor(f ? c1 : c2);         // Đổi đèn
    f = !f;                                   // Lật màu
    wait(200, msec);                          // Chờ 0,2 giây
    t += 200;                                 // Cộng giờ
  }
}

bool batteryWarn(color restoreColor) {        // Kiểm tra pin trước Auto
  int pct = (int)Brain.Battery.capacity();    // Đọc phần trăm pin
  if (pct > LOW_BATTERY_PCT) {                // Pin trên 30%?
    return false;                             // Ổn, không báo
  }
  Brain.Screen.setCursor(8, 1);               // Dòng 8
  Brain.Screen.print("LOW BATTERY %d%% - charge! ", pct);  // Viết "PIN YẾU, hãy sạc"
  for (int i = 0; i < BATTERY_FLASHES; i++) {  // Lặp 3 lần
    TouchLED10.setColor(red);                 // Đèn đỏ
    wait(150, msec);                          // Chờ
    TouchLED10.setColor(black);               // Đèn tắt
    wait(150, msec);                          // Chờ
  }
  TouchLED10.setColor(restoreColor);          // Trả lại màu cũ
  return true;                                // Báo "đã cảnh báo"
}


// ==========================================================================
//  PHẦN 9  ★★  TỰ KIỂM TRA TRƯỚC KHI THI (STARTUPSEQUENCE)
// --------------------------------------------------------------------------
// Giống phi công kiểm tra máy bay: kéo dây bắn, hạ tay, chỉnh con quay, rồi tự chấm
// OK/FAIL. Chỉ khi tất cả OK mới cho chạy. Màu đèn: tím = đang chuẩn bị, vàng nháy =
// đang chỉnh con quay, xanh = sẵn sàng.
// CẨN THẬN: Lúc đèn VÀNG nháy, KHÔNG chạm vào robot. Chạm là con quay đo sai.
// CẨN THẬN: Tay để xa dây bắn và tay L4.
// ==========================================================================
bool startupSequence() {                      // Hàm tự kiểm tra, trả về đúng/sai
  TouchLED10.setColor(purple);                // Đèn tím
  Brain.Screen.clearScreen();                 // Xóa màn hình
  Brain.Screen.setCursor(1, 1);               // Dòng 1
  Brain.Screen.print("1/3 Shooter pull-back...");  // Bước 1/3: kéo dây bắn
  Left.stop();                                // Dừng bánh trái
  Right.stop();                               // Dừng bánh phải
  shoot.stop();                               // Dừng máy bắn
  intake.stop();                              // Dừng intake
  arm.stop();                                 // Dừng tay L4
  Left.setStopping(brake);                    // Bánh trái phanh
  Right.setStopping(brake);                   // Bánh phải phanh
  shoot.setStopping(brake);                   // Máy bắn phanh
  arm.setStopping(brake);                     // Tay phanh
  intake.setStopping(coast);                  // Intake thả trôi
  shoot.setMaxTorque(100.0, percent);         // Lực máy bắn
  arm.setMaxTorque(100.0, percent);           // Lực tay
  intake.setMaxTorque(100.0, percent);        // Lực intake
  shoot.setVelocity(100.0, percent);          // Tốc độ máy bắn
  arm.setVelocity(100.0, percent);            // Tốc độ tay
  intake.setVelocity(100.0, percent);         // Tốc độ intake
  static bool shooterPulled = false;          // Nhớ đã kéo dây chưa (bấm thử lại thì không kéo lần 2)
  if (!shooterPulled) {                       // Nếu chưa kéo
    shoot.spin(forward);                      // Quay để kéo dây
    wait(PULL_MSEC, msec);                    // Kéo 5 giây
    shoot.stop(hold);                         // Giữ chặt
    wait(SETTLE_MSEC, msec);                  // Chờ yên
    shooterPulled = true;                     // Ghi nhớ: đã kéo
  }
  shotPhase = SH_IDLE;                        // Máy bắn rảnh
  Brain.Screen.setCursor(2, 1);               // Dòng 2
  Brain.Screen.print("Shooter pulled back + holding");  // Viết: đã kéo và giữ
  Brain.Screen.setCursor(3, 1);               // Dòng 3
  Brain.Screen.print("2/3 Arm down to bottom...");  // Bước 2/3: hạ tay xuống đáy
  arm.setPosition(0.0, degrees);              // Tạm đặt 0
  if (ARM_SIGN > 0) {                         // Chiều bình thường?
    arm.spin(reverse);                        // Đi xuống
  } else {
    arm.spin(forward);                        // Nếu robot lắp ngược thì quay chiều kia
  }
  wait(ARM_INIT_MS, msec);                    // Đi 1 giây
  arm.stop(hold);                             // Giữ ở đáy
  wait(300, msec);                            // Chờ 0,3 giây
  Brain.Screen.setCursor(4, 1);               // Dòng 4
  if (fabs(arm.position(degrees)) < 20.0) {   // Tay gần như không quay?
    // Cảnh báo (cũng có thể vì tay đã ở đáy sẵn)
    Brain.Screen.print("WARNING: arm did not move?     ");
  } else {
    Brain.Screen.print("Arm at bottom (%.0f deg): OK", arm.position(degrees));  // Báo OK
  }
  arm.setPosition(0.0, degrees);              // Đáy = 0 độ
  Brain.Screen.setCursor(5, 1);               // Dòng 5
  // Bước 3/3: đặt lại và chỉnh con quay, ĐỨNG YÊN
  Brain.Screen.print("3/3 Reset + gyro (stay still)");
  TouchLED10.setColor(yellow);                // Đèn vàng
  blinkWait(600, yellow, black);              // Nháy vàng 0,6 giây để em kịp buông tay
  arm.setPosition(0.0, degrees);              // Tay = 0
  Left.setPosition(0.0, degrees);             // Bánh trái = 0
  Right.setPosition(0.0, degrees);            // Bánh phải = 0
  shootMotorA.setPosition(0.0, degrees);      // Motor bắn A = 0
  shootMotorB.setPosition(0.0, degrees);      // Motor bắn B = 0
  intake.setPosition(0.0, degrees);           // Intake = 0
  Left.setVelocity(0.0, percent);             // Tốc độ trái = 0
  Right.setVelocity(0.0, percent);            // Tốc độ phải = 0
  BrainInertial.calibrate();                  // Bắt đầu chỉnh con quay
  bool f = false;                             // Màu nháy
  int guard = 0;                              // Đếm để không chờ mãi
  while (BrainInertial.isCalibrating() && guard < 200) {  // Đang chỉnh (tối đa 200 lần)
    TouchLED10.setColor(f ? yellow : black);  // Nháy vàng
    f = !f;                                   // Lật màu
    wait(250, msec);                          // Chờ 0,25 giây
    guard++;                                  // Đếm
  }
  zeroHeading();                              // Đặt hướng = 0
  blinkWait(400, yellow, black);              // Nháy thêm 0,4 giây
  bool okArm = fabs(arm.position(degrees)) <= ARM_HOME_TOL_DEG;  // Chấm điểm tay: đúng ở đáy?
  // Chấm con quay: chỉnh xong và đứng yên?
  bool okGyro = (guard < 200) && fabs(BrainInertial.rotation(degrees)) < 0.5;
  bool okDrive = fabs(Left.position(degrees)) < 5.0 &&  // Chấm bánh: chưa bị ai đẩy?
                 fabs(Right.position(degrees)) < 5.0;  // (cả bánh phải)
  Brain.Screen.clearScreen();                 // Xóa màn hình
  Brain.Screen.setCursor(1, 1);               // Dòng 1
  Brain.Screen.print("Shooter (by time): pulled");  // Máy bắn đã kéo (tính theo thời gian)
  Brain.Screen.setCursor(2, 1);               // Dòng 2
  Brain.Screen.print("Arm at 0 : %s", okArm ? "OK" : "FAIL");  // Tay: OK hay FAIL
  Brain.Screen.setCursor(3, 1);               // Dòng 3
  Brain.Screen.print("Gyro zero : %s", okGyro ? "OK" : "FAIL");  // Con quay: OK hay FAIL
  Brain.Screen.setCursor(4, 1);               // Dòng 4
  Brain.Screen.print("Drive encoders : %s", okDrive ? "OK" : "FAIL");  // Bánh: OK hay FAIL
  return okArm && okGyro && okDrive;          // Đạt khi CẢ BA đều OK
}

void startupUntilReady() {                    // Kiểm tra cho tới khi đạt
  while (!startupSequence()) {                // Lặp khi còn chưa đạt
    Brain.Screen.setCursor(6, 1);             // Dòng 6
    Brain.Screen.print("Press EUp to retry");  // Viết: bấm E Up để thử lại
    while (!Controller.ButtonEUp.pressing()) {  // Chờ em bấm E Up
      blinkWait(400, red, black);             // Nháy đỏ trong lúc chờ
    }
    while (Controller.ButtonEUp.pressing()) {  // Chờ em THẢ nút ra
      wait(20, msec);                         // Nghỉ ngắn
    }
  }
  Brain.Screen.setCursor(6, 1);               // Dòng 6
  Brain.Screen.print("ALL OK - READY");       // Tất cả OK!
  TouchLED10.setColor(green);                 // ĐÈN XANH: sẵn sàng
}


// ==========================================================================
//  PHẦN 10  ★★★  ĐI THẲNG THÔNG MINH (DRIVESTRAIGHT)
// --------------------------------------------------------------------------
// Robot đo bánh để biết đã đi bao xa, và nhìn con quay để giữ thẳng. Còn xa thì chạy
// nhanh, gần tới thì chậm lại. Đi xong nó còn đo xem mình trôi bao nhiêu để lần sau
// phanh sớm hơn: robot biết "học"!
// THỬ ĐỔI: maxSpeed: GIẢM -> Đi chậm và chính xác hơn
// CẨN THẬN: Đây là phần khó nhất. Lần đầu chỉ cần hiểu ý chính ở trên, chưa cần hiểu
//           từng phép tính.
// ==========================================================================
// Một lượt đi: đích (độ), tốc độ, giờ tối đa, đoán trôi
void drivePass(double targetDeg, double maxSpeed, int timeoutMs, double lead,
               double *stopRate, double *stopPos) {  // (ghi lại tốc độ và chỗ dừng để học)
  const double tolDeg = DIST_TOL_MM * degPerMM();  // Sai số cho phép đổi ra độ
  const int N = 5;                            // Nhớ 5 lần đo gần nhất
  double errorHistory[N];                     // 5 ô nhớ độ lệch hướng
  double positionHistory[N];                  // 5 ô nhớ vị trí
  const double pos0 = wheelPos();             // Vị trí lúc bắt đầu
  for (int i = 0; i < N; i++) {               // Điền sẵn 5 ô
    errorHistory[i] = targetHeading - heading();  // Lệch hướng ban đầu
    positionHistory[i] = pos0;                // Vị trí ban đầu
  }
  int sampleIndex = 0;                        // Đang ở ô số mấy
  double lastPower = 0.0;                     // Sức đẩy lần trước
  double localIntegral = 0.0;                 // Phần bù lệch trong đoạn này
  int t = 0;                                  // Đồng hồ đếm
  const double dir = signd(targetDeg - pos0);  // Đi tới (+1) hay lùi (-1)
  *stopRate = 0.0;                            // Chưa có tốc độ dừng
  *stopPos = pos0;                            // Chưa có chỗ dừng
  while (t < timeoutMs) {                     // Lặp khi chưa hết giờ
    if (abortNow()) {                         // Bị yêu cầu dừng?
      break;                                  // Thoát
    }
    double pos = wheelPos();                  // Đang ở đâu
    double err = targetDeg - pos;             // Còn thiếu bao nhiêu
    double headingError = targetHeading - heading();  // Đang lệch hướng bao nhiêu
    double rate =                             // Tốc độ thật (độ mỗi giây)
        // = (vị trí mới - vị trí cũ) chia cho thời gian
        (pos - positionHistory[sampleIndex]) * 1000.0 / (LOOP_MS * N);
    positionHistory[sampleIndex] = pos;       // Lưu vị trí mới
    double approach = rate * dir;             // Tốc độ đang tiến về đích
    double leadDeg = (approach > 0.0) ? approach * lead : 0.0;  // Đoán sẽ trôi thêm bao xa
    if (fabs(err) <= tolDeg + leadDeg || err * dir < 0.0) {  // Đủ gần rồi, hoặc đã đi lố?
      *stopRate = (approach > 0.0) ? approach : 0.0;  // Ghi tốc độ lúc phanh
      *stopPos = pos;                         // Ghi chỗ phanh
      break;                                  // Thoát vòng: đã tới
    }
    double remaining = fmax(0.0, fabs(err) - tolDeg);  // Quãng còn lại
    double power =                            // Sức đẩy cần dùng
        dir *                                 // theo chiều đi,
        // còn xa thì mạnh, gần thì yếu (nhưng không quá maxSpeed)
        fmin(maxSpeed, DRIVE_MIN_SPEED + DRIVE_DECEL_GAIN * sqrt(remaining));
    if (fabs(power) > fabs(lastPower) + DRIVE_ACCEL_STEP) {  // Tăng tốc nhanh quá?
      power = dir * (fabs(lastPower) + DRIVE_ACCEL_STEP);  // Chỉ tăng thêm từng bước 4%
    }
    lastPower = power;                        // Nhớ sức đẩy
    // Độ lệch đang đổi nhanh không (phần D)
    double errorChange = (headingError - errorHistory[sampleIndex]) / N;
    errorHistory[sampleIndex] = headingError;  // Lưu độ lệch
    sampleIndex = (sampleIndex + 1) % N;      // Sang ô tiếp theo (hết 5 thì quay về 0)
    if (fabs(headingError) < 6.0) {           // Chỉ học khi lệch ít hơn 6 độ
      // Cập nhật phần bù lâu dài
      headTrim = clampd(headTrim + KI_HEAD * headingError * signd(power) *
                                       (LOOP_MS / 1000.0),
                        HEAD_TRIM_MAX);
      // Cập nhật phần bù trong đoạn
      localIntegral = clampd(localIntegral + KI_HEAD_FAST * headingError *
                                                 (LOOP_MS / 1000.0),
                             HEAD_I_MAX);
    }
    double correction = KP_HEAD * headingError + KD_HEAD * errorChange +  // Tổng lực sửa = P + D
                        localIntegral + headTrim * power;  // + I nhanh + I lâu dài
    correction =                              // Giới hạn lực sửa
        clampd(correction, fmin(MAX_HEAD_CORR, 6.0 + 0.4 * fabs(power)));  // để không sửa quá gắt
    // Bánh trái cộng, bánh phải trừ để quay về đúng hướng
    setDrive(power + correction, power - correction);
    waitMs(LOOP_MS);                          // Chờ 0,01 giây (máy bắn vẫn chạy)
    t += LOOP_MS;                             // Cộng giờ
  }
  stopDrive();                                // Tới nơi: phanh
}

// Lệnh đi thẳng mm (số âm = lùi)
void driveStraight(double mm, double maxSpeed = DRIVE_MAX_SPEED) {
  const double targetDeg = mm * degPerMM();   // Đổi mm thành độ bánh
  const int li = (mm >= 0.0) ? 0 : 1;         // Chọn ô học: 0 = tới, 1 = lùi
  const double dir = signd(mm);               // Chiều đi
  double stopRate = 0.0, stopPos = 0.0;       // Chỗ ghi để học
  Left.setPosition(0.0, degrees);             // Đếm bánh trái lại từ 0
  Right.setPosition(0.0, degrees);            // Đếm bánh phải lại từ 0
  drivePass(targetDeg, maxSpeed, 1500 + (int)(fabs(mm) * 5.0), driveLead[li],  // Đi một lượt
            &stopRate, &stopPos);             // (giờ tối đa tăng theo quãng đường)
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  waitMs(DRIVE_REST_MS);                      // Chờ xe yên
  double pos = wheelPos();                    // Xem đã tới đâu
  if (stopRate > 60.0) {                      // Phanh lúc đang nhanh thì mới học
    double coast = (pos - stopPos) * dir;     // Xe trôi thêm bao nhiêu
    double measured = clampd(coast / stopRate, DRIVE_LEAD_MAX);  // Tính "thói trôi"
    if (measured < 0.0) {                     // Âm thì
      measured = 0.0;                         // coi là 0
    }
    driveLead[li] = 0.5 * driveLead[li] + 0.5 * measured;  // Trộn nửa cũ nửa mới: học từ từ
  }
  double err = targetDeg - pos;               // Còn thiếu bao nhiêu
  if (err * dir > DIST_FIX_MM * degPerMM()) {  // Hụt nhiều hơn 15 mm?
    drivePass(targetDeg, DRIVE_FIX_SPEED, 700, 0.0, &stopRate, &stopPos);  // Đi bù thật chậm
    waitMs(DRIVE_REST_MS);                    // Chờ yên
    err = targetDeg - wheelPos();             // Đo lại
  }
  logDrive(mm, err / degPerMM(), targetHeading - heading());  // In kết quả lên màn hình
  waitMs(MOVE_PAUSE_MS);                      // Nghỉ giữa hai bước
}


// ==========================================================================
//  PHẦN 11  ★★★  QUAY ĐÚNG GÓC (TURNTO)
// --------------------------------------------------------------------------
// Robot quay tới khi con quay báo đúng góc. Gần tới thì quay chậm lại. Lố một chút thì
// tự nhích lại (tối đa 2 lần). turnLeft và turnRight là cách gọi dễ hiểu.
// THỬ ĐỔI: turnRight(90): Đổi thành turnRight(180) -> Robot quay nửa vòng
// CẨN THẬN: Góc tính từ hướng đang ĐÁNH DẤU (targetHeading), không phải hướng đang nhìn
//           thấy.
// ==========================================================================
// Một lượt quay tới góc angle
void turnPass(double angle, double maxSpeed, int timeoutMs, double lead,
              double *stopRate, double *stopHeading) {  // (ghi tốc độ và hướng lúc dừng để học)
  const int N = 5;                            // Nhớ 5 lần đo
  double errorHistory[N];                     // 5 ô nhớ hướng
  for (int i = 0; i < N; i++) {               // Điền sẵn
    errorHistory[i] = heading();              // bằng hướng hiện tại
  }
  int sampleIndex = 0;                        // Ô số mấy
  double lastPow = 0.0;                       // Sức quay lần trước
  int t = 0;                                  // Đồng hồ đếm
  const double dir = signd(angle - heading());  // Quay phải (+1) hay trái (-1)
  *stopRate = 0.0;                            // Chưa có tốc độ dừng
  *stopHeading = heading();                   // Ghi hướng ban đầu
  while (t < timeoutMs) {                     // Lặp khi chưa hết giờ
    if (abortNow()) {                         // Bị yêu cầu dừng?
      break;                                  // Thoát
    }
    double h = heading();                     // Đang nhìn hướng nào
    double err = angle - h;                   // Còn thiếu bao nhiêu độ
    // Tốc độ quay (độ mỗi giây)
    double rate = (h - errorHistory[sampleIndex]) * 1000.0 / (LOOP_MS * N);
    errorHistory[sampleIndex] = h;            // Lưu hướng
    sampleIndex = (sampleIndex + 1) % N;      // Sang ô tiếp theo
    double approach = rate * dir;             // Tốc độ đang tiến về đích
    double leadDeg = (approach > 0.0) ? approach * lead : 0.0;  // Đoán sẽ quay trôi thêm
    if (fabs(err) <= TURN_TOL_DEG + leadDeg || err * dir < 0.0) {  // Đủ gần hoặc đã lố?
      *stopRate = (approach > 0.0) ? approach : 0.0;  // Ghi tốc độ lúc dừng
      *stopHeading = h;                       // Ghi hướng lúc dừng
      break;                                  // Thoát
    }
    double over = -err * dir;                 // Độ lố
    if (over > turnPeakOver) {                // Lố nhiều hơn kỷ lục?
      turnPeakOver = over;                    // Ghi kỷ lục
    }
    double mag =                              // Sức quay: còn xa thì mạnh,
        fmin(maxSpeed,                        // không quá maxSpeed
             TURN_MIN_SPEED +                 // ít nhất là tốc độ chậm nhất
                 // cộng thêm theo độ còn thiếu (căn bậc hai)
                 TURN_DECEL_GAIN * sqrt(fmax(0.0, fabs(err) - TURN_TOL_DEG)));
    if (approach > 0.0) {                     // Đang quay nhanh về đích?
      mag -= KD_TURN * approach;              // Bớt sức lại (chống lố)
    }
    mag = fmax(fmin(TURN_MIN_SPEED, maxSpeed), mag);  // Nhưng không yếu hơn mức nhúc nhích được
    double power = dir * mag;                 // Thêm chiều quay
    if (fabs(power) > fabs(lastPow) + TURN_ACCEL_STEP) {  // Tăng sức nhanh quá?
      power = dir * (fabs(lastPow) + TURN_ACCEL_STEP);  // Chỉ tăng từng bước
    }
    lastPow = power;                          // Nhớ sức quay
    setDrive(power, -power);                  // Hai bánh quay NGƯỢC nhau = xoay tại chỗ
    waitMs(LOOP_MS);                          // Chờ 0,01 giây
    t += LOOP_MS;                             // Cộng giờ
  }
  stopDrive();                                // Dừng
}

void turnTo(double angle, double maxSpeed = TURN_MAX_SPEED) {  // Lệnh quay tới một hướng
  targetHeading = angle;                      // Đánh dấu hướng cần nhìn
  const int startMs = (int)Brain.Timer.time(msec);  // Ghi giờ bắt đầu
  double err0 = angle - heading();            // Cần quay bao nhiêu
  const int li = (err0 >= 0.0) ? 0 : 1;       // Ô học: 0 = phải, 1 = trái
  const double dir = signd(err0);             // Chiều quay
  double stopRate = 0.0, stopHeading = heading();  // Chỗ ghi để học
  turnPeakOver = 0.0;                         // Xóa kỷ lục lố
  turnPass(angle, maxSpeed, 1200 + (int)(fabs(err0) * 20.0), turnLead[li],  // Quay một lượt
           &stopRate, &stopHeading);          // (giờ tối đa tăng theo góc)
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  waitStill(TURN_REST_MS, 300);               // Chờ robot đứng yên
  if (-(angle - heading()) * dir > turnPeakOver) {  // Lố nhiều hơn?
    turnPeakOver = -(angle - heading()) * dir;  // Ghi kỷ lục
  }
  if (stopRate > 15.0) {                      // Lúc dừng đang quay nhanh thì mới học
    double coast = (heading() - stopHeading) * dir;  // Trôi thêm bao nhiêu độ
    double measured = clampd(coast / stopRate, TURN_LEAD_MAX);  // Tính thói trôi
    if (measured < 0.0) {                     // Âm thì
      measured = 0.0;                         // coi là 0
    }
    turnLead[li] = 0.4 * turnLead[li] + 0.6 * measured;  // Học: 40% cũ, 60% mới
  }
  for (int i = 0; i < TURN_NUDGES; i++) {     // Chỉnh thêm tối đa 2 lần
    if (fabs(angle - heading()) <= TURN_FIX_TOL_DEG) {  // Đã đúng trong 1 độ?
      break;                                  // Thôi, không chỉnh nữa
    }
    double r2, h2;                            // Chỗ ghi tạm
    turnPass(angle, TURN_NUDGE_SPEED, 250, 0.0, &r2, &h2);  // Nhích chậm về đúng góc
    waitStill(TURN_REST_MS, 300);             // Chờ yên
  }
  logTurn(angle, angle - heading(), (int)Brain.Timer.time(msec) - startMs);  // In kết quả quay
}

void turnLeft(double deg) {                   // Quay TRÁI deg độ
  turnTo(targetHeading - fabs(deg));          // = hướng cũ TRỪ đi
}

void turnRight(double deg) {                  // Quay PHẢI deg độ
  turnTo(targetHeading + fabs(deg));          // = hướng cũ CỘNG thêm
}


// ==========================================================================
//  PHẦN 12  ★★  CÁC CON SỐ CỦA BÀI CHẠY VÀ CÔNG CỤ TỪNG BƯỚC
// --------------------------------------------------------------------------
// Trước khi viết kịch bản P1 đến P7, robot cần vài số chung và vài lệnh tiện dùng: ghi
// tên bước lên màn hình, bật intake, nâng và hạ tay L4.
// THỬ ĐỔI: P1_SETTLE_MS 100 (ở Phần P1): TĂNG lên 1000 -> Robot dừng 1 giây sau khi
//          nâng tay, dễ quan sát
// CẨN THẬN: Nâng tay có chống kẹt: nếu tay không nhúc nhích thì robot bỏ cuộc thay vì
//           làm cháy motor.
// ==========================================================================
const int STEP_PAUSE_MS = 250;                // Nghỉ mặc định giữa các bước
const bool RECAL_FULL_GYRO = false;           // false = không chỉnh con quay lại từ đầu (tốn giờ)
const bool RECAL_AFTER_TURN = true;           // true = sau khi quay (turnLeftDeg) thì đặt lại hướng = 0
const double SPEED_SLOW = 50.0;               // Tốc độ CHẬM
const double SPEED_FAST = 100.0;              // Tốc độ NHANH
const double L4_PUSH_LEFT = 50.0;             // Sức bánh trái khi đẩy vào cột L4
const double L4_PUSH_RIGHT = L4_PUSH_LEFT;    // Bánh phải bằng bánh trái
const double WALL_BACK_TOL_CM = 2.0;          // Lùi còn thiếu 2 cm mà đụng tường thì coi là xong
const int WALL_STALL_MS = 250;                // Đứng yên 0,25 giây = đã đụng tường
const double BIAS_COAST_S = 0.05;             // Đoán trôi theo thời gian (0,05 giây)
const double PICKUP_LEFT = 80.0;              // Sức bánh khi đi nhặt túi
const double PICKUP_RIGHT = PICKUP_LEFT;      // Phải bằng trái
const double P4_BIAS_LEFT = 100.0;            // Sức đi ở P4
const double P4_BIAS_RIGHT = P4_BIAS_LEFT;    // Phải bằng trái
const double P6_BIAS_LEFT = 100.0;            // Sức đi ở P6
const double P6_BIAS_RIGHT = P6_BIAS_LEFT;    // Phải bằng trái
const double SPAM_BIAS_LEFT = 100.0;          // Sức đi ở vòng lặp bắn
const double SPAM_BIAS_RIGHT = SPAM_BIAS_LEFT;  // Phải bằng trái
const double SHOT_BACK_LEFT = 100.0;          // Sức lùi khi bắn
const double SHOT_BACK_RIGHT = SHOT_BACK_LEFT;  // Phải bằng trái
const int BACK_AFTER_SHOT_MS = 100;           // Lùi thêm 0,1 giây sau khi thả dây
const int QUICK_REST_MS = 0;                  // Không nghỉ (để nhanh)
const int SHOT_PREROLL_MS = 250;              // Lùi 0,25 giây lấy đà rồi mới bắn
const int SHOT_READY_TIMEOUT_MS = 6000;       // Chờ máy bắn sẵn sàng tối đa 6 giây
double driveSpeedNow = DRIVE_MAX_SPEED;       // Tốc độ đi hiện đang dùng
int autoStartMs = 0;                          // Giờ bắt đầu Auto

double armPos() {                             // Đọc góc tay L4
  return ARM_SIGN * arm.position(degrees);    // (đã tính chiều)
}

void autoStatus(const char *what) {           // Viết việc đang làm
  Brain.Screen.setCursor(1, 1);               // Dòng 1
  Brain.Screen.print("AUTO %-20s", what);     // In chữ AUTO và tên việc
}

void pauseMs(int ms) {                        // Chờ, nhưng dừng ngay nếu bấm F Down
  int t = 0;                                  // Đồng hồ đếm
  while (t < ms && !abortNow()) {             // Chưa đủ giờ và chưa bị dừng
    waitMs(20);                               // Chờ (máy bắn vẫn chạy)
    t += 20;                                  // Cộng giờ
  }
}

int stepNo = 0;                               // Số thứ tự bước

void stepPause(const char *label, int ms = STEP_PAUSE_MS) {  // Ghi tên bước rồi nghỉ
  if (autoAborted) {                          // Đã bị dừng?
    return;                                   // Thoát
  }
  stepNo++;                                   // Tăng số bước
  snprintf(currentStep, sizeof(currentStep), "%s", label);  // Lưu tên bước (để báo lỗi)
  Brain.Screen.setCursor(1, 1);               // Dòng 1
  Brain.Screen.print("#%02d %-22s", stepNo, label);  // In số và tên bước
  pauseMs(ms);                                // Nghỉ
}

void intakeOn() {                             // Bật intake hút vào
  if (abortNow()) {                           // Bị dừng?
    return;                                   // Thoát
  }
  intake.setVelocity(100.0, percent);         // Tốc độ tối đa
  intake.spin(forward);                       // Quay xuôi = hút
}

void moveArmTo(double pos, double speed, int timeoutMs) {  // Đưa tay tới góc pos với tốc độ speed
  arm.setVelocity(speed, percent);            // Đặt tốc độ
  arm.spinToPosition(ARM_SIGN * pos, degrees, false);  // Bắt đầu quay
  int t = 0;                                  // Đồng hồ đếm
  double lastPos = armPos();                  // Nhớ vị trí trước
  // Chưa tới, chưa hết giờ, chưa bị dừng
  while (fabs(armPos() - pos) > ARM_TOL_DEG && t < timeoutMs && !abortNow()) {
    waitMs(10);                               // Chờ 0,01 giây
    t += 10;                                  // Cộng giờ
    if (t % ARM_STALL_CHECK_MS == 0) {        // Cứ mỗi 0,1 giây
      double nowPos = armPos();               // Đo vị trí bây giờ
      // Sau 0,3 giây mà tay gần như không quay?
      if (t >= ARM_STALL_GRACE_MS && fabs(nowPos - lastPos) < ARM_STALL_DEG) {
        break;                                // Tay bị kẹt: bỏ cuộc
      }
      lastPos = nowPos;                       // Nhớ vị trí
    }
  }
}

void armUp(double pos, double speed) {        // Nâng tay và giữ
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  moveArmTo(pos, speed, ARM_UP_TIMEOUT_MS);   // Nâng (tối đa 4 giây)
  arm.stop(hold);                             // Giữ chặt
}

void armDown() {                              // Hạ tay
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  moveArmTo(0.0, ARM_DOWN_SPEED, ARM_DOWN_TIMEOUT_MS);  // Hạ về 0
  arm.setStopping(hold);                      // Giữ khi dừng
  arm.setVelocity(ARM_DOWN_SPEED, percent);   // Tốc độ hạ
  arm.spinToPosition(0.0, degrees, false);    // Nhắc motor giữ đúng đáy (không đứng chờ)
}


// ==========================================================================
//  PHẦN 13  ★★  MÁY BẮN CHẠY NỀN
// --------------------------------------------------------------------------
// shootUpdate được gọi liên tục trong lúc robot đi hay chờ. Nó nhìn đồng hồ: đủ 0,9
// giây thả dây thì nghỉ, đủ 0,1 giây thì kéo, đủ 2,5 giây thì xong.
// THỬ ĐỔI: RELOAD_MSEC: TĂNG -> Kéo lâu hơn, chờ lâu hơn giữa hai phát
// CẨN THẬN: Không sửa thứ tự thả → nghỉ → kéo.
// ==========================================================================
void shootUpdate() {                          // Cập nhật máy bắn
  if (shotPhase == SH_IDLE) {                 // Đang rảnh?
    return;                                   // Không làm gì
  }
  const int now = (int)Brain.Timer.time(msec);  // Bây giờ là mấy giờ
  const int elapsed = now - phaseStartMs;     // Đã trôi bao lâu từ đầu giai đoạn
  if (shotPhase == SH_RELEASE) {              // Đang THẢ dây
    if (elapsed >= RELEASE_MSEC) {            // Đủ 0,9 giây?
      shoot.stop(coast);                      // Thả motor
      shotPhase = SH_PAUSE;                   // Sang NGHỈ
      phaseStartMs = now;                     // Ghi giờ mới
    }
  } else if (shotPhase == SH_PAUSE) {         // Đang NGHỈ
    if (elapsed >= AFTER_SHOT_MSEC) {         // Đủ 0,1 giây?
      shoot.setVelocity(100.0, percent);      // Tốc độ tối đa
      shoot.spin(forward);                    // Quay xuôi để KÉO
      shotPhase = SH_PULL;                    // Sang KÉO
      phaseStartMs = now;                     // Ghi giờ mới
    }
  } else {                                    // Đang KÉO
    if (elapsed >= RELOAD_MSEC) {             // Đủ 2,5 giây?
      shoot.stop(hold);                       // Giữ chặt dây
      shotPhase = SH_IDLE;                    // Rảnh, sẵn sàng bắn tiếp
    }
  }
}

void finishShooter() {                        // Chờ máy bắn làm xong hẳn
  while (shotPhase != SH_IDLE) {              // Còn bận thì
    shootUpdate();                            // cập nhật
    wait(10, msec);                           // chờ 0,01 giây
  }
}

void goFwd(double cm) {                       // Đi tới cm xăng-ti-mét
  if (!autoAborted) {                         // Nếu chưa bị dừng
    driveStraight(fabs(cm) * 10.0, driveSpeedNow);  // Đổi cm ra mm rồi đi thẳng
  }
}


// ==========================================================================
//  PHẦN 14  ★★★  ĐI THEO GIỜ VÀ ĐI THEO BÁNH XE
// --------------------------------------------------------------------------
// moveTimed: đi trong một khoảng THỜI GIAN. rawMoveCm: đi theo số CM đo bằng bánh,
// không dùng con quay, hai bánh có thể khác tốc độ để đi cong.
// THỬ ĐỔI: rawMoveCm(20, 90, 90): Đổi thành rawMoveCm(20, 100, 30) -> Robot đi cong
//          sang phải
// CẨN THẬN: Đi theo giờ thì pin yếu sẽ đi ngắn hơn. Đi theo cm chính xác hơn.
// ==========================================================================
// Đi trong ms mili giây với sức trái, phải
void moveTimed(int ms, double leftPct, double rightPct, bool holdHeading,
               // holdHeading = có giữ hướng không; stopAtEnd = xong có dừng không
               int restMs = DRIVE_REST_MS, bool stopAtEnd = true) {
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  double currentLeft = 0.0, currentRight = 0.0, commonRamp = 0.0;  // Sức đang dùng
  const double maxPct = fmax(fabs(leftPct), fabs(rightPct));  // Sức lớn nhất cần đạt
  int t = 0;                                  // Đồng hồ đếm
  while (t < ms && !abortNow()) {             // Chưa hết giờ
    if (!holdHeading) {                       // Không giữ hướng:
      commonRamp = fmin(maxPct, commonRamp + DRIVE_ACCEL_STEP);  // tăng tốc từ từ
      double scale = maxPct > 0.0 ? commonRamp / maxPct : 0.0;  // tỉ lệ đang đạt
      currentLeft = leftPct * scale;          // Sức trái
      currentRight = rightPct * scale;        // Sức phải
    } else {                                  // Có giữ hướng:
      currentLeft += clampd(leftPct - currentLeft, DRIVE_ACCEL_STEP);  // tăng trái từng bước
      currentRight += clampd(rightPct - currentRight, DRIVE_ACCEL_STEP);  // tăng phải từng bước
    }
    double l = currentLeft, r = currentRight;  // Sức sẽ gửi cho bánh
    if (holdHeading) {                        // Nếu giữ hướng
      double p = (currentLeft + currentRight) / 2.0;  // Sức đi trung bình
      double correction =                     // Lực sửa hướng:
          KP_HEAD * (targetHeading - heading()) + headTrim * p;  // theo độ lệch và thói lệch đã học
      correction =                            // Giới hạn lực sửa
          clampd(correction, fmin(MAX_HEAD_CORR, 6.0 + 0.4 * fabs(p)));
      l += correction;                        // Trái cộng
      r -= correction;                        // Phải trừ
    }
    setDrive(l, r);                           // Ra lệnh cho bánh
    waitMs(LOOP_MS);                          // Chờ 0,01 giây
    t += LOOP_MS;                             // Cộng giờ
  }
  if (stopAtEnd || autoAborted) {             // Cần dừng?
    stopDrive();                              // Phanh
    waitMs(restMs);                           // Nghỉ
  }
  if (!holdHeading) {                         // Đi tự do (không giữ hướng) thì
    targetHeading = heading();                // nhận hướng mới làm chuẩn
  }
}

void fwdTime(int ms, int restMs = DRIVE_REST_MS) {  // Đi tới theo thời gian, có giữ hướng
  moveTimed(ms, driveSpeedNow, driveSpeedNow, true, restMs);  // Dùng tốc độ hiện tại
}

void rawMoveCm(double cm, double leftPct, double rightPct,  // Đi cm xăng-ti-mét với sức trái, phải
               int restMs = DRIVE_REST_MS, bool stopAtEnd = true,  // stopAtEnd = xong có dừng không
               // allowWallShortfall = cho phép dừng sớm khi đụng tường
               bool allowWallShortfall = false) {
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  Left.setPosition(0.0, degrees);             // Đếm bánh trái từ 0
  Right.setPosition(0.0, degrees);            // Đếm bánh phải từ 0
  const double dir = signd(cm);               // Tiến hay lùi
  const double targetDeg = fabs(cm) * 10.0 * degPerMM();  // Đổi cm thành độ bánh
  const int N = 5;                            // 5 lần đo
  double positionHistory[N];                  // Ô nhớ vị trí
  for (int i = 0; i < N; i++) {               // Điền số 0
    positionHistory[i] = 0.0;
  }
  int sampleIndex = 0;                        // Ô số mấy
  double currentLeft = 0.0, currentRight = 0.0, commonRamp = 0.0;  // Sức đang dùng
  const double maxPct = fmax(fabs(leftPct), fabs(rightPct));  // Sức lớn nhất
  int t = 0;                                  // Đồng hồ đếm
  const int timeoutMs = 1500 + (int)(fabs(cm) * 60.0);  // Giờ tối đa (quãng dài thì cho lâu hơn)
  double lastProgressDeg = 0.0;               // Mốc tiến bộ
  int lastProgressMs = 0;                     // Lúc tiến bộ gần nhất
  while (t < timeoutMs && !abortNow()) {      // Chưa hết giờ và chưa bị dừng
    const double signedPos = wheelPos();      // Vị trí (có dấu)
    double pos = fabs(signedPos);             // Khoảng cách đã đi
    if (pos >= lastProgressDeg + 5.0 * degPerMM()) {  // Đi thêm được 5 mm?
      lastProgressDeg = pos;                  // Ghi mốc mới
      lastProgressMs = t;                     // Ghi giờ
    }
    double rate =                             // Tốc độ hiện tại
        // = thay đổi vị trí chia thời gian
        (pos - positionHistory[sampleIndex]) * 1000.0 / (LOOP_MS * N);
    positionHistory[sampleIndex] = pos;       // Lưu vị trí
    sampleIndex = (sampleIndex + 1) % N;      // Sang ô tiếp
    if (pos + fmax(0.0, rate) * BIAS_COAST_S >= targetDeg) {  // Tính cả trôi mà đủ xa rồi?
      break;                                  // Dừng đi
    }
    const double remainingCm =                // Còn thiếu bao nhiêu cm
        (targetDeg - dir * signedPos) / degPerMM() / 10.0;
    if (allowWallShortfall && cm < 0.0 && signedPos < 0.0 &&  // Lùi, được phép đụng tường,
        remainingCm > 0.0 && remainingCm <= WALL_BACK_TOL_CM &&  // còn thiếu không quá 2 cm,
        t - lastProgressMs >= WALL_STALL_MS) {  // và đã đứng yên 0,25 giây (đụng tường)
      Brain.Screen.setCursor(5, 1);           // Dòng 5
      Brain.Screen.print("BACK OK %.1fcm short    ", remainingCm);  // Báo: lùi ổn, hụt chút xíu
      break;                                  // Thoát
    }
    commonRamp = fmin(maxPct, commonRamp + DRIVE_ACCEL_STEP);  // Tăng tốc từ từ
    double scale = maxPct > 0.0 ? commonRamp / maxPct : 0.0;  // Tỉ lệ đang đạt
    currentLeft = dir * leftPct * scale;      // Sức trái (có chiều)
    currentRight = dir * rightPct * scale;    // Sức phải (có chiều)
    setDrive(currentLeft, currentRight);      // Ra lệnh
    waitMs(LOOP_MS);                          // Chờ
    t += LOOP_MS;                             // Cộng giờ
  }
  if (t >= timeoutMs) {                       // Hết giờ?
    requestAbort(ABORT_DRIVE_TIMEOUT);        // Báo lỗi đi quá lâu
  }
  if (autoAborted) {                          // Nếu bị dừng, ghi nhật ký lỗi:
    abortDetail = DETAIL_RAW;                 // loại lỗi: đi xe
    diagTargetCm = cm;                        // cần đi bao nhiêu
    diagTravelCm = wheelPos() / degPerMM() / 10.0;  // đã đi bao nhiêu
    diagLeftDeg = Left.position(degrees);     // độ bánh trái
    diagRightDeg = Right.position(degrees);   // độ bánh phải
    diagElapsedMs = t;                        // mất bao lâu
    diagLimitMs = timeoutMs;                  // giới hạn
    diagNoProgressMs = t - lastProgressMs;    // đứng yên bao lâu
  }
  if (stopAtEnd || autoAborted) {             // Cần dừng?
    stopDrive();                              // Phanh
    waitMs(restMs);                           // Nghỉ
  }
  targetHeading = heading();                  // Nhận hướng hiện tại làm chuẩn
}


// ==========================================================================
//  PHẦN 15  ★★★  VỪA LÙI VỪA BẮN, ĐẶT LẠI CON QUAY, DỪNG KHẨN CẤP
// --------------------------------------------------------------------------
// Robot không dừng lại để bắn: nó bắt đầu lùi, lùi được 0,25 giây thì thả dây, thả xong
// lùi thêm chút rồi mới dừng. Vừa đi vừa bắn nên đỡ tốn thời gian.
// THỬ ĐỔI: SHOT_PREROLL_MS: GIẢM còn 0 -> Thả dây ngay khi vừa bắt đầu lùi
// CẨN THẬN: Sau lưng robot không được có tay hoặc đồ vật.
// ==========================================================================
bool shotReady() {                            // Máy bắn có rảnh không?
  return shotPhase == SH_IDLE;                // Trả lời đúng/sai
}

void startShot() {                            // Bắt đầu một phát
  shoot.setVelocity(100.0, percent);          // Tốc độ tối đa
  shoot.spin(reverse);                        // Quay ngược = thả dây
  shotPhase = SH_RELEASE;                     // Giai đoạn thả
  phaseStartMs = (int)Brain.Timer.time(msec);  // Ghi giờ
}

void backAndShoot(double leftPct, double rightPct,  // Lùi và bắn cùng lúc
                  // afterMs = lùi thêm bao lâu sau khi thả
                  int afterMs = BACK_AFTER_SHOT_MS, double initialLeft = 0.0,
                  double initialRight = 0.0) {  // initial... = tốc độ đang chạy sẵn (để không giật)
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  autoStatus("BACK + SHOOT");                 // In: đang lùi và bắn
  double currentLeft = initialLeft, currentRight = initialRight;  // Sức bắt đầu
  int t = 0;                                  // Đồng hồ đếm
  int firedAt = -1, releasedAt = -1;          // Chưa bắn, chưa thả
  const int limitMs = SHOT_READY_TIMEOUT_MS + RELEASE_MSEC + afterMs;  // Giờ tối đa
  while (t < limitMs && !abortNow()) {        // Chưa hết giờ, chưa bị dừng
    // Tăng dần sức LÙI trái (số âm)
    currentLeft += clampd(-leftPct - currentLeft, DRIVE_ACCEL_STEP);
    currentRight += clampd(-rightPct - currentRight, DRIVE_ACCEL_STEP);  // Tăng dần sức LÙI phải
    setDrive(currentLeft, currentRight);      // Ra lệnh
    // Chưa bắn, đã lùi đủ 0,25 giây, máy sẵn sàng?
    if (firedAt < 0 && t >= SHOT_PREROLL_MS && shotReady()) {
      startShot();                            // BẮN!
      firedAt = t;                            // Ghi giờ bắn
    }
    if (firedAt >= 0 && shotPhase != SH_RELEASE && releasedAt < 0) {  // Đã bắn và dây đã thả xong?
      releasedAt = t;                         // Ghi giờ thả xong
    }
    if (releasedAt >= 0 && t - releasedAt >= afterMs) {  // Lùi thêm đủ rồi?
      break;                                  // Thoát
    }
    waitMs(LOOP_MS);                          // Chờ
    t += LOOP_MS;                             // Cộng giờ
  }
  if (!autoAborted && (firedAt < 0 || releasedAt < 0)) {  // Không bắn được?
    requestAbort(ABORT_SHOT_TIMEOUT);         // Báo lỗi bắn quá lâu
  }
  if (autoAborted) {                          // Nếu bị dừng, ghi nhật ký lỗi:
    abortDetail = DETAIL_SHOT;                // loại lỗi: bắn
    diagElapsedMs = t;                        // mất bao lâu
    diagLimitMs = limitMs;                    // giới hạn
    diagFiredAt = firedAt;                    // bắn lúc nào
    diagReleasedAt = releasedAt;              // thả lúc nào
    diagShotPhase = (int)shotPhase;           // đang ở giai đoạn nào
  }
  stopDrive();                                // Phanh
  targetHeading = heading();                  // Nhận hướng mới
}

void reverseApproachAndShoot(double cm, int extraMs, double biasLeft,  // Đi lùi tới chỗ bắn rồi bắn
                             double biasRight) {  // (cm: lùi bao xa, extraMs: lùi thêm theo giờ)
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  // Lùi theo cm, chưa dừng ở cuối
  rawMoveCm(-fabs(cm), biasLeft, biasRight, QUICK_REST_MS, false, true);
  if (autoAborted) {                          // Bị dừng?
    stopDrive();                              // Phanh
    return;                                   // Thoát
  }
  if (extraMs > 0) {                          // Có lùi thêm theo giờ?
    setDrive(-biasLeft, -biasRight);          // Tiếp tục lùi
    pauseMs(extraMs);                         // trong extraMs
  }
  if (!autoAborted) {                         // Chưa bị dừng thì
    backAndShoot(SHOT_BACK_LEFT, SHOT_BACK_RIGHT, BACK_AFTER_SHOT_MS,  // vừa lùi vừa bắn
                 -biasLeft, -biasRight);      // (giữ đúng tốc độ đang chạy)
  } else {
    stopDrive();                              // Ngược lại: phanh
  }
}

void resetCalibrateGyro() {                   // Đặt lại con quay sau khi quay
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  autoStatus("RESET GYRO");                   // In: đang đặt lại
  stopDrive();                                // Đứng yên
  if (RECAL_FULL_GYRO) {                      // Có chỉnh lại từ đầu không? (đang tắt)
    BrainInertial.calibrate();                // Chỉnh con quay
    int guard = 0;                            // Đếm
    while (BrainInertial.isCalibrating() && guard < 200 && !abortNow()) {  // Chờ chỉnh xong
      waitMs(50);                             // Chờ 0,05 giây
      guard++;                                // Đếm
    }
  }
  zeroHeading();                              // Hướng = 0
  Left.setPosition(0.0, degrees);             // Bánh trái = 0
  Right.setPosition(0.0, degrees);            // Bánh phải = 0
}

void turnLeftDeg(double d) {                  // Quay trái d độ rồi đặt lại hướng
  if (autoAborted) {                          // Bị dừng?
    return;                                   // Thoát
  }
  turnLeft(d);                                // Quay trái
  if (RECAL_AFTER_TURN) {                     // Có đặt lại không?
    resetCalibrateGyro();                     // Đặt lại
  }
}

void abortEverything() {                      // DỪNG TẤT CẢ
  Left.stop(brake);                           // Phanh trái
  Right.stop(brake);                          // Phanh phải
  intake.stop();                              // Tắt intake
  shoot.stop(hold);                           // Giữ máy bắn
  shotPhase = SH_IDLE;                        // Máy bắn rảnh
  arm.stop(hold);                             // Giữ tay L4
}


// ==========================================================================
//  PHẦN 16  ★  P1: ĐẶT TÚI VÀNG ĐẦU TIÊN LÊN L4
// --------------------------------------------------------------------------
// Kịch bản bắt đầu! P1: túi vàng mang sẵn nằm trong lồng L4; quay intake 1 giây; vừa đi
// vừa quay ngược intake để đẩy túi đỏ cản đường; lùi lại; quay trái; ép vào cột; nâng
// tay đặt túi.
// THỬ ĐỔI: P1_TURN_LEFT_DEG 28: TĂNG lên 35 -> Robot quay trái nhiều hơn, có thể lệch
//          cột
// THỬ ĐỔI: P1_FWD1_CM 19: Robot chưa tới túi đỏ -> TĂNG số này
// CẨN THẬN: Đặt robot đúng vị trí xuất phát, lệch 1-2 cm là trượt cột.
// ==========================================================================
const int P1_INTAKE_START_MS = 1000;          // Lúc bắt đầu, quay intake xuôi trong 1 giây
const double P1_FWD1_CM = 19.0;               // Đi đẩy túi: 19 cm
const double P1_BACK1_CM = 18.0;              // Lùi lại: 18 cm
const double P1_MOVE_LEFT = 90.0;             // Sức bánh trái ở P1
const double P1_MOVE_RIGHT = P1_MOVE_LEFT;    // Phải bằng trái
const int P1_DELAY_MS = 300;                  // Nghỉ 0,3 giây
const double P1_TURN_LEFT_DEG = 28.0;         // Quay trái 28 độ
const double P1_FWD2_CM = 4.0;                // Tiến thêm 4 cm tới cột
const int P1_PUSH_MS = 1000;                  // Ép vào cột 1 giây
const int P1_SETTLE_MS = 100;                 // Chờ 0,1 giây cho túi rơi

void phase1_PushL4First() {                   // Kịch bản P1
  if (abortNow()) {                           // Bị dừng?
    return;                                   // Thoát
  }
  stopDrive();                                // Đảm bảo xe đứng yên
  stepPause("P1.1 intake forward", 0);        // Bước P1.1
  intakeOn();                                 // Intake hút vào
  pauseMs(P1_INTAKE_START_MS);                // Chờ 1 giây
  if (abortNow()) {                           // Bị dừng?
    return;                                   // Thoát
  }
  stepPause("P1.2 fwd + intake rev", 0);      // Bước P1.2
  intake.setVelocity(100.0, percent);         // Tốc độ tối đa
  intake.spin(reverse);                       // Intake quay NGƯỢC (đẩy túi ra)
  rawMoveCm(P1_FWD1_CM, P1_MOVE_LEFT, P1_MOVE_RIGHT, 0);  // Đi tới 19 cm
  if (abortNow()) {                           // Bị dừng?
    return;                                   // Thoát
  }
  stepPause("P1.3 delay 300ms", P1_DELAY_MS);  // Bước P1.3: chờ
  if (abortNow()) {                           // Bị dừng?
    return;                                   // Thoát
  }
  stepPause("P1.4 back + intake fwd", 0);     // Bước P1.4
  intakeOn();                                 // Intake hút trở lại
  rawMoveCm(-P1_BACK1_CM, P1_MOVE_LEFT, P1_MOVE_RIGHT, 0);  // Lùi 18 cm (dấu trừ = lùi)
  if (abortNow()) {                           // Bị dừng?
    return;                                   // Thoát
  }
  stepPause("P1.5 turn left", 0);             // Bước P1.5
  turnLeftDeg(P1_TURN_LEFT_DEG);              // Quay trái 28 độ
  if (abortNow()) {                           // Bị dừng?
    return;                                   // Thoát
  }
  stepPause("P1.6 speed slow", 0);            // Bước P1.6
  driveSpeedNow = SPEED_SLOW;                 // Đi chậm cho chính xác
  stepPause("P1.7 fwd + push L4", 0);         // Bước P1.7
  goFwd(P1_FWD2_CM);                          // Tiến 4 cm
  fwdTime(P1_PUSH_MS);                        // Ép sát cột 1 giây
  stepPause("P1.8 arm up (L4 #1)", 0);        // Bước P1.8
  armUp(ARM_UP_POS, ARM_UP_SPEED_L4_1);       // NÂNG tay đặt túi vàng 1
  stepPause("P1.9 settle", P1_SETTLE_MS);     // Chờ túi rơi
  stepPause("P1.10 speed normal", 0);         // Bước P1.10
  driveSpeedNow = DRIVE_MAX_SPEED;            // Trả lại tốc độ nhanh
}


// ==========================================================================
//  PHẦN 17  ★★  P2 VÀ P3: THÊM HAI TÚI VÀNG
// --------------------------------------------------------------------------
// P2 và P3 giống nhau: hạ tay, lùi, quay phải tới túi vàng, ăn túi, lùi, quay trái về
// cột, ép vào, nâng tay. P3 xong thì tay GIỮ NÂNG để được bắn ở P6, P7.
// THỬ ĐỔI: P2_FWD_CM 16: Intake chưa chạm túi -> TĂNG số này
// THỬ ĐỔI: P3_TURN_LEFT_DEG 53: Lệch phải cột -> Chỉnh từng 1-2 độ
// CẨN THẬN: Đổi góc quay đi thì nhớ xem lại góc quay về.
// ==========================================================================
const int L4_PICKUP_REST_MS = 60;             // Nghỉ ngắn 0,06 giây giữa các bước
const double P2_BACK1_CM = 10.0;              // P2: lùi 10 cm
const double P2_TURN_RIGHT_DEG = 18.0;        // P2: quay phải 18 độ
const double P2_FWD_CM = 16.0;                // P2: tiến 16 cm ăn túi
const int P2_INTAKE_WAIT_MS = 300;            // Chờ intake hút 0,3 giây
const double P2_BACK2_CM = 16.0;              // Lùi 16 cm
const double P2_TURN_LEFT_DEG = 20.0;         // Quay trái 20 độ
const int P2_FWD_TIMED_MS = 800;              // Ép vào cột 0,8 giây
const int P2_ARM_SETTLE_MS = 100;             // Chờ sau khi nâng

void phase2_TakeL4Second() {                  // Kịch bản P2
  stepPause("P2.1 arm down", 0);              // Bước P2.1
  armDown();                                  // Hạ tay
  stepPause("P2.2 back", 0);                  // Bước P2.2
  rawMoveCm(-P2_BACK1_CM, PICKUP_LEFT, PICKUP_RIGHT, L4_PICKUP_REST_MS);  // Lùi 10 cm
  stepPause("P2.3 turn right", 0);            // Bước P2.3
  turnRight(P2_TURN_RIGHT_DEG);               // Quay phải 18 độ
  stepPause("P2.4 intake on", 0);             // Bước P2.4
  intakeOn();                                 // Bật intake
  stepPause("P2.5 fwd", 0);                   // Bước P2.5
  rawMoveCm(P2_FWD_CM, PICKUP_LEFT, PICKUP_RIGHT, L4_PICKUP_REST_MS);  // Tiến 16 cm ăn túi vàng
  stepPause("P2.6 intake wait", P2_INTAKE_WAIT_MS);  // Chờ túi vào
  stepPause("P2.7 back", 0);                  // Bước P2.7
  rawMoveCm(-P2_BACK2_CM, PICKUP_LEFT, PICKUP_RIGHT, L4_PICKUP_REST_MS);  // Lùi 16 cm
  stepPause("P2.8 turn left", 0);             // Bước P2.8
  turnLeft(P2_TURN_LEFT_DEG);                 // Quay trái 20 độ
  stepPause("P2.10 push L4", 0);              // Bước P2.10
  moveTimed(P2_FWD_TIMED_MS, L4_PUSH_LEFT, L4_PUSH_RIGHT, false);  // Ép vào cột (đi theo giờ)
  stepPause("P2.11 arm up (L4 #2)", 0);       // Bước P2.11
  armUp(ARM_UP2_POS, ARM_UP_SPEED_L4_2);      // NÂNG tay đặt túi vàng 2
  stepPause("P2.12 settle", P2_ARM_SETTLE_MS);  // Chờ túi rơi
}

const double P3_BACK1_CM = 10.0;              // P3: lùi 10 cm
const double P3_TURN_RIGHT_DEG = 50.0;        // P3: quay phải 50 độ
const double P3_FWD_CM = 15.0;                // P3: tiến 15 cm
const int P3_INTAKE_WAIT_MS = 300;            // Chờ hút 0,3 giây
const double P3_BACK2_CM = 16.0;              // Lùi 16 cm
const double P3_TURN_LEFT_DEG = 53.0;         // Quay trái 53 độ
const int P3_FWD_TIMED_MS = 1100;             // Ép vào cột 1,1 giây
const int P3_ARM_SETTLE_MS = 100;             // Chờ sau khi nâng
const double P3_BACK3_CM = 6.0;               // Lùi 6 cm sau khi đặt xong

void phase3_TakeL4Third() {                   // Kịch bản P3
  stepPause("P3.1 arm down", 0);              // Bước P3.1
  armDown();                                  // Hạ tay
  stepPause("P3.2 back", 0);                  // Bước P3.2
  rawMoveCm(-P3_BACK1_CM, PICKUP_LEFT, PICKUP_RIGHT, L4_PICKUP_REST_MS);  // Lùi 10 cm
  stepPause("P3.3 turn right", 0);            // Bước P3.3
  turnRight(P3_TURN_RIGHT_DEG);               // Quay phải 50 độ
  stepPause("P3.4 intake on", 0);             // Bước P3.4
  intakeOn();                                 // Bật intake
  stepPause("P3.5 fwd", 0);                   // Bước P3.5
  rawMoveCm(P3_FWD_CM, PICKUP_LEFT, PICKUP_RIGHT, L4_PICKUP_REST_MS);  // Tiến 15 cm ăn túi vàng
  stepPause("P3.6 intake wait", P3_INTAKE_WAIT_MS);  // Chờ túi vào
  stepPause("P3.7 back", 0);                  // Bước P3.7
  rawMoveCm(-P3_BACK2_CM, PICKUP_LEFT, PICKUP_RIGHT, L4_PICKUP_REST_MS);  // Lùi 16 cm
  stepPause("P3.9 turn left", 0);             // Bước P3.9
  turnLeft(P3_TURN_LEFT_DEG);                 // Quay trái 53 độ
  stepPause("P3.10 push L4", 0);              // Bước P3.10
  moveTimed(P3_FWD_TIMED_MS, L4_PUSH_LEFT, L4_PUSH_RIGHT, false);  // Ép vào cột
  stepPause("P3.11 arm up (L4 #3)", 0);       // Bước P3.11
  armUp(ARM_UP2_POS, ARM_UP_SPEED_L4_3);      // NÂNG tay đặt túi vàng 3
  stepPause("P3.12 settle", P3_ARM_SETTLE_MS);  // Chờ túi rơi
  stepPause("P3.13 back (arm stays up)", 0);  // Bước P3.13
  rawMoveCm(-P3_BACK3_CM, PICKUP_LEFT, PICKUP_RIGHT, L4_PICKUP_REST_MS);  // Lùi 6 cm, tay vẫn nâng
}


// ==========================================================================
//  PHẦN 18  ★★  P4 VÀ P5: RỜI CỘT, ĂN TÚI, ÉP THẲNG VÀO TƯỜNG
// --------------------------------------------------------------------------
// P4 lùi theo đường cong rời cột rồi đi ăn túi. P5 đi tới đi lui để áp sát tường, giúp
// robot tự thẳng lại trước khi bắn.
// THỬ ĐỔI: P4_BACK_RIGHT 30: TĂNG lên 100 -> Lùi thẳng thay vì lùi cong
// CẨN THẬN: Bước cuối P5 cố ý KHÔNG dừng, để nối liền sang bắn.
// ==========================================================================
const double P4_BACK_CM = 13.0;               // Lùi cong 13 cm
const double P4_BACK_LEFT = 100.0;            // Bánh trái lùi mạnh
const double P4_BACK_RIGHT = 30.0;            // Bánh phải lùi yếu (nên đi cong)
const int P4_FWD_MS = 400;                    // Tiến 0,4 giây
const double P4_TURN_LEFT_DEG = 58.0;         // Quay trái 58 độ
const int P4_STRAIGHT_MS = 1000;              // Đi ăn túi 1 giây

void phase4_LeaveL4AndEatBag1() {             // Kịch bản P4
  stepPause("P4.1 back (curve)", 0);          // Bước P4.1
  rawMoveCm(-P4_BACK_CM, P4_BACK_LEFT, P4_BACK_RIGHT, QUICK_REST_MS);  // Lùi cong
  stepPause("P4.2 intake on", 0);             // Bước P4.2
  intakeOn();                                 // Bật intake
  stepPause("P4.3 speed fast", 0);            // Bước P4.3
  driveSpeedNow = SPEED_FAST;                 // Chuyển sang đi nhanh
  stepPause("P4.4 fwd timed", 0);             // Bước P4.4
  moveTimed(P4_FWD_MS, P4_BIAS_LEFT, P4_BIAS_RIGHT, false, QUICK_REST_MS);  // Tiến 0,4 giây
  stepPause("P4.5 turn left", 0);             // Bước P4.5
  turnLeft(P4_TURN_LEFT_DEG);                 // Quay trái 58 độ
  stepPause("P4.6 wall bias (eat bags)", 0);  // Bước P4.6
  moveTimed(P4_STRAIGHT_MS, P4_BIAS_LEFT, P4_BIAS_RIGHT, false,  // Đi ăn túi 1 giây
            QUICK_REST_MS);
}

const int P5_INTAKE_MS = 1000;                // Ăn túi 1 giây
const int P5_BACK1_MS = 1000;                 // Lùi lần 1: 1 giây
const double P5_BACK1_LEFT = 80.0;            // Sức trái
const double P5_BACK1_RIGHT = P5_BACK1_LEFT;  // Sức phải
const int P5_DELAY_MS = 200;                  // Chờ 0,2 giây
const int P5_FWD_MS = 900;                    // Tiến cong 0,9 giây
const double P5_FWD_LEFT = 100.0;             // Trái mạnh
const double P5_FWD_RIGHT = 60.0;             // Phải yếu hơn
const int P5_BACK2_MS = 800;                  // Lùi lần 2: 0,8 giây
const double P5_BACK2_LEFT = 100.0;           // Sức trái
const double P5_BACK2_RIGHT = P5_BACK2_LEFT;  // Sức phải
const int P5_BACK3_MS = 1000;                 // Lùi lần 3: 1 giây
const double P5_BACK3_LEFT = 100.0;           // Trái mạnh
const double P5_BACK3_RIGHT = 60.0;           // Phải yếu hơn (lùi cong)

void phase5_IntakeAndSquareUp() {             // Kịch bản P5
  stepPause("P5.1 intake bags", 0);           // Bước P5.1
  intakeOn();                                 // Bật intake
  pauseMs(P5_INTAKE_MS);                      // Đứng ăn túi 1 giây
  stepPause("P5.2 back", 0);                  // Bước P5.2
  moveTimed(P5_BACK1_MS, -P5_BACK1_LEFT, -P5_BACK1_RIGHT, false,  // Lùi (số âm = lùi)
            QUICK_REST_MS);
  stepPause("P5.3 delay", P5_DELAY_MS);       // Bước P5.3: chờ
  stepPause("P5.4 fwd (curve right)", 0);     // Bước P5.4
  moveTimed(P5_FWD_MS, P5_FWD_LEFT, P5_FWD_RIGHT, false, QUICK_REST_MS);  // Tiến cong sang phải
  stepPause("P5.5 back", 0);                  // Bước P5.5
  moveTimed(P5_BACK2_MS, -P5_BACK2_LEFT, -P5_BACK2_RIGHT, false,  // Lùi thẳng
            QUICK_REST_MS);
  stepPause("P5.6 back (curve)", 0);          // Bước P5.6
  moveTimed(P5_BACK3_MS, -P5_BACK3_LEFT, -P5_BACK3_RIGHT, false,  // Lùi cong ép vào tường,
            QUICK_REST_MS, false);            // false cuối = KHÔNG dừng
}


// ==========================================================================
//  PHẦN 19  ★★  P6 VÀ P7: BẮN TÚI LÊN L3
// --------------------------------------------------------------------------
// P6 bắn hai phát đầu. P7 lặp đi lặp lại: tiến lên vùng nạp 56 cm, lùi 55 cm vừa lùi
// vừa bắn. Lặp mãi cho tới khi hết giờ thi hoặc bấm F Down.
// THỬ ĐỔI: SPAM_FWD_CM 56: Robot chưa tới vùng nạp -> TĂNG số này
// THỬ ĐỔI: SPAM_MAX_CYCLES 0: Đổi thành 3 -> Chỉ bắn 3 vòng rồi dừng (tốt khi tập)
// CẨN THẬN: SPAM_MAX_CYCLES = 0 và AUTO_TIME_LIMIT_MS = 0 nghĩa là KHÔNG tự dừng. Khi
//           tập, hãy đứng sẵn để bấm F Down.
// ==========================================================================
const int P6_AFTER_SHOT_MS = 100;             // Lùi thêm 0,1 giây sau phát
const int P6_POST_SHOT_MS = 0;                // Nghỉ sau phát: 0 (không nghỉ)
double P6_FWD_CM = 40.0;                      // Tiến lên 40 cm lấy túi
const int P6_WAIT1_MS = 100;                  // Chờ 0,1 giây
const double P6_BACK_CM = 35.0;               // Lùi 35 cm để bắn phát 2
const int P6_WAIT2_MS = 100;                  // Lùi thêm 0,1 giây

void phase6_FirstTwoShots() {                 // Kịch bản P6
  stepPause("P6.1 back + SHOOT #1", 0);       // Bước P6.1
  backAndShoot(SHOT_BACK_LEFT, SHOT_BACK_RIGHT, P6_AFTER_SHOT_MS,  // Bắn phát 1
               -P5_BACK3_LEFT, -P5_BACK3_RIGHT);  // (nối tiếp tốc độ lùi của P5)
  stepPause("P6.2 intake on", 0);             // Bước P6.2
  intakeOn();                                 // Bật intake
  pauseMs(P6_POST_SHOT_MS);                   // Nghỉ
  stepPause("P6.3 fwd", 0);                   // Bước P6.3
  rawMoveCm(P6_FWD_CM, P6_BIAS_LEFT, P6_BIAS_RIGHT, QUICK_REST_MS);  // Tiến 40 cm
  pauseMs(P6_WAIT1_MS);                       // Chờ
  stepPause("P6.4 continuous back+SHOT2", 0);  // Bước P6.4
  reverseApproachAndShoot(P6_BACK_CM, P6_WAIT2_MS, P6_BIAS_LEFT,  // Lùi và bắn phát 2
                          P6_BIAS_RIGHT);
  stepPause("P6.6 intake on", 0);             // Bước P6.6
  intakeOn();                                 // Bật intake
  pauseMs(P6_POST_SHOT_MS);                   // Nghỉ
}

const int POST_SHOT_DELAY_MS = 0;             // Nghỉ sau mỗi phát: 0
const double SPAM_FWD_CM = 56.0;              // Mỗi vòng tiến 56 cm
const int SPAM_FWD_EXTRA_MS = 200;            // Rồi đi thêm 0,2 giây cho sát
const int SPAM_DELAY_MS = 80;                 // Chờ 0,08 giây để nạp túi
const double SPAM_BACK_CM = 55.0;             // Lùi 55 cm
const int SPAM_BACK_EXTRA_MS = 300;           // Rồi lùi thêm 0,3 giây
const int SPAM_MAX_CYCLES = 0;                // Số vòng tối đa (0 = không giới hạn)
const int AUTO_TIME_LIMIT_MS = 0;             // Thời gian tối đa (0 = không giới hạn)

void phase7_SpamLoop() {                      // Kịch bản P7: lặp bắn
  int cycle = 0;                              // Đếm số vòng
  while (!autoAborted) {                      // Lặp khi chưa bị dừng
    if (AUTO_TIME_LIMIT_MS > 0 &&             // Có đặt giới hạn giờ
        (int)Brain.Timer.time(msec) - autoStartMs >= AUTO_TIME_LIMIT_MS) {  // và đã hết giờ?
      break;                                  // Thoát
    }
    if (SPAM_MAX_CYCLES > 0 && cycle >= SPAM_MAX_CYCLES) {  // Có đặt giới hạn vòng và đã đủ?
      break;                                  // Thoát
    }
    cycle++;                                  // Vòng mới
    char stepLabel[28];                       // Ô chữ chứa tên bước
    // Viết tên: vòng mấy, tiến
    snprintf(stepLabel, sizeof(stepLabel), "S%d fwd 56cm+200ms", cycle);
    stepPause(stepLabel, 0);                  // In tên bước
    rawMoveCm(SPAM_FWD_CM, SPAM_BIAS_LEFT, SPAM_BIAS_RIGHT, QUICK_REST_MS,  // Tiến 56 cm, chưa dừng
              false);
    if (!autoAborted) {                       // Chưa bị dừng thì
      setDrive(SPAM_BIAS_LEFT, SPAM_BIAS_RIGHT);  // chạy thêm
      pauseMs(SPAM_FWD_EXTRA_MS);             // 0,2 giây
      stopDrive();                            // rồi phanh
    }
    pauseMs(SPAM_DELAY_MS);                   // Chờ Loader nạp túi
    snprintf(stepLabel, sizeof(stepLabel), "S%d back %.0fcm+%dms", cycle,  // Viết tên bước lùi
             SPAM_BACK_CM, SPAM_BACK_EXTRA_MS);
    stepPause(stepLabel, 0);                  // In tên bước
    // Lùi 55 cm, lùi thêm, vừa lùi vừa BẮN
    reverseApproachAndShoot(SPAM_BACK_CM, SPAM_BACK_EXTRA_MS, SPAM_BIAS_LEFT,
                            SPAM_BIAS_RIGHT);
    pauseMs(POST_SHOT_DELAY_MS);              // Nghỉ sau phát
  }
}


// ==========================================================================
//  PHẦN 20  ★  BÁO LỖI, CHẠY KỊCH BẢN VÀ MAIN
// --------------------------------------------------------------------------
// main là chỗ bắt đầu: chuẩn bị, tự kiểm tra, đèn xanh, chờ em CHẠM đèn, rồi chạy
// autoRoutine gọi lần lượt P1 đến P7. Nếu lỗi, màn hình cho biết lỗi gì ở bước nào.
// THỬ ĐỔI: Trong autoRoutine: Thêm // trước dòng gọi phase4, phase5, phase6, phase7 ->
//          Robot chỉ chạy P1-P3 để tập riêng
// CẨN THẬN: Chạy xong đèn nháy mãi (tím = xong, đỏ = bị dừng). Muốn chạy lại phải Run
//           lại chương trình.
// ==========================================================================
void showAbortDetails() {                     // Hiện lỗi lên màn hình
  Brain.Screen.clearScreen();                 // Xóa màn hình
  Brain.Screen.setCursor(1, 1);               // Dòng 1
  if (abortReason == ABORT_DRIVE_TIMEOUT) {   // Lỗi đi quá lâu?
    Brain.Screen.print("DRIVE TIMEOUT");      // In DRIVE TIMEOUT
  } else if (abortReason == ABORT_SHOT_TIMEOUT) {  // Lỗi bắn quá lâu?
    Brain.Screen.print("SHOT TIMEOUT");       // In SHOT TIMEOUT
  } else if (abortReason == ABORT_FDOWN) {    // Bấm F Down?
    Brain.Screen.print("ABORT: FDown");       // In ABORT: FDown
  } else {
    Brain.Screen.print("AUTO ABORTED");       // Lý do khác
  }
  Brain.Screen.setCursor(2, 1);               // Dòng 2
  Brain.Screen.print("%.20s", currentStep);   // In tên bước bị lỗi
  if (abortDetail == DETAIL_RAW) {            // Lỗi khi đi xe:
    Brain.Screen.setCursor(3, 1);             // Dòng 3
    Brain.Screen.print("%+.1f/%+.1f cm", diagTravelCm, diagTargetCm);  // đã đi / cần đi
    Brain.Screen.setCursor(4, 1);             // Dòng 4
    Brain.Screen.print("L%.0f R%.0f deg", diagLeftDeg, diagRightDeg);  // độ bánh trái, phải
    Brain.Screen.setCursor(5, 1);             // Dòng 5
    Brain.Screen.print("%d/%dms", diagElapsedMs, diagLimitMs);  // thời gian / giới hạn
    Brain.Screen.setCursor(6, 1);             // Dòng 6
    Brain.Screen.print("No prog %dms", diagNoProgressMs);  // đứng yên bao lâu (kẹt?)
  } else if (abortDetail == DETAIL_SHOT) {    // Lỗi khi bắn:
    Brain.Screen.setCursor(3, 1);             // Dòng 3
    Brain.Screen.print("%d/%dms", diagElapsedMs, diagLimitMs);  // thời gian / giới hạn
    Brain.Screen.setCursor(4, 1);             // Dòng 4
    Brain.Screen.print("Fire at %dms", diagFiredAt);  // bắn lúc nào
    Brain.Screen.setCursor(5, 1);             // Dòng 5
    Brain.Screen.print("Rel at %dms", diagReleasedAt);  // thả lúc nào
    Brain.Screen.setCursor(6, 1);             // Dòng 6
    Brain.Screen.print("Shot state %d", diagShotPhase);  // giai đoạn bắn
  }
}

void autoRoutine() {                          // Chạy toàn bộ Auto
  autoRunning = true;                         // Đang chạy
  autoAborted = false;                        // Chưa bị dừng
  abortReason = ABORT_NONE;                   // Xóa lý do cũ
  abortDetail = DETAIL_NONE;                  // Xóa lỗi cũ
  snprintf(currentStep, sizeof(currentStep), "START");  // Tên bước: START
  autoStartMs = (int)Brain.Timer.time(msec);  // Ghi giờ bắt đầu
  TouchLED10.setColor(red);                   // Đèn đỏ = đang chạy
  Brain.Screen.clearScreen();                 // Xóa màn hình
  logRow = 2;                                 // Ghi từ dòng 2
  stepNo = 0;                                 // Đếm bước từ 0
  zeroHeading();                              // Hướng hiện tại = 0 độ
  driveSpeedNow = DRIVE_MAX_SPEED;            // Tốc độ nhanh
  phase1_PushL4First();                       // P1: túi vàng 1
  if (!abortNow()) {                          // Chưa bị dừng thì
    phase2_TakeL4Second();                    // P2: túi vàng 2
  }
  if (!abortNow()) {                          // Chưa bị dừng thì
    phase3_TakeL4Third();                     // P3: túi vàng 3
  }
  if (!abortNow()) {                          // Chưa bị dừng thì
    phase4_LeaveL4AndEatBag1();               // P4: rời cột, ăn túi
  }
  if (!abortNow()) {                          // Chưa bị dừng thì
    phase5_IntakeAndSquareUp();               // P5: ép thẳng vào tường
  }
  if (!abortNow()) {                          // Chưa bị dừng thì
    phase6_FirstTwoShots();                   // P6: bắn 2 phát
  }
  if (!abortNow()) {                          // Chưa bị dừng thì
    phase7_SpamLoop();                        // P7: lặp bắn
  }
  intake.stop();                              // Tắt intake
  if (autoAborted) {                          // Bị dừng giữa chừng?
    abortEverything();                        // Dừng tất cả
  } else {
    finishShooter();                          // Xong bình thường: để máy bắn làm nốt
  }
  autoRunning = false;                        // Hết chạy
  if (autoAborted) {                          // Bị dừng thì
    showAbortDetails();                       // hiện lỗi
  } else {
    Brain.Screen.setCursor(6, 1);             // Dòng 6
    Brain.Screen.print("END hdg %.1f tgt %.1f     ", heading(),  // In hướng cuối và hướng cần
                       targetHeading);
    Brain.Screen.setCursor(1, 1);             // Dòng 1
    Brain.Screen.print("TEST END - stopped. Restart.");  // Đã xong, chạy lại chương trình nếu muốn
  }
  bool on = true;                             // Đèn đang sáng?
  while (true) {                              // Lặp mãi
    TouchLED10.setColor(on ? (autoAborted ? red : purple) : black);  // Đỏ nếu bị dừng, tím nếu xong
    on = !on;                                 // Lật
    wait(300, msec);                          // Chờ 0,3 giây
  }
}

int main() {                                  // CHƯƠNG TRÌNH BẮT ĐẦU TỪ ĐÂY
  vexcodeInit();                              // Chuẩn bị máy
  TouchLED10.setColor(purple);                // Đèn tím
  initDrive();                                // Chuẩn bị bánh
  batteryWarn(purple);                        // Kiểm tra pin
  startupUntilReady();                        // Tự kiểm tra cho tới khi đạt
  Brain.Screen.setCursor(7, 1);               // Dòng 7
  Brain.Screen.print("Touch the LED to START ");  // Viết: chạm đèn để bắt đầu
  int lastBatteryCheckMs = (int)Brain.Timer.time(msec);  // Ghi giờ nhắc pin
  while (!TouchLED10.pressing()) {            // Chờ tới khi em chạm đèn
    if ((int)Brain.Timer.time(msec) - lastBatteryCheckMs >=  // Đủ 10 giây?
        BATTERY_REPEAT_MS) {
      lastBatteryCheckMs = (int)Brain.Timer.time(msec);  // Ghi giờ mới
      batteryWarn(green);                     // Nhắc pin nếu yếu
    }
    wait(20, msec);                           // Nghỉ ngắn
  }
  while (TouchLED10.pressing()) {             // Chờ em NHẤC tay ra
    wait(20, msec);                           // Nghỉ ngắn
  }
  autoRoutine();                              // CHẠY AUTO!
  return 0;                                   // Kết thúc
}
