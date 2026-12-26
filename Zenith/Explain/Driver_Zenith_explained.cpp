// ==========================================================================
//  ZENITH 8386C - CHƯƠNG TRÌNH LÁI (Driver Control)
//  Mùa giải Level Up 2026-2027.
//  Phần sau dấu // là ghi chú cho người đọc. Robot bỏ qua phần này.
//  ★ dễ   ★★ vừa   ★★★ khó
//
//  MỤC LỤC:
//    Phần  1  ★    Thư viện
//    Phần  2  ★    Tên và cổng của từng bộ phận
//    Phần  3  ★★★  Đoạn VEXcode tự viết (chỉ đọc lướt)
//    Phần  4  ★    Bảng số cài đặt
//    Phần  5  ★★   Những điều robot cần nhớ (biến)
//    Phần  6  ★★   Hàm nhỏ dùng chung
//    Phần  7  ★★   Chuẩn bị khi bật máy
//    Phần  8  ★    Lái xe và lấy túi
//    Phần  9  ★★★  Vòng lặp lái và điều kiện bắn
//    Phần 10  ★★★  Bắn và kéo chun lại
//    Phần 11  ★★   Pin, đèn và màn hình
//    Phần 12  ★★   Nút bấm: intake và tay L4
//    Phần 13  ★    main: nơi chương trình bắt đầu
// ==========================================================================


// ==========================================================================
//  PHẦN 1  ★  THƯ VIỆN
// --------------------------------------------------------------------------
// Thư viện là các lệnh người khác đã viết sẵn. Chương trình phải khai báo thư viện ở đầu
// thì mới dùng được các lệnh đó.
// CẨN THẬN: Không xóa phần này. Xóa đi thì chương trình không chạy được.
// ==========================================================================
#pragma region VEXcode Generated Robot Configuration  // Bắt đầu đoạn cấu hình do VEXcode tạo ra
#include <stdio.h>                            // Lệnh in chữ và số
#include <stdlib.h>                           // Lệnh chung, trong đó có số ngẫu nhiên
#include <stdbool.h>                          // Kiểu đúng / sai: true, false
#include <math.h>                             // Các phép tính. fabs(-5) cho ra 5
#include <string.h>                           // Lệnh xử lý chữ
#include "vex.h"                              // Các lệnh điều khiển robot VEX IQ
using namespace vex;                          // Viết motor thay cho vex::motor
brain Brain;                                  // Brain: bộ điều khiển chính của robot
// waitUntil: chờ tới khi điều kiện đúng (chương trình này không dùng)
#define waitUntil(condition)                                                 \
  do {                                                                       \
    wait(5, msec);                                                           \
  } while (!(condition))
// repeat: lặp lại N lần (chương trình này không dùng)
#define repeat(iterations)                                                   \
  for (int iterator = 0; iterator < iterations; iterator++)

// ==========================================================================
//  PHẦN 2  ★  TÊN VÀ CỔNG CỦA TỪNG BỘ PHẬN
// --------------------------------------------------------------------------
// Mỗi dòng đặt tên cho một bộ phận và ghi bộ phận đó cắm ở cổng nào. Phía sau, chương
// trình chỉ cần gọi tên.
// THỬ ĐỔI: PORT7: Đổi thành số cổng khác mà không đổi dây -> Bánh trái đứng yên, vì lệnh
//          gửi tới cổng khác
// THỬ ĐỔI: true/false sau số cổng: Đổi true thành false -> Motor quay ngược chiều
// CẨN THẬN: Ráp lại robot xong, so từng dây với số cổng ghi ở đây.
// ==========================================================================
inertial BrainInertial = inertial();          // Gyro trong Brain: đo robot đã quay bao nhiêu độ
controller Controller = controller();         // Tay cầm
motor Left = motor(PORT7, true);              // Motor bánh TRÁI. true = đổi chiều quay
motor Right = motor(PORT12, false);           // Motor bánh PHẢI
motor shootMotorA = motor(PORT8, false);      // Motor kéo chun thứ nhất
motor shootMotorB = motor(PORT11, true);      // Motor kéo chun thứ hai, lắp ngược phía nên đổi chiều
// Gộp hai motor kéo chun thành nhóm "shoot", ra lệnh một lần cho cả hai
motor_group shoot = motor_group(shootMotorA, shootMotorB);
motor arm = motor(PORT6, true);               // Motor nâng tay L4
motor intake = motor(PORT1, false);           // Motor quay băng chuyền để lấy túi (intake)
touchled TouchLED10 = touchled(PORT10);       // Đèn báo Touch LED

// ==========================================================================
//  PHẦN 3  ★★★  ĐOẠN VEXCODE TỰ VIẾT (CHỈ ĐỌC LƯỚT)
// --------------------------------------------------------------------------
// VEXcode tự tạo đoạn này khi mở dự án mới. Nó chuẩn bị số ngẫu nhiên, thứ mà chương
// trình lái của đội không dùng tới.
// CẨN THẬN: Để nguyên đoạn này, không sửa.
// ==========================================================================

void initializeRandomSeed() {                 // Chuẩn bị số ngẫu nhiên
  wait(100, msec);                            // Chờ 0,1 giây cho cảm biến sẵn sàng
  double xAxis = BrainInertial.acceleration(xaxis) * 1000;  // Đọc cảm biến gia tốc theo trục X
  double yAxis = BrainInertial.acceleration(yaxis) * 1000;  // Đọc theo trục Y
  double zAxis = BrainInertial.acceleration(zaxis) * 1000;  // Đọc theo trục Z
  int seed = int(xAxis + yAxis + zAxis);      // Cộng ba số lại, dùng làm số khởi đầu
  srand(seed);                                // Đưa số khởi đầu cho bộ tạo số ngẫu nhiên
}

void vexcodeInit() {                          // Hàm chuẩn bị của VEXcode
  initializeRandomSeed();                     // Gọi hàm ở trên
}

bool RemoteControlCodeEnabled = true;         // Biến do VEXcode tạo, chương trình không dùng
#pragma endregion VEXcode Generated Robot Configuration  // Hết đoạn cấu hình do VEXcode tạo ra

// ==========================================================================
//  PHẦN 4  ★  BẢNG SỐ CÀI ĐẶT
// --------------------------------------------------------------------------
// Muốn robot chạy khác đi thì sửa số ở đây. Mỗi số có một cái tên, mọi chỗ dùng tên đó sẽ
// đổi theo. Chữ const nghĩa là số này không thay đổi trong lúc robot chạy. Mỗi dòng dưới
// đây ghi số đó dùng để làm gì.
// THỬ ĐỔI: DEADBAND 15: TĂNG lên 30 -> Phải đẩy cần mạnh hơn robot mới chạy
// THỬ ĐỔI: TURN_FACTOR 0.8: GIẢM còn 0.5 -> Robot quay chậm hơn, dễ ngắm hơn
// THỬ ĐỔI: RIGHT_TRIM 0.8: TĂNG lên 0.9 -> Bánh phải chạy nhanh hơn, robot lệch sang
//          TRÁI
// THỬ ĐỔI: ARM_UP_POS 460: TĂNG lên 500 -> Tay lên cao hơn và có thể đập vào khung
// THỬ ĐỔI: RELEASE_MSEC 900: GIẢM còn 300 -> Nhả chun quá ngắn, túi có thể không bay ra
// THỬ ĐỔI: SHOOT_FRACTION 0.7: TĂNG lên 0.95 -> Tay phải gần tới đỉnh mới bắn được
// CẨN THẬN: Mỗi lần chỉ đổi MỘT số, chạy thử rồi ghi lại kết quả.
// ==========================================================================
const double MAX_SPEED = 100.0;               // Tốc độ cao nhất của motor (%)
const double MAX_TORQUE = 100.0;              // Lực mạnh nhất của motor (%)
// Đẩy cần dưới 15 thì coi như không đẩy, để robot không tự chạy khi thả tay
const double DEADBAND = 15.0;
const double TURN_FACTOR = 0.8;               // Độ nhạy khi quay. Số nhỏ hơn thì quay chậm hơn
const double LEFT_TRIM = 1.0;                 // Bánh trái khi TIẾN: giữ đủ 100%
const double RIGHT_TRIM = 0.8;                // Bánh phải khi TIẾN: giảm còn 80% để robot đi thẳng
const double LEFT_BACK_TRIM = 1.0;            // Bánh trái khi LÙI
const double RIGHT_BACK_TRIM = 0.8;           // Bánh phải khi LÙI. Lùi bị lệch thì chỉnh số này
const int RELOAD_MSEC = 2500;                 // Kéo chun lại trong 2,5 giây sau mỗi lần bắn
const int PULL_MSEC = 5000;                   // Kéo chun trong 5 giây lúc mới bật máy
const int RELEASE_MSEC = 900;                 // Motor quay ngược 0,9 giây để nhả chun (bắn)
const int AFTER_SHOT_MSEC = 100;              // Nghỉ 0,1 giây giữa lúc nhả chun và lúc kéo lại
const int SETTLE_MSEC = 400;                  // Chờ 0,4 giây cho robot hết rung
const double ARM_UP_POS = 460.0;              // Góc của motor khi tay L4 ở trên (motor quay 3 độ, tay quay 1 độ)
const double ARM_DOWN_POS = 0.0;              // Góc của motor khi tay L4 ở dưới đáy
// Cách đích dưới 10 độ thì coi như đã tới
const double ARM_TOL_DEG = 10.0;
const int ARM_UP_TIMEOUT_MS = 4000;           // Tay đi lên quá 4 giây mà chưa tới thì thôi chờ
const int ARM_DOWN_TIMEOUT_MS = 6000;         // Tay đi xuống quá 6 giây mà chưa tới thì thôi chờ
const int ARM_INIT_MS = 1000;                 // Lúc bật máy: hạ tay trong 1 giây cho chạm đáy
const double SHOOT_MIN_ARM_POS = 300.0;       // Tay phải cao từ 300 độ trở lên mới được bắn
const double SHOOT_FRACTION = 0.7;            // Và phải còn ít nhất 70% độ cao đã nâng tới
const int BATTERY_WARN_PCT = 70;              // Pin còn 70% trở xuống thì cảnh báo

// ==========================================================================
//  PHẦN 5  ★★  NHỮNG ĐIỀU ROBOT CẦN NHỚ (BIẾN)
// --------------------------------------------------------------------------
// Biến là một ô nhớ có tên. Biến kiểu bool chỉ có hai giá trị: true (đúng) hoặc false
// (sai). Robot đọc các ô này để biết việc nào đang làm và việc nào được phép làm.
// CẨN THẬN: Giữ nguyên giá trị ban đầu. Lúc bật máy mọi thứ đều "chưa", như vậy an toàn
//           nhất.
// ==========================================================================
bool intakeEnabled = false;                   // Intake đang bật?
bool controlsEnabled = false;                 // Tay cầm đã được dùng chưa? Lúc chuẩn bị thì chưa
bool armBusy = false;                         // Tay L4 đang chạy lên hoặc xuống?
bool armUp = false;                           // Tay L4 đang ở trên?
double armUpReached = 0.0;                    // Lần nâng gần nhất, tay lên được tới góc nào
bool shootCycle = false;                      // Đang bắn hoặc đang kéo chun lại? Nếu có thì không cho chạy tay L4
bool maintenance = false;                     // Đang ở chế độ bảo trì? (đã nhả chun và không kéo lại)
bool batteryLow = false;                      // Pin yếu?
bool batteryWatch = false;                    // Đã bắt đầu theo dõi pin?

// Bốn trạng thái của Shooter: rảnh, đang nhả chun, đang nghỉ, đang kéo chun lại
enum ShootPhase { SH_IDLE, SH_RELEASE, SH_PAUSE, SH_PULL };

ShootPhase shotPhase = SH_IDLE;               // Lúc bật máy: rảnh


// ==========================================================================
//  PHẦN 6  ★★  HÀM NHỎ DÙNG CHUNG
// --------------------------------------------------------------------------
// Hàm là một nhóm lệnh có tên. Viết một lần, sau đó gọi tên để dùng lại. Bốn hàm ở đây:
// giới hạn một con số, nháy đèn, đổi màu đèn, đưa tay L4 tới một góc.
// THỬ ĐỔI: wait(100) trong hàm nháy đèn: TĂNG lên 500 -> Đèn nháy chậm hơn (đổi cả
//          t += 100 thành 500)
// CẨN THẬN: Giữ giới hạn thời gian trong moveArmTo. Nếu tay bị kẹt mà không có giới hạn,
//           robot chờ mãi và motor nóng lên.
// ==========================================================================
float clampf(float v, float limit) {          // Giữ số v nằm trong khoảng từ -limit tới +limit
  if (v > limit) {                            // Lớn quá...
    return limit;                             // ...thì lấy giới hạn trên
  }
  if (v < -limit) {                           // Nhỏ quá...
    return -limit;                            // ...thì lấy giới hạn dưới
  }
  return v;                                   // Nằm trong khoảng thì giữ nguyên
}

void blinkDuringSetup(int ms) {               // Nháy đèn đỏ - vàng trong ms mili giây
  static bool flip = false;                   // Lần tới nháy màu nào. static = vẫn nhớ sau khi hàm chạy xong
  int t = 0;                                  // t = đã nháy được bao lâu
  while (t < ms) {                            // Chưa đủ thời gian thì nháy tiếp
    if (flip) {                               // Lượt này màu đỏ
      TouchLED10.setColor(red);               // Đèn đỏ
    } else {
      TouchLED10.setColor(yellow);            // Lượt này màu vàng
    }
    flip = !flip;                             // Lượt sau đổi màu
    wait(100, msec);                          // Giữ màu này 0,1 giây
    t += 100;                                 // Cộng 0,1 giây vào t
  }
}

void setStateLed(color c) {                   // Đổi màu đèn để báo trạng thái robot
  if (batteryLow) {                           // Đang báo pin yếu...
    return;                                   // ...thì không đổi màu, để đội vẫn thấy cảnh báo
  }
  TouchLED10.setColor(c);                     // Đổi sang màu c
}

void moveArmTo(double pos, int timeoutMs) {   // Đưa tay L4 tới góc pos, chờ tối đa timeoutMs
  arm.setVelocity(MAX_SPEED, percent);        // Đặt tốc độ cho tay
  // Ra lệnh quay. false = đọc tiếp dòng dưới ngay, không đứng chờ
  arm.spinToPosition(pos, degrees, false);
  int t = 0;                                  // t = đã chờ bao lâu
  // Chờ khi tay CHƯA tới góc và CHƯA hết giờ
  while (fabs(arm.position(degrees) - pos) > ARM_TOL_DEG && t < timeoutMs) {
    wait(10, msec);                           // Chờ 0,01 giây
    t += 10;                                  // Cộng vào t
  }
}


// ==========================================================================
//  PHẦN 7  ★★  CHUẨN BỊ KHI BẬT MÁY
// --------------------------------------------------------------------------
// Robot làm lần lượt: dừng mọi motor, kéo chun, hạ tay L4 xuống đáy, đặt các góc về 0.
// Trong lúc này đèn nháy đỏ - vàng và tay cầm chưa dùng được. Đèn chuyển sang xanh lá là
// lái được.
// THỬ ĐỔI: PULL_MSEC (ở Phần 4): TĂNG -> Kéo chun lâu hơn lúc bật máy
// CẨN THẬN: KHÔNG để tay gần chun và tay L4 khi đèn đang nháy!
// CẨN THẬN: Nếu tay L4 đã nằm sẵn ở đáy, màn hình vẫn ghi "arm did not move". Khi đó hãy
//           nhìn tay L4 để kiểm tra.
// ==========================================================================
void calibrateAll() {                         // Toàn bộ các bước chuẩn bị
  controlsEnabled = false;                    // Chưa cho dùng tay cầm
  batteryWatch = false;                       // Chưa theo dõi pin
  TouchLED10.setColor(red);                   // Đèn đỏ
  Left.stop();                                // Dừng bánh trái
  Right.stop();                               // Dừng bánh phải
  shoot.stop();                               // Dừng motor kéo chun
  intake.stop();                              // Dừng intake
  arm.stop();                                 // Dừng tay L4
  Left.setStopping(brake);                    // Từ giờ, lệnh dừng bánh trái = phanh
  Right.setStopping(brake);                   // Bánh phải: phanh
  shoot.setStopping(brake);                   // Motor kéo chun: phanh
  arm.setStopping(brake);                     // Tay L4: phanh
  intake.setStopping(coast);                  // Intake: để quay chậm dần rồi dừng
  Left.setMaxTorque(MAX_TORQUE, percent);     // Cho bánh trái dùng hết lực
  Right.setMaxTorque(MAX_TORQUE, percent);    // Bánh phải cũng vậy
  shoot.setMaxTorque(MAX_TORQUE, percent);    // Motor kéo chun
  intake.setMaxTorque(MAX_TORQUE, percent);   // Intake
  arm.setMaxTorque(MAX_TORQUE, percent);      // Tay L4
  Left.setVelocity(MAX_SPEED, percent);       // Tốc độ bánh trái
  Right.setVelocity(MAX_SPEED, percent);      // Tốc độ bánh phải
  shoot.setVelocity(MAX_SPEED, percent);      // Tốc độ motor kéo chun
  intake.setVelocity(MAX_SPEED, percent);     // Tốc độ intake
  arm.setVelocity(MAX_SPEED, percent);        // Tốc độ tay L4
  Brain.Screen.clearScreen();                 // Xóa màn hình Brain
  Brain.Screen.setCursor(1, 1);               // Viết từ dòng 1
  Brain.Screen.print("Pulling shooter back...");  // Màn hình ghi: đang kéo chun
  shoot.spin(forward);                        // Bắt đầu kéo chun
  blinkDuringSetup(PULL_MSEC);                // Kéo trong 5 giây, vừa kéo vừa nháy đèn
  shoot.stop(hold);                           // Dừng và giữ chặt. Không giữ thì chun bật ra
  blinkDuringSetup(SETTLE_MSEC);              // Chờ cho hết rung
  Brain.Screen.setCursor(2, 1);               // Viết ở dòng 2
  Brain.Screen.print("Shooter loaded + holding");  // Màn hình ghi: đã kéo xong và đang giữ
  arm.setPosition(0.0, degrees);              // Tạm đặt góc tay hiện tại là 0
  arm.spin(reverse);                          // Hạ tay xuống
  blinkDuringSetup(ARM_INIT_MS);              // Hạ trong 1 giây
  arm.stop(hold);                             // Dừng và giữ ở đáy
  blinkDuringSetup(300);                      // Chờ 0,3 giây
  Brain.Screen.setCursor(3, 1);               // Viết ở dòng 3
  if (fabs(arm.position(degrees)) < 20.0) {   // Tay quay chưa tới 20 độ...
    Brain.Screen.print("WARNING: arm did not move!");  // ...thì cảnh báo: tay không di chuyển
  } else {
    // Tay có di chuyển: ghi là đã về đáy
    Brain.Screen.print("Arm homed (%.0f deg)", arm.position(degrees));
  }
  arm.setPosition(0.0, degrees);              // Đặt vị trí đáy là 0 độ
  Left.setPosition(0.0, degrees);             // Góc bánh trái về 0
  Right.setPosition(0.0, degrees);            // Góc bánh phải về 0
  shootMotorA.setPosition(0.0, degrees);      // Góc motor kéo chun thứ nhất về 0
  shootMotorB.setPosition(0.0, degrees);      // Góc motor kéo chun thứ hai về 0
  intake.setPosition(0.0, degrees);           // Góc intake về 0
  intakeEnabled = false;                      // Ghi nhớ: intake đang tắt
  armBusy = false;                            // Tay L4 không chạy
  armUp = false;                              // Tay L4 đang ở dưới
  armUpReached = 0.0;                         // Chưa nâng tay lần nào
  shootCycle = false;                         // Không bắn
  maintenance = false;                        // Không ở chế độ bảo trì
  shotPhase = SH_IDLE;                        // Shooter đang rảnh
  blinkDuringSetup(200);                      // Chờ thêm 0,2 giây
  TouchLED10.setColor(green);                 // Đèn XANH LÁ: sẵn sàng
  controlsEnabled = true;                     // Cho dùng tay cầm
  batteryWatch = true;                        // Bắt đầu theo dõi pin
}


// ==========================================================================
//  PHẦN 8  ★  LÁI XE VÀ LẤY TÚI
// --------------------------------------------------------------------------
// Cần trái (A): tiến và lùi. Cần phải (C): quay. Khi quay, một bánh chạy nhanh lên và bánh
// kia chậm lại. Nút L Up: bật hoặc tắt intake. Giữ L Down: đẩy túi ra.
// THỬ ĐỔI: driveInput * leftTrim + turnInput: Đổi dấu + thành - -> Robot quay sai hướng
// THỬ ĐỔI: DEADBAND: GIẢM còn 0 -> Robot có thể tự chạy chậm dù không ai đẩy cần
// CẨN THẬN: Đang giữ L Down thì intake luôn đẩy túi ra, dù L Up đang bật.
// ==========================================================================
void updateDrive() {                          // Đọc hai cần và đặt tốc độ hai bánh
  // Cần trái: từ -100 (lùi hết cỡ) tới 100 (tiến hết cỡ)
  float driveInput = Controller.AxisA.position();
  float turnInput = Controller.AxisC.position();  // Cần phải: từ -100 (trái) tới 100 (phải)
  if (fabs(static_cast<float>(driveInput)) < DEADBAND) {  // Cần trái đẩy rất nhẹ...
    driveInput = 0.0;                         // ...thì coi như không đẩy
  }
  if (fabs(static_cast<float>(turnInput)) < DEADBAND) {  // Cần phải đẩy rất nhẹ...
    turnInput = 0.0;                          // ...cũng coi như không đẩy
  }
  // Đang tiến thì dùng số chỉnh khi tiến, đang lùi thì dùng số chỉnh khi lùi
  float leftTrim = (driveInput >= 0) ? LEFT_TRIM : LEFT_BACK_TRIM;
  float rightTrim = (driveInput >= 0) ? RIGHT_TRIM : RIGHT_BACK_TRIM;  // Tương tự cho bánh phải
  Left.setVelocity(                           // Tốc độ bánh TRÁI
      // = tiến + quay (không vượt quá 100)
      clampf(driveInput * leftTrim + turnInput * TURN_FACTOR, MAX_SPEED),
      percent);
  Right.setVelocity(                          // Tốc độ bánh PHẢI
      // = tiến - quay
      clampf(driveInput * rightTrim - turnInput * TURN_FACTOR, MAX_SPEED),
      percent);
  Left.spin(forward);                         // Chạy bánh trái
  Right.spin(forward);                        // Chạy bánh phải
}

void updateIntake() {                         // Điều khiển intake
  // Đang giữ L Down và tay cầm đã dùng được...
  if (Controller.ButtonLDown.pressing() && controlsEnabled) {
    intake.spin(reverse);                     // ...thì quay ngược để đẩy túi ra
  } else if (intakeEnabled) {                 // Không giữ L Down mà intake đang bật...
    intake.spin(forward);                     // ...thì quay thuận để lấy túi
  } else {
    intake.stop();                            // Còn lại thì dừng
  }
}


// ==========================================================================
//  PHẦN 9  ★★★  VÒNG LẶP LÁI VÀ ĐIỀU KIỆN BẮN
// --------------------------------------------------------------------------
// Phần này lặp lại 50 lần mỗi giây: đọc cần lái, điều khiển intake, rồi xem nút bắn. F Up:
// bắn. F Down: nhả chun để cất robot. Robot chỉ bắn khi tay L4 đã lên cao, để túi không
// đập vào lồng của tay.
// THỬ ĐỔI: SHOOT_MIN_ARM_POS: GIẢM còn 0 -> Tay thấp hơn vẫn bắn được, túi có thể đập vào
//          lồng
// CẨN THẬN: Giữ F Up chỉ bắn MỘT lần. Muốn bắn nữa thì thả nút ra rồi bấm lại.
// ==========================================================================
int runDriver() {                             // Chạy suốt thời gian lái
  bool fUpWasPressed = false;                 // Vòng trước, F Up có được bấm không?
  bool fDownWasPressed = false;               // Vòng trước, F Down có được bấm không?
  int ticksLeft = 0;                          // Trạng thái hiện tại của Shooter còn bao nhiêu vòng nữa
  int screenTick = 0;                         // Đếm vòng để vẽ lại màn hình
  int battTick = 0;                           // Đếm vòng để đọc pin
  int battLowReads = 0;                       // Số lần liên tiếp đọc thấy pin yếu
  int battPct = 100;                          // Phần trăm pin
  int ledTick = 0;                            // Đếm vòng để nháy đèn
  bool ledFlip = false;                       // Lượt nháy này màu đỏ hay trắng
  while (true) {                              // Lặp cho tới khi tắt chương trình
    updateDrive();                            // Lái xe (Phần 8)
    updateIntake();                           // Intake (Phần 8)
    bool fUp = Controller.ButtonFUp.pressing();  // Ngay lúc này, F Up có được bấm không?
    double armDeg = arm.position(degrees);    // Tay L4 đang ở góc nào
    double shootMinPos = armUpReached * SHOOT_FRACTION;  // Góc thấp nhất được bắn = 70% góc đã nâng tới
    if (shootMinPos < SHOOT_MIN_ARM_POS) {    // Nếu số đó dưới 300...
      shootMinPos = SHOOT_MIN_ARM_POS;        // ...thì lấy 300
    }
    bool armOk = (!armBusy) && (armDeg >= shootMinPos);  // Tay đạt yêu cầu = đứng yên VÀ đủ cao
    bool shootReady =                         // Được bắn = tay cầm dùng được, Shooter rảnh, tay đạt yêu cầu, không bảo trì
        controlsEnabled && (shotPhase == SH_IDLE) && armOk && !maintenance;
    // F Up vừa được bấm (vòng trước chưa bấm) và đang được bắn
    if (fUp && !fUpWasPressed && shootReady) {
      shootCycle = true;                      // Ghi nhớ: đang bắn, chưa cho chạy tay L4
      shoot.setVelocity(MAX_SPEED, percent);  // Dùng tốc độ cao nhất
      shoot.spin(reverse);                    // Quay ngược để nhả chun: túi bay đi
      shotPhase = SH_RELEASE;                 // Chuyển sang trạng thái "đang nhả chun"
      ticksLeft = RELEASE_MSEC / 20;          // 900 ms chia 20 ms = 45 vòng
    }
    fUpWasPressed = fUp;                      // Ghi lại để so sánh ở vòng sau
    bool fDown = Controller.ButtonFDown.pressing();  // Ngay lúc này, F Down có được bấm không?
    if (fDown && !fDownWasPressed && controlsEnabled) {  // F Down vừa được bấm
      if (maintenance) {                      // Nếu đang ở chế độ bảo trì...
        if (shotPhase == SH_IDLE && !armBusy) {  // ...và Shooter rảnh, tay đứng yên...
          calibrateAll();                     // ...thì chuẩn bị lại từ đầu, kéo chun như lúc bật máy
        }
      } else if (shootReady) {                // Nếu chưa bảo trì và đang được bắn...
        maintenance = true;                   // ...thì vào chế độ bảo trì
        shootCycle = true;                    // Chưa cho chạy tay L4
        shoot.setVelocity(MAX_SPEED, percent);  // Dùng tốc độ cao nhất
        shoot.spin(reverse);                  // Nhả chun
        shotPhase = SH_RELEASE;               // Trạng thái "đang nhả chun"
        ticksLeft = RELEASE_MSEC / 20;        // 45 vòng
      }
    }
    fDownWasPressed = fDown;                  // Ghi lại để so sánh ở vòng sau

// ==========================================================================
//  PHẦN 10  ★★★  BẮN VÀ KÉO CHUN LẠI
// --------------------------------------------------------------------------
// Mỗi lần bắn có ba bước: NHẢ chun 0,9 giây, NGHỈ 0,1 giây, KÉO lại 2,5 giây. Robot không
// đứng chờ. Mỗi vòng lặp nó chỉ trừ ticksLeft đi 1, nên người lái vẫn chạy xe và lấy túi
// được trong lúc chun đang được kéo.
// THỬ ĐỔI: AFTER_SHOT_MSEC: TĂNG lên 1000 -> Bắn xong, 1 giây sau mới bắt đầu kéo chun
// CẨN THẬN: Đang bắn hoặc đang kéo chun thì tay L4 không chạy, để hai cụm không va nhau.
// ==========================================================================
    if (shotPhase != SH_IDLE) {               // Shooter đang làm việc...
      ticksLeft--;                            // ...thì trừ đi 1 vòng
      if (ticksLeft <= 0) {                   // Bước này đã đủ thời gian?
        if (shotPhase == SH_RELEASE) {        // Vừa NHẢ chun xong
          shoot.stop(coast);                  // Tắt motor
          shotPhase = SH_PAUSE;               // Chuyển sang NGHỈ
          ticksLeft = AFTER_SHOT_MSEC / 20;   // 100 ms = 5 vòng
        } else if (shotPhase == SH_PAUSE) {   // Vừa NGHỈ xong
          if (maintenance) {                  // Nếu đang bảo trì...
            shotPhase = SH_IDLE;              // ...thì dừng ở đây, không kéo chun lại
            shootCycle = false;               // ...và cho chạy tay L4
          } else {
            shoot.spin(forward);              // Bình thường: quay thuận để kéo chun
            shotPhase = SH_PULL;              // Chuyển sang KÉO
            ticksLeft = RELOAD_MSEC / 20;     // 2500 ms = 125 vòng
          }
        } else {                              // Vừa KÉO xong
          shoot.stop(hold);                   // Dừng và giữ chặt chun
          shotPhase = SH_IDLE;                // Shooter rảnh, bắn tiếp được
          shootCycle = false;                 // Cho chạy tay L4
        }
      }
    }

// ==========================================================================
//  PHẦN 11  ★★  PIN, ĐÈN VÀ MÀN HÌNH
// --------------------------------------------------------------------------
// Mỗi giây robot đọc pin một lần. Nếu ba lần liền pin đều từ 70% trở xuống thì đèn nháy
// đỏ và trắng. Màn hình Brain ghi góc tay L4, trạng thái Shooter và phần trăm pin.
// THỬ ĐỔI: BATTERY_WARN_PCT: TĂNG lên 80 -> Robot báo pin yếu sớm hơn
// CẨN THẬN: Khi đã báo pin yếu, đèn nháy cho tới khi khởi động lại. Hãy thay pin.
// ==========================================================================
    battTick++;                               // Đếm thêm 1 vòng
    if (battTick >= 50) {                     // 50 vòng = 1 giây
      battTick = 0;                           // Đếm lại từ 0
      battPct = Brain.Battery.capacity();     // Đọc phần trăm pin
      if (batteryWatch && !batteryLow) {      // Đang theo dõi pin và chưa báo yếu
        if (battPct <= BATTERY_WARN_PCT) {    // Pin từ 70% trở xuống?
          battLowReads++;                     // Thêm một lần thấy yếu
        } else {
          battLowReads = 0;                   // Pin không yếu: đếm lại từ 0
        }
        if (battLowReads >= 3) {              // Ba lần liền đều yếu...
          batteryLow = true;                  // ...thì ghi nhớ: pin yếu
        }
      }
    }
    if (batteryLow && batteryWatch) {         // Đang báo pin yếu
      ledTick++;                              // Đếm thêm 1 vòng
      if (ledTick >= 10) {                    // 10 vòng = 0,2 giây
        ledTick = 0;                          // Đếm lại từ 0
        ledFlip = !ledFlip;                   // Đổi màu
        TouchLED10.setColor(ledFlip ? red : white);  // Nháy đỏ rồi trắng
      }
    }
    screenTick++;                             // Đếm thêm 1 vòng
    if (screenTick >= 10) {                   // Cứ 0,2 giây vẽ lại màn hình một lần
      screenTick = 0;                         // Đếm lại từ 0
      Brain.Screen.setCursor(1, 1);           // Dòng 1
      // Góc tay hiện tại / góc thấp nhất được bắn
      Brain.Screen.print("Arm %4.0f/%.0f %s     ", armDeg, shootMinPos,
                         armOk ? "OK" : "LOW");  // OK = đủ cao, LOW = còn thấp
      Brain.Screen.setCursor(2, 1);           // Dòng 2
      if (maintenance && shotPhase == SH_IDLE) {  // Đang bảo trì và đã nhả chun xong
        Brain.Screen.print("MAINT: FDown=revalidate ");  // Nhắc: bấm F Down để kéo chun lại
      } else if (shotPhase == SH_IDLE) {      // Shooter rảnh
        // READY = bắn được, BLOCKED = chưa được bắn
        Brain.Screen.print("SHOOT %s     ", shootReady ? "READY" : "BLOCKED");
      } else {
        Brain.Screen.print("SHOOT %s     ",   // Shooter đang làm việc
                           // RELOADING = đang kéo chun, FIRING = đang bắn
                           shotPhase == SH_PULL ? "RELOADING" : "FIRING");
      }
      Brain.Screen.setCursor(3, 1);           // Dòng 3
      Brain.Screen.print("Battery %d%% %s     ", battPct,  // Phần trăm pin
                         batteryLow ? "CHANGE!" : "");  // Pin yếu thì ghi thêm CHANGE! (thay pin)
    }
    wait(20, msec);                           // Nghỉ 20 ms rồi lặp lại. Dòng này phải nằm TRONG vòng lặp
  }
  return 0;                                   // Không chạy tới đây, vì vòng lặp ở trên không kết thúc
}


// ==========================================================================
//  PHẦN 12  ★★  NÚT BẤM: INTAKE VÀ TAY L4
// --------------------------------------------------------------------------
// Ba hàm cho ba nút. L Up: bật hoặc tắt intake. R Up: nâng tay L4. R Down: hạ tay L4. Đầu
// mỗi hàm là phần kiểm tra. Chưa được phép thì hàm dừng ngay và không làm gì.
// THỬ ĐỔI: ARM_UP_POS: GIẢM còn 400 -> Tay lên thấp hơn, túi có thể nằm lại trong lồng
// CẨN THẬN: Bấm R Up sẽ không có gì xảy ra nếu Shooter đang bắn hoặc kéo chun, tay đang
//           chạy, hoặc tay đã ở trên.
// ==========================================================================
void toggleIntake() {                         // Khi bấm L Up
  if (!controlsEnabled) {                     // Tay cầm chưa dùng được...
    return;                                   // ...thì dừng hàm, không làm gì
  }
  intakeEnabled = !intakeEnabled;             // Đang tắt thì bật, đang bật thì tắt
}

void raiseArm() {                             // Khi bấm R Up: nâng tay
  // Không nâng nếu: chưa dùng được tay cầm, đang bắn, tay đang chạy, hoặc tay đã ở trên
  if (!controlsEnabled || shootCycle || armBusy || armUp) {
    return;                                   // Dừng hàm
  }
  armBusy = true;                             // Ghi nhớ: tay đang chạy
  moveArmTo(ARM_UP_POS, ARM_UP_TIMEOUT_MS);   // Nâng tay tới 460 độ
  arm.stop(hold);                             // Dừng và giữ chặt ở trên
  armUpReached = arm.position(degrees);       // Ghi lại góc tay thật sự lên tới
  armUp = true;                               // Ghi nhớ: tay đang ở trên
  setStateLed(red);                           // Đèn đỏ: tay đang ở trên
  armBusy = false;                            // Tay đã dừng
}

void lowerArm() {                             // Khi bấm R Down: hạ tay
  // Không hạ nếu: chưa dùng được tay cầm, đang bắn, tay đang chạy, hoặc tay đã ở dưới
  if (!controlsEnabled || shootCycle || armBusy || !armUp) {
    return;                                   // Dừng hàm
  }
  armBusy = true;                             // Ghi nhớ: tay đang chạy
  moveArmTo(ARM_DOWN_POS, ARM_DOWN_TIMEOUT_MS);  // Hạ tay về 0 độ (đáy)
  arm.stop(hold);                             // Dừng và giữ ở đáy
  arm.setVelocity(MAX_SPEED, percent);        // Đặt lại tốc độ cao nhất
  armUp = false;                              // Ghi nhớ: tay đang ở dưới
  setStateLed(green);                         // Đèn xanh lá: tay đang ở dưới
  armBusy = false;                            // Tay đã dừng
}


// ==========================================================================
//  PHẦN 13  ★  MAIN: NƠI CHƯƠNG TRÌNH BẮT ĐẦU
// --------------------------------------------------------------------------
// Khi bấm Run, robot bắt đầu từ hàm main: chuẩn bị, gắn hàm cho từng nút, rồi vào vòng lặp
// lái.
// THỬ ĐỔI: ButtonRUp: Đổi thành ButtonEUp -> Nâng tay bằng nút E Up thay cho R Up
// CẨN THẬN: calibrateAll phải đứng TRƯỚC các dòng gắn nút, để không ai chạy được tay L4
//           khi robot đang chuẩn bị.
// ==========================================================================
int main() {                                  // Chương trình bắt đầu ở đây
  vexcodeInit();                              // Chuẩn bị của VEXcode
  calibrateAll();                             // Kéo chun, hạ tay, chờ đèn xanh (Phần 7)
  Controller.ButtonLUp.pressed(toggleIntake);  // Bấm L Up thì chạy hàm toggleIntake
  Controller.ButtonRUp.pressed(raiseArm);     // Bấm R Up thì chạy hàm raiseArm
  Controller.ButtonRDown.pressed(lowerArm);   // Bấm R Down thì chạy hàm lowerArm
  wait(15, msec);                             // Chờ 0,015 giây
  runDriver();                                // Vào vòng lặp lái (Phần 9)
}
