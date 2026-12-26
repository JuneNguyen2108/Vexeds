#pragma region VEXcode Generated Robot Configuration
// Make sure all required headers are included.
#include <stdio.h>
#include <stdlib.h>
#include <stdbool.h>
#include <math.h>
#include <string.h>


#include "vex.h"

using namespace vex;

// Brain should be defined by default
brain Brain;


// START IQ MACROS
#define waitUntil(condition)                                                   \
  do {                                                                         \
    wait(5, msec);                                                             \
  } while (!(condition))

#define repeat(iterations)                                                     \
  for (int iterator = 0; iterator < iterations; iterator++)
// END IQ MACROS


// Robot configuration code.
inertial BrainInertial = inertial();
controller Controller = controller();
motor Left = motor(PORT7, true);
motor Right = motor(PORT12, false);
motor shootMotorA = motor(PORT8, false);
motor shootMotorB = motor(PORT11, true);
motor_group shoot = motor_group(shootMotorA, shootMotorB);

motor arm = motor(PORT6, true);
motor intake = motor(PORT1, false);
touchled TouchLED10 = touchled(PORT10);


// generating and setting random seed
void initializeRandomSeed(){
  wait(100,msec);
  double xAxis = BrainInertial.acceleration(xaxis) * 1000;
  double yAxis = BrainInertial.acceleration(yaxis) * 1000;
  double zAxis = BrainInertial.acceleration(zaxis) * 1000;
  // Combine these values into a single integer
  int seed = int(
    xAxis + yAxis + zAxis
  );
  // Set the seed
  srand(seed); 
}



void vexcodeInit() {

  // Initializing random seed.
  initializeRandomSeed(); 
}


// define variable for remote controller enable/disable
bool RemoteControlCodeEnabled = true;

#pragma endregion VEXcode Generated Robot Configuration

/*
 ==============================================================================
  ĐỘI SKYWARD  -  CHƯƠNG TRÌNH TỰ ĐỘNG (AUTO)  (bản dễ đọc)
 ==============================================================================

 CHƯƠNG TRÌNH NÀY LÀM GÌ
   Robot TỰ chạy. Không ai chạm vào cần lái.

     1. Chuẩn bị           kéo SlingShot, hạ tay, đặt gyro về 0
     2. Chờ                cho đến khi có người chạm Touch LED
     3. Túi vàng số 1      đã có sẵn trên robot: đặt lên tầng L4 của cột
     4. Túi vàng số 2, 3   lấy từng túi và đặt lên cùng cột đó
     5. Túi màu số 1, 2    chạy dọc tường, lấy túi, bắn vào L3
     6. Lặp lại            tiến dọc tường, lùi, bắn ... làm đi làm lại

 TRƯỚC KHI CHẠY
   Đặt robot VUÔNG GÓC với tường. Tường ở bên TRÁI robot.
   Robot nhớ hướng này là "0 độ".

 CÁCH DỪNG
   Bấm F Down trên tay cầm. Mọi thứ dừng lại.

 ĐÈN BÁO
   Tím               đang chuẩn bị
   Nháy vàng         đang hiệu chỉnh gyro, không được động vào robot
   Xanh              sẵn sàng, chạm đèn để bắt đầu
   Đỏ                đang chạy
   Nháy đỏ           có lỗi (bấm E Up để thử lại), hoặc mình vừa bấm dừng
   Nháy tím          đã xong

 CÁCH ĐỌC FILE NÀY (từ trên xuống dưới)
   PHẦN 1  Cài đặt            các con số mình có thể chỉnh
   PHẦN 2  Bộ nhớ             những điều robot cần nhớ
   PHẦN 3  Hàm phụ nhỏ
   PHẦN 4  Chuẩn bị
   PHẦN 5  Quay               dùng gyro
   PHẦN 6  Intake, tay nâng, SlingShot
   PHẦN 7  Chạy               gần cột, và dọc theo tường
   PHẦN 8  Nhớ vị trí cột
   PHẦN 9  KẾ HOẠCH           <-- ĐỌC PHẦN NÀY TRƯỚC để hiểu đường đi
   PHẦN 10 Chỗ chương trình bắt đầu (main)
   PHẦN 11 Đồ dự phòng        đường đi KHÔNG dùng tới. Có thể bỏ qua.

 NHỮNG Ý QUAN TRỌNG
   GYRO       cảm biến cho biết robot đang quay về hướng nào, tính bằng độ.
              Quay phải thì số tăng, quay trái thì số giảm.
   HEADING    hướng robot đang chỉ lúc này.
   BẺ LÁI     nếu robot lệch hướng, mình cho một bánh nhanh hơn một chút
              và bánh kia chậm hơn. Lệch càng nhiều thì sửa càng mạnh.
   VÒNG LẶP   cứ 10 mili giây robot tự kiểm tra và tự sửa một lần.
   TIMEOUT    thời gian giới hạn, để robot không bao giờ chờ mãi.
 ==============================================================================
*/


// ============================================================================
// PHẦN 1 : CÀI ĐẶT  (đơn vị: mm = mili mét, ms = mili giây, % = phần trăm)
// ============================================================================

// ---- Kích thước bộ truyền động ----
const double WHEEL_TRAVEL_MM  = 200.0;  // bánh quay một vòng thì robot đi được bao xa
const double DRIVE_GEAR_RATIO = 1.0;    // 1.0 = motor quay bánh trực tiếp

// ---- Quay bằng gyro ----
const double GYRO_SCALE      = 1.00;   // sửa khi gyro đọc sai (quay thật 87 mà hiện 90 -> 0.967)
const double TURN_MAX_SPEED  = 34.0;   // tốc độ quay nhanh nhất
const double TURN_MIN_SPEED  = 12.0;   // tốc độ chậm khi gần tới đích
const double TURN_DECEL_GAIN = 2.0;    // bắt đầu giảm tốc sớm bao nhiêu
const double TURN_ACCEL_STEP = 3.0;    // khởi động êm: mỗi vòng lặp chỉ tăng tối đa chừng này
const double KD_TURN         = 0.10;   // phanh thêm khi đang quay nhanh
const double TURN_TOL_DEG    = 1.0;    // coi là "đủ gần" khi quay
const double TURN_FIX_TOL_DEG = 1.0;   // lệch hơn mức này mới sửa lại
const double TURN_NUDGE_SPEED = 16.0;  // tốc độ khi sửa một chút
const int    TURN_NUDGES      = 2;     // số lần sửa nhỏ tối đa
const double TURN_LEAD_INIT   = 0.08;  // giây: dừng sớm vì robot còn trôi tiếp
const double TURN_LEAD_MAX    = 0.25;  // thời gian "dừng sớm" lớn nhất robot được phép học
const int    TURN_REST_MS     = 120;   // quay xong nghỉ một chút rồi mới đo

// ---- Chạy nói chung ----
const double DRIVE_MAX_SPEED  = 85.0;  // dùng cho đồ dự phòng
const double DRIVE_MIN_SPEED  = 18.0;  // chưa tới nơi thì không chạy chậm hơn mức này
const double DRIVE_ACCEL_STEP = 4.0;   // khởi động êm
const int    DRIVE_REST_MS    = 100;   // nghỉ sau khi dừng
const double DRIVE_LEAD_INIT  = 0.06;  // số giây dừng sớm (chạy thẳng, đồ dự phòng)
const double HEAD_TRIM_INIT   = 0.00;  // giá trị cân hai bánh lúc đầu (đồ dự phòng)

// ---- Chuẩn bị ----
const int PULL_MSEC   = 5000;  // kéo SlingShot về trong thời gian này
const int SETTLE_MSEC = 400;   // nghỉ rồi mới cho tay di chuyển
const int ARM_INIT_MS = 1000;  // đẩy tay xuống trong thời gian này

// ---- Tay nâng (độ của motor) ----
const double ARM_UP_POS     = 470.0;   // vị trí trên cho túi vàng số 1
const double ARM_DOWN_POS   = 0.0;
const double ARM_TOL_DEG    = 10.0;    // coi là "đủ gần"
const int    ARM_UP_TIMEOUT_MS   = 4000;
const int    ARM_DOWN_TIMEOUT_MS = 6000;
const double ARM_UP_SPEED   = 100.0;

// ---- SlingShot (tính theo thời gian) ----
const int RELEASE_MSEC    = 900;   // nhả dây = bắn
const int AFTER_SHOT_MSEC = 100;   // nghỉ ngắn
const int RELOAD_MSEC     = 2500;  // kéo về lại
const int SHOT_OUT_MS     = 200;   // chờ túi bay ra rồi mới chạy
const int NEXT_MOVE_AFTER_FIRE_MS = 100;  // chờ thêm một chút
const int BAG2_WAIT_MS    = 200;   // đứng yên để intake lấy túi màu số 2
const bool ARM_UP_FOR_SHOOT = true;  // chỉ bắn khi tay đang nâng cao

// ---- Pin (chỉ cảnh báo, không bao giờ làm robot dừng) ----
const int LOW_BATTERY_PCT   = 70;
const int BATTERY_FLASHES   = 3;
const int BATTERY_REPEAT_MS = 10000;

// ---- Túi vàng đặt lên cột (L4) ----
const double L4_DRIVE_SPEED  = 80.0;   // tốc độ bình thường khi ở gần cột
const double L4_TOWER_SPEED  = 70.0;   // nhẹ tay hơn khi đang mang túi tới cột (% của bình thường)
const int    L4_ARM_HOLD_MS  = 500;    // tay chờ ở trên cao để túi trượt ra
const int    L4_PICK_WAIT_MS = 300;    // chờ để intake lấy túi số 2
const int    L4_3_PICK_WAIT_MS = 600;  // tương tự cho túi số 3, lâu hơn
const double ARM_PRELIFT_DEG = 0;      // nâng tay một chút trong lúc chạy (0 = tắt)
const int    L4_FAST_STALL_MS = 150;   // bánh bị kẹt lâu chừng này = đã chạm cột
const double L4_1_FWD_MM     = 140.0;  // túi số 1: tiến tới cột
const double TOWER_DIST_MM   = 300.0;  // khoảng cách tâm robot tới tâm cột khi chạm nhau
const double L4_3_AIM_OFF    = 3.0;    // chỉnh hướng ngắm túi số 3 (+ sang phải, - sang trái)
const double L4_KP           = 2.5;    // độ mạnh bẻ lái khi gần cột
const int    L4_PAUSE_MS     = 60;     // nghỉ ngắn giữa hai động tác
const double ARM_CLEAR_DEG   = 300.0;  // tay hạ thấp hơn mức này thì bắt đầu chạy
const double L4_ARM_UP_POS   = 460.0;  // vị trí trên cho túi vàng số 2 và 3
const double L4_2_EXTRA_BACK = 20.0;   // lùi thêm để không đụng cột
const double L4_2_TURN_DEG   = 19.0;   // quay phải về phía túi số 2
const double L4_2_TOWER_DIST = 120.0;  // khoảng cách tới cột dùng sau túi số 1
const double L4_2_AIM_OFF    = 0.0;    // chỉnh hướng ngắm túi số 2
const double L4_2_CLEAR_BACK = 20.0;   // lùi thêm sau khi lấy túi số 2
const double L4_2_PUSH_MM    = 40.0;   // chạy thêm một chút để chắc chắn chạm cột
const double L4_3_TURN_DEG   = 66.0;   // quay phải về phía túi số 3
const double L4_3_CLEAR_BACK = 40.0;   // lùi thêm sau khi lấy túi số 3
const double L4_3_BACK_MM    = 75.0;   // lùi lại trước khi quay về phía túi số 3
const double L4_3_EXTRA_FWD_PICK = 20.0;  // tiến thêm để với tới túi số 3
const double L4_3_PUSH_MM    = 40.0;   // ép vào cột
const double BAG1_EXTRA_BACK = 15.0;   // lùi thêm sau túi số 3
const int    L4_STALL_MS     = 300;    // bánh bị kẹt lâu chừng này = dừng động tác này

// ---- Túi màu: chạy dọc tường (tường ở bên TRÁI) ----
const double WALL_LEAN_DEG   = 1.5;    // nghiêng nhẹ vào tường
const double WALL_GAP_GAIN   = 0.08;   // nghiêng nhiều hơn khi đoán là đang xa tường
const double WALL_LEAN_MAX   = 3.0;    // không bao giờ nghiêng quá mức này
const double WALL_LEAN_STEP  = 0.15;   // đổi độ nghiêng từ từ
const double WALL_IN_DEG     = 25.0;   // góc hướng vào tường lúc đang tiến lại gần
const double WALL_IN_END_DEG = 4.0;    // góc còn lại khi kết thúc tiến vào
const double WALL_IN_SPEED   = 60.0;
const double WALL_IN_STEER   = 20.0;   // bẻ lái mạnh nhất khi đang tiến vào tường
const double BAG1_LEFT_DEG   = 67.5;   // quay trái (độ của drivetrain, quay thật khoảng gấp 2)
const int    BAG1_LOAD_WAIT_MS = 800;  // chờ túi tới được SlingShot
const double BAG1_FWD_MM     = 150.0;
const double WALL_TRIM_DEG   = 0.0;    // tinh chỉnh cho "song song với tường"
const double WALL_SPEED      = 95.0;
const double WALL_STEER_MAX  = 24.0;
const double WALL_ACCEL_STEP = 4.0;
const double WALL_KP         = 4.0;    // sửa theo tỉ lệ với độ lệch
const double WALL_KD         = 0.5;    // hãm lắc qua lắc lại
const double WALL_KI         = 2.0;    // từ từ khử lực kéo đều từ phía tường
const double WALL_I_MAX      = 8.0;
const double WALL_IN_KP      = 2.5;
const double BLOCK_TURN_SPEED = 50.0;

// ---- Kế hoạch ----
const int STEP_PAUSE_MS      = 250;
const int ARM_UP_SETTLE_MS   = 100;
const int BACK_EXTRA_1_MS    = 500;    // phát 1: lùi thêm chừng này rồi mới bắn
const int BACK_EXTRA_2_MS    = 500;    // phát 2: tương tự
const int SECOND_SHOT_FWD_MS = 300;    // tiến một đoạn ngắn trước phát 2
const double SPAM_FWD_CM     = 55.0;   // phần lặp lại: quãng tiến
const double SPAM_BACK_CM    = 55.0;   // phần lặp lại: quãng lùi
const int SPAM_FWD_EXTRA_MS  = 300;
const int SPAM_BACK_EXTRA_MS = 200;
const int SPAM_DELAY_MS      = 80;
const int SPAM_MAX_CYCLES    = 0;      // 0 = lặp mãi
const int AUTO_TIME_LIMIT_MS = 0;      // 0 = không giới hạn (trận thật là 60000)

// ---- Dùng chung ----
const int LOOP_MS       = 10;          // cứ 10 ms robot tự kiểm tra một lần
const int MOVE_PAUSE_MS = 120;
const double RAD        = 0.01745329;  // độ x RAD = radian (sin và cos cần đơn vị này)


// ============================================================================
// PHẦN 2 : BỘ NHỚ
// ============================================================================

// ---- Đang chạy / đã dừng ----
bool autoRunning = false;   // kế hoạch đang chạy
bool autoAborted = false;   // đã bấm F Down: bỏ qua mọi việc còn lại

// ---- Hướng ----
double targetHeading = 0.0; // hướng mình MUỐN robot chỉ về
double headingBase = 0.0;   // chỉ đổi khi một đồ dự phòng đặt lại gyro

// ---- Những gì robot học được khi quay ----
double turnLead[2] = { TURN_LEAD_INIT, TURN_LEAD_INIT };     // [0] = phải, [1] = trái
double driveLead[2] = { DRIVE_LEAD_INIT, DRIVE_LEAD_INIT };  // [0] = tiến, [1] = lùi
double headTrim = HEAD_TRIM_INIT;
double turnPeakOver = 0.0;    // lần quay trước quay lố bao nhiêu
double lastStopSpeed = 0.0;   // tốc độ quay lúc cắt điện motor
double lastStopPlace = 0.0;   // hướng lúc cắt điện motor
int    turnNudges = TURN_NUDGES;  // bằng 0 khi ở gần cột, để tiết kiệm thời gian

// ---- Màn hình ----
int logRow = 2;
int stepNumber = 0;

// ---- Chuẩn bị ----
bool mechanicsDone = false;   // SlingShot và tay nâng chỉ chuẩn bị một lần
bool shooterLoaded = false;   // không có cảm biến, nên mình tự nhớ

// ---- Intake, tay nâng, SlingShot ----
bool intakeWanted = false;
bool armIsUp = false;
int  autoStartMs = 0;
double driveSpeedNow = DRIVE_MAX_SPEED;

// "volatile" = hai tác vụ cùng dùng biến này một lúc
volatile bool shooterRequest = false;  // "làm ơn bắn"
volatile bool shooterBusy = false;     // "đang bắn / đang kéo lại"

// ---- Chạy dọc tường ----
bool wallReverse = false;   // vẫn lùi tiếp trong lúc SlingShot làm việc
double wallLean = 0.0;      // hiện đang nghiêng bao nhiêu
double wallGap = 15.0;      // đoán: số mm từ robot tới tường
double wallI = 0.0;         // lực bẻ lái học được để chống ma sát tường
double wallLastPos = 0.0;
double wallOld[5];          // 5 hướng gần nhất, để đo tốc độ quay
int    wallIndex = 0;

// ---- Robot và cột đang ở đâu (mm) ----
double robotX = 0.0;
double robotY = 0.0;
double towerX = 0.0;
double towerY = 0.0;
double countedMM = 0.0;     // quãng bánh đã cộng vào robotX / robotY
double towerDist = TOWER_DIST_MM;

// Vẫn hai motor đó, ghép thành drivetrain (dùng cho 3 động tác trước túi màu số 1)
drivetrain BlockDrive = drivetrain(Left, Right, 200, 173, 76, mm, 1.0);


// ============================================================================
// PHẦN 3 : HÀM PHỤ NHỎ
// ============================================================================

// Giữ một số nằm trong khoảng -limit đến +limit
double keepInside(double value, double limit) {
  if (value > limit) {
    return limit;
  }
  if (value < -limit) {
    return -limit;
  }
  return value;
}

// +1 nếu số dương (hoặc bằng 0), -1 nếu số âm
double signOf(double value) {
  if (value >= 0.0) {
    return 1.0;
  }
  return -1.0;
}

// Thời gian từ lúc chạy chương trình, tính bằng mili giây
int timeNow() {
  return (int)Brain.Timer.time(msec);
}

// Đã bấm F Down chưa? Nếu rồi thì phải dừng.
bool abortNow() {
  if (autoRunning && Controller.ButtonFDown.pressing()) {
    autoAborted = true;
  }
  return autoAborted;
}

// Robot đang chỉ hướng nào (độ, + = phải)
double heading() {
  return BrainInertial.rotation(degrees) * GYRO_SCALE;
}

// Motor quay bao nhiêu độ thì robot đi được 1 mm
double degPerMM() {
  return 360.0 * DRIVE_GEAR_RATIO / WHEEL_TRAVEL_MM;
}

// Trung bình vị trí hai bánh, tính bằng độ motor
double wheelPosition() {
  return (Left.position(degrees) + Right.position(degrees)) / 2.0;
}

void resetWheels() {
  Left.setPosition(0.0, degrees);
  Right.setPosition(0.0, degrees);
}

void stopDrive() {
  Left.stop(brake);
  Right.stop(brake);
}

// Đặt tốc độ hai bánh (+ = tiến)
void setDrive(double leftSpeed, double rightSpeed) {
  // Nếu một bánh quá 100%, giảm CẢ HAI cùng tỉ lệ để đường đi giữ nguyên hình dạng
  double biggest = fmax(fabs(leftSpeed), fabs(rightSpeed));
  if (biggest > 100.0) {
    leftSpeed = leftSpeed * 100.0 / biggest;
    rightSpeed = rightSpeed * 100.0 / biggest;
  }
  Left.setVelocity(leftSpeed, percent);
  Right.setVelocity(rightSpeed, percent);
  Left.spin(forward);
  Right.spin(forward);
}

// Chờ đến khi gyro không đổi nữa (robot đứng yên hẳn)
void waitStill(int minMs, int maxMs) {
  wait(minMs, msec);
  double before = heading();
  int timePassed = 0;
  while (timePassed < maxMs) {
    wait(30, msec);
    double now = heading();
    if (fabs(now - before) < 0.15) {
      break;
    }
    before = now;
    timePassed = timePassed + 30;
  }
}

// Ghi những gì robot đã học ở dòng 7 màn hình
void showLearned() {
  Brain.Screen.setCursor(7, 1);
  Brain.Screen.print("L D%.2f/%.2f T%.2f/%.2f b%.3f   ", driveLead[0], driveLead[1], turnLead[0], turnLead[1], headTrim);
}

// Dòng 2 đến 6 của màn hình được dùng xoay vòng
void nextLogRow() {
  logRow = logRow + 1;
  if (logRow > 6) {
    logRow = 2;
  }
}

void logTurn(double angle, double mistake, int ms) {
  Brain.Screen.setCursor(logRow, 1);
  Brain.Screen.print("TRN %4.0f e%.1f ov%.1f %dms  ", angle, mistake, turnPeakOver, ms);
  nextLogRow();
  showLearned();
}

// Tạm nghỉ, vẫn dừng được bằng F Down
void pauseMs(int ms) {
  int timePassed = 0;
  while (timePassed < ms && !abortNow()) {
    wait(20, msec);
    timePassed = timePassed + 20;
  }
}

// Hiện tên động tác tiếp theo lên màn hình (rất tiện để tìm lỗi)
void stepPause(const char* label, int ms) {
  if (autoAborted) {
    return;
  }
  stepNumber = stepNumber + 1;
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print("#%02d %-22s", stepNumber, label);
  pauseMs(ms);
}

void autoStatus(const char* what) {
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print("AUTO %-20s", what);
}


// ============================================================================
// PHẦN 4 : CHUẨN BỊ
// ============================================================================
void zeroHeading() {
  BrainInertial.setRotation(0.0, degrees);
  targetHeading = 0.0;
}

// Cài đặt ban đầu cho hai motor bánh
void initDrive() {
  Left.setStopping(brake);
  Right.setStopping(brake);
  Left.setMaxTorque(100.0, percent);
  Right.setMaxTorque(100.0, percent);
  Left.setVelocity(0.0, percent);
  Right.setVelocity(0.0, percent);
  Left.stop();
  Right.stop();
}

// Chờ, và nháy đèn qua lại giữa hai màu
void flashWait(int ms, color color1, color color2) {
  int timePassed = 0;
  bool useColor1 = false;
  while (timePassed < ms) {
    if (useColor1) {
      TouchLED10.setColor(color1);
    } else {
      TouchLED10.setColor(color2);
    }
    useColor1 = !useColor1;
    wait(200, msec);
    timePassed = timePassed + 200;
  }
}

// Pin yếu = nháy đỏ 3 lần và báo chữ. Sau đó chương trình vẫn chạy tiếp.
bool batteryWarn(color colorAfter) {
  int battery = (int)Brain.Battery.capacity();
  if (battery > LOW_BATTERY_PCT) {
    return false;
  }
  Brain.Screen.setCursor(8, 1);
  Brain.Screen.print("LOW BATTERY %d%% - charge!  ", battery);
  for (int i = 0; i < BATTERY_FLASHES; i++) {
    TouchLED10.setColor(red);
    wait(150, msec);
    TouchLED10.setColor(black);
    wait(150, msec);
  }
  TouchLED10.setColor(colorAfter);
  return true;
}

// SlingShot và tay nâng: đưa về vị trí xuất phát
void prepareShooterAndArm() {
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print("1/3 Shooter pull-back (timed)...");

  Left.stop();
  Right.stop();
  shoot.stop();
  intake.stop();
  arm.stop();

  Left.setStopping(brake);
  Right.setStopping(brake);
  shoot.setStopping(brake);
  arm.setStopping(brake);
  intake.setStopping(coast);

  shoot.setMaxTorque(100.0, percent);
  arm.setMaxTorque(100.0, percent);
  intake.setMaxTorque(100.0, percent);

  shoot.setVelocity(100.0, percent);
  arm.setVelocity(100.0, percent);
  intake.setVelocity(100.0, percent);

  // SlingShot trước
  shoot.spin(forward);
  flashWait(PULL_MSEC, purple, black);
  shoot.stop(hold);
  wait(SETTLE_MSEC, msec);
  shooterLoaded = true;
  Brain.Screen.setCursor(2, 1);
  Brain.Screen.print("Shooter pulled back + holding");

  // Sau đó tay hạ xuống đáy. Vị trí đó là 0.
  Brain.Screen.setCursor(3, 1);
  Brain.Screen.print("2/3 Arm down to bottom...");
  arm.setPosition(0.0, degrees);
  arm.spin(reverse);
  wait(ARM_INIT_MS, msec);
  arm.stop(hold);
  wait(300, msec);

  double armTravel = fabs(arm.position(degrees));
  arm.setPosition(0.0, degrees);
  Brain.Screen.setCursor(4, 1);
  if (armTravel < 20.0) {
    Brain.Screen.print("WARNING: arm did not move");
  } else {
    Brain.Screen.print("Arm at bottom (%.0f deg), set to 0", armTravel);
  }
  mechanicsDone = true;
}

// Chỉ trả về true khi mọi mục kiểm tra đều đạt
bool startupSequence() {
  TouchLED10.setColor(purple);
  Brain.Screen.clearScreen();

  if (!mechanicsDone) {
    prepareShooterAndArm();
  }

  Brain.Screen.setCursor(5, 1);
  Brain.Screen.print("3/3 Reset + gyro (stay still)");
  TouchLED10.setColor(yellow);
  flashWait(600, yellow, black);

  // Đặt góc mọi motor về 0
  arm.setPosition(0.0, degrees);
  resetWheels();
  shootMotorA.setPosition(0.0, degrees);
  shootMotorB.setPosition(0.0, degrees);
  intake.setPosition(0.0, degrees);
  Left.setVelocity(0.0, percent);
  Right.setVelocity(0.0, percent);

  // Hiệu chỉnh gyro (robot phải đứng yên)
  BrainInertial.calibrate();
  bool lightOn = false;
  int waited = 0;
  while (BrainInertial.isCalibrating() && waited < 200) {   // tối đa khoảng 50 giây
    if (lightOn) {
      TouchLED10.setColor(yellow);
    } else {
      TouchLED10.setColor(black);
    }
    lightOn = !lightOn;
    wait(250, msec);
    waited = waited + 1;
  }
  zeroHeading();
  flashWait(400, yellow, black);

  // Kiểm tra kết quả
  bool gyroOk = waited < 200 && fabs(BrainInertial.rotation(degrees)) < 0.5;
  bool wheelsOk = fabs(Left.position(degrees)) < 5.0 && fabs(Right.position(degrees)) < 5.0;

  Brain.Screen.clearScreen();
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print("Shooter (timed): pulled back");
  Brain.Screen.setCursor(2, 1);
  Brain.Screen.print("Arm (timed)    : homed");
  Brain.Screen.setCursor(3, 1);
  if (gyroOk) {
    Brain.Screen.print("Gyro zero      : %s", "OK");
  } else {
    Brain.Screen.print("Gyro zero      : %s", "FAIL");
  }
  Brain.Screen.setCursor(4, 1);
  if (wheelsOk) {
    Brain.Screen.print("Drive encoders : %s", "OK");
  } else {
    Brain.Screen.print("Drive encoders : %s", "FAIL");
  }
  return gyroOk && wheelsOk;
}

// Thử lại cho đến khi mọi thứ OK
void startupUntilReady() {
  while (!startupSequence()) {
    Brain.Screen.setCursor(6, 1);
    Brain.Screen.print("Press EUp to retry");
    while (!Controller.ButtonEUp.pressing()) {
      flashWait(400, red, black);
    }
    while (Controller.ButtonEUp.pressing()) {
      wait(20, msec);
    }
  }
  Brain.Screen.setCursor(6, 1);
  Brain.Screen.print("ALL OK - READY");
  TouchLED10.setColor(green);
}


// ============================================================================
// PHẦN 5 : QUAY BẰNG GYRO
// ============================================================================

// Một lần thử quay tới "angle". Gần tới thì giảm tốc và dừng
// sớm một chút, vì robot đang chạy sẽ còn trôi tiếp.
void turnPass(double angle, double maxSpeed, int timeoutMs, double lead) {
  double oldHeading[5];               // 5 hướng gần nhất
  for (int i = 0; i < 5; i++) {
    oldHeading[i] = heading();
  }
  int index = 0;
  double lastPower = 0.0;
  int timePassed = 0;
  int stuckTime = 0;
  const double direction = signOf(angle - heading());   // +1 phải, -1 trái

  lastStopSpeed = 0.0;
  lastStopPlace = heading();

  while (timePassed < timeoutMs) {
    if (abortNow()) {
      break;
    }
    double now = heading();
    double mistake = angle - now;

    // tốc độ quay (độ mỗi giây), đo trong 50 ms
    double rate = (now - oldHeading[index]) * 1000.0 / (LOOP_MS * 5);
    oldHeading[index] = now;
    index = (index + 1) % 5;                  // % 5 làm cho nó chạy 0,1,2,3,4,0,1...
    double approach = rate * direction;       // + = đang quay về phía đích

    // Có gì đang chặn robot không?
    if (timePassed > 300 && fabs(rate) < 3.0) {
      stuckTime = stuckTime + LOOP_MS;
    } else {
      stuckTime = 0;
    }
    if (turnNudges == 0 && stuckTime >= 60 && fabs(mistake) < 4.0) {
      break;                                  // gần cột thì vậy là đủ gần
    }
    if (stuckTime >= 250) {
      break;                                  // bị chặn: thôi đẩy
    }

    // Nếu dừng bây giờ thì còn trôi thêm bao xa?
    double slide = 0.0;
    if (approach > 0.0) {
      slide = approach * lead;
    }
    bool arrived = fabs(mistake) <= TURN_TOL_DEG + slide;
    bool passed = mistake * direction < 0.0;
    if (arrived || passed) {
      if (approach > 0.0) {
        lastStopSpeed = approach;
      }
      lastStopPlace = now;
      break;
    }

    double tooFar = -mistake * direction;
    if (tooFar > turnPeakOver) {
      turnPeakOver = tooFar;
    }

    // Tốc độ: xa thì nhanh, gần thì chậm (đường cong căn bậc hai)
    double distanceLeft = fmax(0.0, fabs(mistake) - TURN_TOL_DEG);
    double speed = fmin(maxSpeed, TURN_MIN_SPEED + TURN_DECEL_GAIN * sqrt(distanceLeft));
    if (approach > 0.0) {
      speed = speed - KD_TURN * approach;     // phanh nhẹ nếu đang quay nhanh
    }
    speed = fmax(fmin(TURN_MIN_SPEED, maxSpeed), speed);
    double power = direction * speed;

    // Khởi động êm
    if (fabs(power) > fabs(lastPower) + TURN_ACCEL_STEP) {
      power = direction * (fabs(lastPower) + TURN_ACCEL_STEP);
    }
    lastPower = power;

    setDrive(power, -power);                  // hai bánh quay ngược chiều nhau = quay tại chỗ

    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }
  stopDrive();
}

// Quay về một hướng. 0 = hướng xuất phát, + = phải, - = trái.
void turnTo(double angle) {
  targetHeading = angle;
  const int startTime = timeNow();

  double firstMistake = angle - heading();
  int side = 0;                                   // 0 = đang quay phải
  if (firstMistake < 0.0) {
    side = 1;                                     // 1 = đang quay trái
  }
  const double direction = signOf(firstMistake);
  turnPeakOver = 0.0;

  int timeLimit = 1200 + (int)(fabs(firstMistake) * 20.0);
  turnPass(angle, TURN_MAX_SPEED, timeLimit, turnLead[side]);
  if (autoAborted) {
    return;
  }

  // turnPass đã lưu mấy giá trị này; chép lại trước khi có gì làm chúng thay đổi
  const double stopSpeed = lastStopSpeed;
  const double stopPlace = lastStopPlace;

  if (turnNudges == 0) {
    waitStill(60, 300);
  } else {
    waitStill(TURN_REST_MS, 300);
  }
  if (-(angle - heading()) * direction > turnPeakOver) {
    turnPeakOver = -(angle - heading()) * direction;
  }

  // HỌC: cắt điện rồi robot còn trôi bao xa?
  if (stopSpeed > 15.0) {
    double slid = (heading() - stopPlace) * direction;
    double measured = keepInside(slid / stopSpeed, TURN_LEAD_MAX);
    if (measured < 0.0) {
      measured = 0.0;
    }
    turnLead[side] = 0.4 * turnLead[side] + 0.6 * measured;
  }

  // Sửa nhẹ và chậm vài lần nếu vẫn còn lệch
  for (int i = 0; i < turnNudges; i++) {
    if (fabs(angle - heading()) <= TURN_FIX_TOL_DEG) {
      break;
    }
    turnPass(angle, TURN_NUDGE_SPEED, 250, 0.0);
    waitStill(TURN_REST_MS, 300);
  }
  logTurn(angle, angle - heading(), timeNow() - startTime);
}

// Quay phải thêm chừng này độ so với hướng đang nhắm
void turnRight(double amount) {
  turnTo(targetHeading + fabs(amount));
}


// ============================================================================
// PHẦN 6 : INTAKE, TAY NÂNG VÀ SLINGSHOT
// ============================================================================

// ---- Intake ----
void intakeOn() {
  intakeWanted = true;
  intake.setVelocity(100.0, percent);
  intake.spin(forward);
}

void intakeOff() {
  intakeWanted = false;
  intake.stop();
}

// ---- Tay nâng ----
void moveArmTo(double position, double speed, int timeoutMs) {
  arm.setVelocity(speed, percent);
  arm.spinToPosition(position, degrees, false);   // false = không đứng chờ ở dòng này

  int timePassed = 0;
  while (fabs(arm.position(degrees) - position) > ARM_TOL_DEG && timePassed < timeoutMs && !abortNow()) {
    wait(10, msec);
    timePassed = timePassed + 10;
  }
}

// Nâng lên và giữ (túi vàng số 1, và trước khi bắn)
void armUp() {
  if (autoAborted) {
    return;
  }
  moveArmTo(ARM_UP_POS, ARM_UP_SPEED, ARM_UP_TIMEOUT_MS);
  arm.stop(hold);
  armIsUp = true;
}

// Nâng lên và giữ (túi vàng số 2 và 3)
void armUpL4() {
  if (autoAborted) {
    return;
  }
  arm.setStopping(hold);
  moveArmTo(L4_ARM_UP_POS, 100.0, ARM_UP_TIMEOUT_MS);
  armIsUp = true;
}

// Bắt đầu hạ, nhưng trả về ngay khi tay đã tránh khỏi đường
void armDownStart() {
  if (autoAborted) {
    return;
  }
  arm.setStopping(hold);
  arm.setVelocity(100.0, percent);
  arm.spinToPosition(ARM_DOWN_POS, degrees, false);

  int timePassed = 0;
  while (arm.position(degrees) > ARM_CLEAR_DEG && timePassed < 1500 && !abortNow()) {
    wait(10, msec);
    timePassed = timePassed + 10;
  }
  armIsUp = false;
}

// Chờ cho tay xuống hẳn
void armDownWait() {
  int timePassed = 0;
  while (arm.position(degrees) > ARM_DOWN_POS + ARM_TOL_DEG && timePassed < 3000 && !abortNow()) {
    wait(10, msec);
    timePassed = timePassed + 10;
  }
}

// Nâng nhẹ trong lúc chạy tới cột (đang tắt: ARM_PRELIFT_DEG = 0)
void armPreLift() {
  if (autoAborted || ARM_PRELIFT_DEG <= 0.0) {
    return;
  }
  arm.setStopping(hold);
  arm.setVelocity(100.0, percent);
  arm.spinToPosition(ARM_PRELIFT_DEG, degrees, false);
}

// ---- SlingShot ----
// Phần này chạy như một TÁC VỤ thứ hai, cùng lúc với việc lái.
// Nhờ vậy robot vẫn chạy được trong lúc SlingShot kéo lại.

// Chờ, nhưng bỏ nếu F Down được bấm
void shooterWait(int ms) {
  int timePassed = 0;
  while (timePassed < ms && !abortNow()) {
    wait(10, msec);
    timePassed = timePassed + 10;
  }
}

int shooterBackground() {
  while (!autoAborted) {
    if (!shooterRequest) {        // chưa ai yêu cầu bắn
      wait(10, msec);
      continue;                   // quay lại đầu vòng lặp
    }
    shooterRequest = false;

    // BẮN
    shoot.setVelocity(100.0, percent);
    shoot.spin(reverse);
    shooterWait(RELEASE_MSEC);
    if (autoAborted) {
      break;
    }
    shoot.stop(coast);
    shooterLoaded = false;

    shooterWait(AFTER_SHOT_MSEC);
    if (autoAborted) {
      break;
    }

    // KÉO LẠI
    shoot.setVelocity(100.0, percent);
    shoot.spin(forward);
    shooterWait(RELOAD_MSEC);
    if (autoAborted) {
      break;
    }
    shoot.stop(hold);
    shooterLoaded = true;
    shooterBusy = false;
  }
  shoot.stop(hold);
  shooterBusy = false;
  return 0;
}


// ============================================================================
// PHẦN 7 : CHẠY
// ============================================================================

// ---------------- Mình đang ở đâu? (dùng khi chạy gần cột) -----------------
// Cộng quãng đã đi kể từ lần trước, theo hướng robot đang chỉ.
void trackPosition() {
  const double drivenMM = wheelPosition() / degPerMM();
  robotX = robotX + (drivenMM - countedMM) * cos(heading() * RAD);
  robotY = robotY + (drivenMM - countedMM) * sin(heading() * RAD);
  countedMM = drivenMM;
}

// Làm như trên, rồi đếm lại từ 0
void savePosition() {
  trackPosition();
  resetWheels();
  countedMM = 0.0;
}

// ---------------- Chạy thẳng gần cột ---------------------------------------
// distanceMM: + = tiến, - = lùi. speedPct: 100 = bình thường.
// Cũng dừng nếu bánh bị kẹt (đã chạm cột).
void driveNearTower(double distanceMM, double speedPct) {
  if (autoAborted) {
    return;
  }

  // Giữ hướng nào: hướng mình muốn, nếu đang gần hướng đó
  double holdHeading = heading();
  if (fabs(targetHeading - heading()) < 12.0) {
    holdHeading = targetHeading;
  }

  const double direction = signOf(distanceMM);
  const double goal = fabs(distanceMM) * degPerMM();
  savePosition();                            // đồng thời đặt lại bộ đếm bánh xe
  const double scale = speedPct / 100.0;
  double power = 0.0;
  double lastCheck = 0.0;
  double lastPosition = 0.0;
  int timePassed = 0;
  int stillTime = 0;
  const int timeLimit = 800 + (int)(fabs(distanceMM) * 8.0);

  while (timePassed < timeLimit && !abortNow()) {
    const double position = direction * wheelPosition();
    const double rate = (position - lastPosition) * 1000.0 / LOOP_MS;
    lastPosition = position;
    const double remaining = goal - position;
    if (remaining <= 2.0 + fmax(0.0, rate) * 0.02) {
      break;                                 // tới nơi
    }

    // Tăng tốc êm, gần cuối thì giảm
    double wanted = fmin(L4_DRIVE_SPEED, DRIVE_MIN_SPEED + 3.5 * sqrt(remaining));
    wanted = fmax(DRIVE_MIN_SPEED, scale * wanted);
    power = fmin(power + 8.0 * scale, wanted);

    // Bẻ lái bằng gyro
    const double steer = keepInside(L4_KP * (holdHeading - heading()), 6.0 + 0.2 * power);
    setDrive(direction * power + steer, direction * power - steer);

    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
    trackPosition();

    // Mình có đang đẩy vào vật gì không?
    if (fabs(position - lastCheck) > 4.0) {
      lastCheck = position;
      stillTime = 0;
    } else {
      stillTime = stillTime + LOOP_MS;
    }
    if (stillTime >= L4_FAST_STALL_MS) {
      break;
    }
  }
  stopDrive();
}

void forwardNearTower(double mm_)  { driveNearTower(fabs(mm_), 100.0); }
void forwardToTower(double mm_)    { driveNearTower(fabs(mm_), L4_TOWER_SPEED); }  // nhẹ tay, để túi không rơi
void backwardNearTower(double mm_) { driveNearTower(-fabs(mm_), 100.0); }

// Quay phải theo độ thật. Trả lại hướng mình có trước đó.
double gyroTurnRight(double amount) {
  const double before = heading();
  if (autoAborted) {
    return before;
  }
  savePosition();
  targetHeading = before;
  turnRight(amount);
  savePosition();
  return before;
}

// Quay về một hướng. Nếu vướng cột thì lùi lại rồi thử lại.
void gyroTurnBackTo(double direction) {
  if (autoAborted) {
    return;
  }
  savePosition();
  turnTo(direction);
  savePosition();
  if (autoAborted || fabs(direction - heading()) < 6.0) {
    return;                                  // thành công
  }
  backwardNearTower(30);
  pauseMs(100);
  if (!autoAborted) {
    turnTo(direction);
  }
  savePosition();
}

// ---------------- Ba động tác drivetrain đơn giản (trước túi màu số 1) -----
// Chờ đến khi drivetrain chạy xong, hoặc bị kẹt
void blockWait() {
  double lastLeft = Left.position(degrees);
  double lastRight = Right.position(degrees);
  int timePassed = 0;
  int stillTime = 0;
  while (timePassed < 4000 && !abortNow()) {
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
    if (timePassed >= 50 && BlockDrive.isDone()) {
      return;
    }
    double nowLeft = Left.position(degrees);
    double nowRight = Right.position(degrees);
    if (fabs(nowLeft - lastLeft) > 1.0 || fabs(nowRight - lastRight) > 1.0) {
      lastLeft = nowLeft;
      lastRight = nowRight;
      stillTime = 0;
    } else {
      stillTime = stillTime + LOOP_MS;
    }
    if (stillTime >= L4_STALL_MS) {
      break;
    }
  }
  stopDrive();
}

void blockDrive(directionType direction, double distanceMM) {
  if (autoAborted) {
    return;
  }
  BlockDrive.setDriveVelocity(L4_DRIVE_SPEED, percent);
  BlockDrive.driveFor(direction, distanceMM, mm, false);
  blockWait();
}

void blockTurn(turnType direction, double amount) {
  if (autoAborted) {
    return;
  }
  BlockDrive.setTurnVelocity(BLOCK_TURN_SPEED, percent);
  BlockDrive.turnFor(direction, amount, degrees, false);
  blockWait();
}

// ---------------- Chạy dọc tường --------------------------------------------
// Hướng song song với tường: 90 độ bên trái so với lúc xuất phát
double wallHeading() {
  return -90.0 + WALL_TRIM_DEG - headingBase;
}

// Gọi hàm này trước mỗi lần chạy dọc tường
void wallStart() {
  resetWheels();
  wallLastPos = 0.0;
  wallI = 0.0;
  wallLean = keepInside(wallHeading() - heading(), WALL_LEAN_MAX);
  for (int i = 0; i < 5; i++) {
    wallOld[i] = heading();
  }
  wallIndex = 0;
}

// Một bước bẻ lái nhỏ (mỗi 10 ms). direction +1 tiến, -1 lùi.
void wallSteer(double direction, double speed) {
  const double now = heading();
  const double position = wheelPosition();
  const double stepMM = (position - wallLastPos) / degPerMM();
  wallLastPos = position;

  // Đoán khoảng cách tới tường dựa theo hướng mình đã chỉ
  wallGap = wallGap - stepMM * sin((wallHeading() - now) * RAD);
  wallGap = fmin(30.0, fmax(0.0, wallGap));

  // Cho đầu đi trước nghiêng nhẹ vào tường
  const double want = direction * fmin(WALL_LEAN_MAX, WALL_LEAN_DEG + WALL_GAP_GAIN * wallGap);
  wallLean = wallLean + keepInside(want - wallLean, WALL_LEAN_STEP);

  // Mình đang quay nhanh cỡ nào?
  const double rate = (now - wallOld[wallIndex]) * 1000.0 / (LOOP_MS * 5);
  wallOld[wallIndex] = now;
  wallIndex = (wallIndex + 1) % 5;

  // Lái PID: P = độ lệch hiện tại, I = độ lệch cộng dồn, D = tốc độ quay
  const double mistake = wallHeading() - wallLean - now;
  if (fabs(stepMM) > 0.5 && fabs(mistake) < 6.0) {
    wallI = keepInside(wallI + WALL_KI * mistake * (LOOP_MS / 1000.0), WALL_I_MAX);
  }
  double steer = WALL_KP * mistake - WALL_KD * rate + wallI;
  steer = keepInside(steer, fmin(WALL_STEER_MAX, 4.0 + 0.25 * speed));

  // Bẻ lái bằng cách làm chậm MỘT bên (motor không chạy nhanh hơn được nữa)
  double leftSpeed = direction * speed + steer;
  double rightSpeed = direction * speed - steer;
  leftSpeed = leftSpeed - direction * fabs(steer);
  rightSpeed = rightSpeed - direction * fabs(steer);
  setDrive(leftSpeed, rightSpeed);
}

// Chạy dọc tường. distanceMM > 0 thì đi đúng quãng đó, không thì chạy trong "ms".
void wallMove(double direction, double distanceMM, int ms) {
  if (autoAborted) {
    return;
  }
  const double goal = distanceMM * degPerMM();
  wallStart();
  int timeLimit = ms;
  if (distanceMM > 0.0) {
    timeLimit = 1500 + (int)(distanceMM * 6.0);
  }
  double speed = 0.0;
  double lastCheck = 0.0;
  int timePassed = 0;
  int stillTime = 0;
  while (timePassed < timeLimit && !abortNow()) {
    const double position = direction * wheelPosition();
    if (distanceMM > 0.0 && position >= goal) {
      break;
    }
    speed = fmin(speed + WALL_ACCEL_STEP, WALL_SPEED);   // khởi động êm
    wallSteer(direction, speed);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;

    if (fabs(position - lastCheck) > 1.0) {
      lastCheck = position;
      stillTime = 0;
    } else {
      stillTime = stillTime + LOOP_MS;
    }
    if (distanceMM > 0.0 && stillTime >= L4_STALL_MS) {
      break;                                             // bị chặn
    }
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();
}

void wallForward(double mm_)  { wallMove(1.0, mm_, 0); }
void wallBackward(double mm_) { wallMove(-1.0, mm_, 0); }
void wallForwardTime(int ms)  { wallMove(1.0, 0.0, ms); }

// Quay phải, nhưng dừng hơi trước khi song song (mũi còn hướng vào tường)
void turnRightToWall() {
  if (autoAborted) {
    return;
  }
  const double aim = wallHeading() - WALL_IN_DEG;
  turnTo(aim);
  if (!autoAborted && fabs(aim - heading()) > 6.0) {
    turnTo(aim);                          // thử lại một lần
  }
}

// Áp vào tường: bắt đầu nghiêng một góc, kết thúc gần song song
void wallForwardIn(double distanceMM) {
  if (autoAborted) {
    return;
  }
  const double goal = distanceMM * degPerMM();
  resetWheels();
  const int timeLimit = 1500 + (int)(distanceMM * 8.0);
  double speed = 0.0;
  double lastCheck = 0.0;
  int timePassed = 0;
  int stillTime = 0;
  while (timePassed < timeLimit && !abortNow()) {
    const double position = wheelPosition();
    if (position >= goal) {
      break;
    }
    const double partLeft = 1.0 - keepInside(position / goal, 1.0);   // 1 lúc đầu, 0 lúc cuối
    const double lean = WALL_IN_END_DEG + (WALL_IN_DEG - WALL_IN_END_DEG) * partLeft;
    speed = fmin(speed + DRIVE_ACCEL_STEP, WALL_IN_SPEED);
    const double steer = keepInside(WALL_IN_KP * (wallHeading() - lean - heading()), WALL_IN_STEER);
    setDrive(speed + steer, speed - steer);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;

    if (fabs(position - lastCheck) > 1.0) {
      lastCheck = position;
      stillTime = 0;
    } else {
      stillTime = stillTime + LOOP_MS;
    }
    if (stillTime >= L4_STALL_MS) {
      break;
    }
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();
  wallGap = 15.0;
}

// ---------------- Bắn -------------------------------------------------------
// Trong lúc chờ SlingShot, vẫn lùi dọc tường nếu được yêu cầu
void keepBackingIfNeeded() {
  if (wallReverse) {
    wallSteer(-1.0, WALL_SPEED);
  }
}

void shootAndReload() {
  if (autoAborted) {
    return;
  }
  autoStatus("SHOOT ASYNC");
  if (ARM_UP_FOR_SHOOT && !armIsUp) {
    armUp();
  }

  // Chờ đến khi SlingShot đã kéo xong và đang rảnh
  while ((shooterBusy || !shooterLoaded) && !abortNow()) {
    keepBackingIfNeeded();
    wait(10, msec);
  }
  if (autoAborted) {
    return;
  }

  // Bảo tác vụ bắn hãy bắn
  shooterBusy = true;
  intake.stop();
  shooterRequest = true;

  // Chờ túi bay ra
  const int shotTime = timeNow();
  while (timeNow() - shotTime < SHOT_OUT_MS && !abortNow()) {
    keepBackingIfNeeded();
    wait(10, msec);
  }
  if (autoAborted) {
    return;
  }
  pauseMs(NEXT_MOVE_AFTER_FIRE_MS);
  if (!autoAborted && intakeWanted) {
    intakeOn();
  }
}

// Lùi dọc tường một quãng, rồi lùi thêm một lúc, và bắn khi vẫn đang lùi
void backAndShoot(double distanceCM, int extraMs) {
  if (autoAborted) {
    return;
  }
  wallStart();
  double speed = 0.0;
  const double goal = fabs(distanceCM) * 10.0 * degPerMM();    // 1 cm = 10 mm
  const int timeLimit = 1500 + (int)(fabs(distanceCM) * 60.0);
  int timePassed = 0;

  // Phần A: quãng đường
  while (!abortNow() && timePassed < timeLimit) {
    double travel = (fabs(Left.position(degrees)) + fabs(Right.position(degrees))) / 2.0;
    if (travel >= goal) {
      break;
    }
    speed = fmin(speed + WALL_ACCEL_STEP, WALL_SPEED);
    wallSteer(-1.0, speed);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }
  if (abortNow() || timePassed >= timeLimit) {    // có gì đó sai: dừng
    autoAborted = true;
    stopDrive();
    return;
  }

  // Phần B: thời gian lùi thêm
  timePassed = 0;
  while (!abortNow() && timePassed < extraMs) {
    speed = fmin(speed + WALL_ACCEL_STEP, WALL_SPEED);
    wallSteer(-1.0, speed);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }

  // Phần C: bắn trong lúc vẫn lùi
  wallReverse = true;
  if (!autoAborted) {
    shootAndReload();
  }
  wallReverse = false;
  stopDrive();
  targetHeading = heading();
}


// ============================================================================
// PHẦN 8 : NHỚ VỊ TRÍ CỦA CỘT
// ============================================================================
// Khi robot chạm cột, mình lưu lại vị trí đó. Sau này có thể ngắm lại.

void rememberTower(double distanceMM) {
  savePosition();
  towerDist = distanceMM;
  towerX = robotX + distanceMM * cos(heading() * RAD);
  towerY = robotY + distanceMM * sin(heading() * RAD);
}

// Cột nằm ở hướng nào? (atan2 cho biết góc tới một điểm)
double towerHeading() {
  return atan2(towerY - robotY, towerX - robotX) / RAD;
}

// Còn bao nhiêu mm thì chạm cột? (Pythagore: a*a + b*b = c*c)
double towerGap() {
  const double dx = towerX - robotX;
  const double dy = towerY - robotY;
  return sqrt(dx * dx + dy * dy) - towerDist;
}


// ============================================================================
// PHẦN 9 : KẾ HOẠCH   <-- toàn bộ đường đi, từng bước một
// ============================================================================

// ---- Túi vàng số 1: đã có sẵn trên robot ----
void placeGoldBag1() {
  stepPause("P1 fwd 10cm", 0);
  forwardNearTower(92);
  pauseMs(L4_PAUSE_MS);

  turnNudges = 0;                          // không sửa chậm: tiết kiệm thời gian

  stepPause("P1 LEFT 40", 0);
  if (!autoAborted) {
    turnTo(-40);
  }
  armPreLift();

  stepPause("P1 fwd to post", 0);
  forwardToTower(L4_1_FWD_MM);
  pauseMs(L4_PAUSE_MS);

  stepPause("P1 arm UP", 0);
  armUp();
}

// ---- Túi vàng số 2 ----
void placeGoldBag2() {
  rememberTower(L4_2_TOWER_DIST);          // lúc này đang chạm cột

  stepPause("L4#1 arm DOWN", L4_PAUSE_MS);
  armDownStart();

  stepPause("L4#2 back 30+", 0);
  backwardNearTower(30 + L4_2_EXTRA_BACK);
  if (!autoAborted) {
    intakeOn();                            // lần đầu tiên intake chạy
  }
  pauseMs(L4_PAUSE_MS);

  stepPause("L4#2 RIGHT gyro", 0);
  const double towerSideHeading = gyroTurnRight(L4_2_TURN_DEG);
  armDownWait();

  stepPause("L4#2 fwd 120+ pick", 0);      // chạy vào túi
  forwardNearTower(120 + L4_2_EXTRA_BACK);
  pauseMs(L4_PICK_WAIT_MS);

  stepPause("L4#2 back 130+", 0);
  backwardNearTower(130 + L4_2_EXTRA_BACK + L4_2_CLEAR_BACK);
  pauseMs(L4_PAUSE_MS);

  // Ngắm về cột, nhưng không lệch hơn 20 độ so với hướng cũ
  savePosition();
  const double aim = towerSideHeading + keepInside(towerHeading() - towerSideHeading, 20.0) + L4_2_AIM_OFF;

  stepPause("L4#2 LEFT aim tower", 0);
  gyroTurnBackTo(aim);
  armPreLift();

  stepPause("L4#2 fwd to tower", 0);
  forwardToTower(fmin(160.0, fmax(60.0, towerGap() + L4_2_PUSH_MM)));
  intakeOff();
  pauseMs(L4_PAUSE_MS);
  rememberTower(TOWER_DIST_MM);

  stepPause("L4#2 arm UP", 0);
  armUpL4();
  pauseMs(L4_ARM_HOLD_MS);                 // để túi trượt ra

  stepPause("L4#2 arm DOWN", 0);
  armDownStart();
}

// ---- Túi vàng số 3 ----
void placeGoldBag3() {
  if (!autoAborted) {
    intakeOn();
  }
  stepPause("L4#3 back 75", 0);
  backwardNearTower(L4_3_BACK_MM);
  pauseMs(L4_PAUSE_MS);

  stepPause("L4#3 RIGHT gyro", 0);
  gyroTurnRight(L4_3_TURN_DEG);
  armDownWait();

  stepPause("L4#3 fwd 80+ pick", 0);
  forwardNearTower(80 + L4_3_EXTRA_FWD_PICK);
  pauseMs(L4_3_PICK_WAIT_MS);

  stepPause("L4#3 back 80+", 0);
  backwardNearTower(80 + L4_3_EXTRA_FWD_PICK + L4_3_CLEAR_BACK);
  pauseMs(L4_PAUSE_MS);

  savePosition();
  stepPause("L4#3 LEFT aim tower", 0);
  gyroTurnBackTo(towerHeading() + L4_3_AIM_OFF);
  armPreLift();

  stepPause("L4#3 fwd to tower", 0);
  forwardToTower(fmin(160.0, fmax(40.0, towerGap() + L4_3_PUSH_MM)));
  intakeOff();
  pauseMs(L4_PAUSE_MS);

  stepPause("L4#3 arm UP (stays)", 0);
  armUpL4();
  pauseMs(L4_ARM_HOLD_MS);
}

// ---- Ra tường lấy túi màu số 1 (tay vẫn ĐỂ CAO) ----
void collectColorBag1() {
  if (!autoAborted) {
    intakeOn();
  }
  stepPause("BAG1 back 80+", 0);
  blockDrive(reverse, 80 + BAG1_EXTRA_BACK);
  pauseMs(100);

  stepPause("BAG1 LEFT", 0);
  blockTurn(left, BAG1_LEFT_DEG);
  pauseMs(100);

  stepPause("BAG1 fwd 130", 0);
  blockDrive(forward, 130);
  pauseMs(100);

  stepPause("BAG1 RIGHT to wall", 0);
  turnRightToWall();

  stepPause("BAG1 fwd onto wall", 0);
  wallForwardIn(BAG1_FWD_MM);
  pauseMs(100);

  if (!autoAborted) {
    intakeOn();
  }
  stepPause("BAG1 load wait", BAG1_LOAD_WAIT_MS);
  stepPause("BAG1 back 200", 0);
  wallBackward(200);
  turnNudges = TURN_NUDGES;                // bật lại việc sửa góc
}

// ---- Bắn túi màu số 1, rồi lấy và bắn túi màu số 2 ----
void shootColorBags1and2() {
  stepPause("P2 extra back+fire1", 0);
  backAndShoot(0, BACK_EXTRA_1_MS);

  stepPause("P2 fwd 40cm", 0);
  wallForward(400);                        // lấy túi màu số 2
  stepPause("P2 wait bag 2", BAG2_WAIT_MS);

  stepPause("P2 fwd 300 before #2", 0);    // lấy thêm một chút đà
  wallForwardTime(SECOND_SHOT_FWD_MS);

  stepPause("P2 back40 + fire2", 0);
  backAndShoot(40, BACK_EXTRA_2_MS);
}

// ---- Tiếp tục lấy và bắn cho đến khi bị dừng ----
void repeatShooting() {
  int round_ = 0;
  while (!autoAborted) {
    if (AUTO_TIME_LIMIT_MS > 0 && timeNow() - autoStartMs >= AUTO_TIME_LIMIT_MS) {
      break;
    }
    if (SPAM_MAX_CYCLES > 0 && round_ >= SPAM_MAX_CYCLES) {
      break;
    }
    round_ = round_ + 1;

    char label[40];
    sprintf(label, "P3 #%d fwd 55cm+300", round_);
    stepPause(label, 0);
    wallForward(SPAM_FWD_CM * 10.0);
    wallForwardTime(SPAM_FWD_EXTRA_MS);

    sprintf(label, "P3 #%d wait", round_);
    stepPause(label, SPAM_DELAY_MS);

    sprintf(label, "P3 #%d back+shoot", round_);
    stepPause(label, 0);
    backAndShoot(SPAM_BACK_CM, SPAM_BACK_EXTRA_MS);
  }
}

void abortEverything() {
  Left.stop(brake);
  Right.stop(brake);
  intake.stop();
  shoot.stop(hold);
  arm.stop(hold);
}

void autoRoutine() {
  // ---- chuẩn bị bộ nhớ ----
  autoRunning = true;
  autoAborted = false;
  autoStartMs = timeNow();
  shooterRequest = false;
  shooterBusy = false;
  task shooterThread(shooterBackground);   // khởi động tác vụ bắn
  TouchLED10.setColor(red);
  Brain.Screen.clearScreen();
  logRow = 2;
  stepNumber = 0;
  zeroHeading();
  headingBase = 0.0;
  driveSpeedNow = DRIVE_MAX_SPEED;
  intakeOff();                             // tắt cho đến khi đặt xong túi vàng số 1

  // ---- ĐƯỜNG ĐI ----
  placeGoldBag1();
  placeGoldBag2();
  placeGoldBag3();
  collectColorBag1();
  shootColorBags1and2();
  repeatShooting();

  // ---- xong (hoặc đã bị dừng) ----
  if (autoAborted) {
    abortEverything();
  }
  autoRunning = false;
  Brain.Screen.setCursor(1, 1);
  if (autoAborted) {
    Brain.Screen.print("AUTO ABORTED. Restart.     ");
  } else {
    Brain.Screen.print("AUTO DONE. Restart.        ");
  }

  // Nháy mãi: đỏ = đã dừng, tím = đã xong
  bool lightOn = true;
  while (true) {
    if (!lightOn) {
      TouchLED10.setColor(black);
    } else if (autoAborted) {
      TouchLED10.setColor(red);
    } else {
      TouchLED10.setColor(purple);
    }
    lightOn = !lightOn;
    wait(300, msec);
  }
}


// ============================================================================
// PHẦN 10 : CHƯƠNG TRÌNH BẮT ĐẦU TỪ ĐÂY
// ============================================================================
int main() {
  vexcodeInit();
  TouchLED10.setColor(purple);
  initDrive();
  batteryWarn(purple);
  startupUntilReady();          // kết thúc bằng đèn XANH

  Brain.Screen.setCursor(7, 1);
  Brain.Screen.print("Touch the LED to START   ");
  int lastBatteryCheck = timeNow();
  while (!TouchLED10.pressing()) {
    if (timeNow() - lastBatteryCheck >= BATTERY_REPEAT_MS) {
      lastBatteryCheck = timeNow();
      batteryWarn(green);
    }
    wait(20, msec);
  }
  while (TouchLED10.pressing()) {   // bắt đầu khi nhấc tay ra
    wait(20, msec);
  }
  autoRoutine();
  return 0;
}


// ============================================================================
// PHẦN 11 : ĐỒ DỰ PHÒNG  -  ĐƯỜNG ĐI KHÔNG DÙNG (có thể bỏ qua phần này)
// Cách di chuyển cũ hoặc thêm, giữ lại để không mất code. main() không gọi tới.
// ============================================================================

// ---- cài đặt thêm cho đồ dự phòng ----
const double DRIVE_DECEL_GAIN = 2.7;
const double KP_HEAD          = 1.8;
const double KD_HEAD          = 2.0;
const double KI_HEAD          = 0.02;
const double HEAD_TRIM_MAX    = 0.15;
const double KI_HEAD_FAST     = 2.0;
const double HEAD_I_MAX       = 6.0;
const double MAX_HEAD_CORR    = 25.0;
const double DRIVE_LEAD_MAX   = 0.30;
const double DIST_TOL_MM      = 5.0;
const double DIST_FIX_MM      = 15.0;
const double DRIVE_FIX_SPEED  = 20.0;
const bool   RECAL_FULL_GYRO  = false;
const bool   RECAL_AFTER_TURN = true;
const double SPEED_SLOW       = 50.0;
const double SPEED_MID        = 80.0;
const double SPEED_FAST       = 100.0;
const double BIAS_LEFT        = 80.0;
const double BIAS_RIGHT       = 100.0;
const double BIAS_COAST_S     = 0.05;
const double ARC_TURN_LEAD_S  = 0.06;

void logDrive(double distanceMM, double mistakeMM, double mistakeHeading) {
  Brain.Screen.setCursor(logRow, 1);
  Brain.Screen.print("DRV %5.0f d%.0f h%.1f      ", distanceMM, mistakeMM, mistakeHeading);
  nextLogRow();
  showLearned();
}

void turnLeft(double amount) {
  turnTo(targetHeading - fabs(amount));
}

void intakeReverse() {
  intake.setVelocity(100.0, percent);
  intake.spin(reverse);
}

void armDown() {
  if (autoAborted) {
    return;
  }
  moveArmTo(ARM_DOWN_POS, 100.0, ARM_DOWN_TIMEOUT_MS);
  arm.setStopping(hold);
  arm.setVelocity(100.0, percent);
  arm.spinToPosition(0.0, degrees, false);
  armIsUp = false;
}

// ---- Chạy thẳng, có học thời gian "dừng sớm" ----
// Một lần thử. Lưu lại tốc độ và vị trí lúc dừng.
void drivePass(double goalDeg, double maxSpeed, int timeoutMs, double lead) {
  const double tolerance = DIST_TOL_MM * degPerMM();
  double oldMistake[5];
  double oldPosition[5];
  const double startPosition = wheelPosition();
  for (int i = 0; i < 5; i++) {
    oldMistake[i] = targetHeading - heading();
    oldPosition[i] = startPosition;
  }
  int index = 0;
  double lastPower = 0.0;
  double headingSum = 0.0;
  int timePassed = 0;
  const double direction = signOf(goalDeg - startPosition);
  lastStopSpeed = 0.0;
  lastStopPlace = startPosition;

  while (timePassed < timeoutMs) {
    if (abortNow()) {
      break;
    }
    double position = wheelPosition();
    double mistake = goalDeg - position;
    double headingMistake = targetHeading - heading();

    double rate = (position - oldPosition[index]) * 1000.0 / (LOOP_MS * 5);
    oldPosition[index] = position;
    double approach = rate * direction;

    double slide = 0.0;
    if (approach > 0.0) {
      slide = approach * lead;
    }
    if (fabs(mistake) <= tolerance + slide || mistake * direction < 0.0) {
      if (approach > 0.0) {
        lastStopSpeed = approach;
      }
      lastStopPlace = position;
      break;
    }

    double remaining = fmax(0.0, fabs(mistake) - tolerance);
    double power = direction * fmin(maxSpeed, DRIVE_MIN_SPEED + DRIVE_DECEL_GAIN * sqrt(remaining));
    if (fabs(power) > fabs(lastPower) + DRIVE_ACCEL_STEP) {
      power = direction * (fabs(lastPower) + DRIVE_ACCEL_STEP);
    }
    lastPower = power;

    double headingRate = (headingMistake - oldMistake[index]) / 5;
    oldMistake[index] = headingMistake;
    index = (index + 1) % 5;

    if (fabs(headingMistake) < 6.0) {
      headTrim = keepInside(headTrim + KI_HEAD * headingMistake * signOf(power) * (LOOP_MS / 1000.0), HEAD_TRIM_MAX);
      headingSum = keepInside(headingSum + KI_HEAD_FAST * headingMistake * (LOOP_MS / 1000.0), HEAD_I_MAX);
    }
    double steer = KP_HEAD * headingMistake + KD_HEAD * headingRate + headingSum + headTrim * power;
    steer = keepInside(steer, fmin(MAX_HEAD_CORR, 6.0 + 0.4 * fabs(power)));

    setDrive(power + steer, power - steer);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }
  stopDrive();
}

void driveStraight(double distanceMM, double maxSpeed) {
  const double goalDeg = distanceMM * degPerMM();
  int side = 0;
  if (distanceMM < 0.0) {
    side = 1;
  }
  const double direction = signOf(distanceMM);
  resetWheels();

  drivePass(goalDeg, maxSpeed, 1500 + (int)(fabs(distanceMM) * 5.0), driveLead[side]);
  if (autoAborted) {
    return;
  }
  const double stopSpeed = lastStopSpeed;
  const double stopPlace = lastStopPlace;
  wait(DRIVE_REST_MS, msec);

  double position = wheelPosition();
  if (stopSpeed > 60.0) {
    double slid = (position - stopPlace) * direction;
    double measured = keepInside(slid / stopSpeed, DRIVE_LEAD_MAX);
    if (measured < 0.0) {
      measured = 0.0;
    }
    driveLead[side] = 0.5 * driveLead[side] + 0.5 * measured;
  }

  double mistake = goalDeg - position;
  if (mistake * direction > DIST_FIX_MM * degPerMM()) {
    drivePass(goalDeg, DRIVE_FIX_SPEED, 700, 0.0);
    wait(DRIVE_REST_MS, msec);
    mistake = goalDeg - wheelPosition();
  }
  logDrive(distanceMM, mistake / degPerMM(), targetHeading - heading());
  wait(MOVE_PAUSE_MS, msec);
}

void driveForward(double mm_)  { driveStraight(fabs(mm_), DRIVE_MAX_SPEED); }
void driveBackward(double mm_) { driveStraight(-fabs(mm_), DRIVE_MAX_SPEED); }

void goForwardCM(double cm) {
  if (!autoAborted) {
    driveStraight(fabs(cm) * 10.0, driveSpeedNow);
  }
}

void goBackwardCM(double cm) {
  if (!autoAborted) {
    driveStraight(-fabs(cm) * 10.0, driveSpeedNow);
  }
}

// ---- Chạy theo thời gian. holdHeading = true: gyro giữ cho robot thẳng ----
void moveTimed(int ms, double leftPct, double rightPct, bool holdHeading) {
  if (autoAborted) {
    return;
  }
  double leftNow = 0.0;
  double rightNow = 0.0;
  int timePassed = 0;
  while (timePassed < ms && !abortNow()) {
    leftNow = leftNow + keepInside(leftPct - leftNow, DRIVE_ACCEL_STEP);
    rightNow = rightNow + keepInside(rightPct - rightNow, DRIVE_ACCEL_STEP);
    double leftSpeed = leftNow;
    double rightSpeed = rightNow;
    if (holdHeading) {
      double power = (leftNow + rightNow) / 2.0;
      double steer = KP_HEAD * (targetHeading - heading()) + headTrim * power;
      steer = keepInside(steer, fmin(MAX_HEAD_CORR, 6.0 + 0.4 * fabs(power)));
      leftSpeed = leftSpeed + steer;
      rightSpeed = rightSpeed - steer;
    }
    setDrive(leftSpeed, rightSpeed);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  if (!holdHeading) {
    targetHeading = heading();
  }
}

void forwardTime(int ms)  { moveTimed(ms, driveSpeedNow, driveSpeedNow, true); }
void backwardTime(int ms) { moveTimed(ms, -driveSpeedNow, -driveSpeedNow, false); }

// ---- Chạy đường cong cho đến khi bánh lăn được "cm" ----
void arcCM(double cm, double leftPct, double rightPct) {
  if (autoAborted) {
    return;
  }
  resetWheels();
  const double goal = fabs(cm) * 10.0 * degPerMM();
  double leftNow = 0.0;
  double rightNow = 0.0;
  int timePassed = 0;
  const int timeLimit = 1500 + (int)(fabs(cm) * 60.0);
  while (timePassed < timeLimit && !abortNow()) {
    double position = fabs(Left.position(degrees) + Right.position(degrees)) / 2.0;
    if (position >= goal) {
      break;
    }
    leftNow = leftNow + keepInside(leftPct - leftNow, DRIVE_ACCEL_STEP);
    rightNow = rightNow + keepInside(rightPct - rightNow, DRIVE_ACCEL_STEP);
    setDrive(leftNow, rightNow);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();
}

// ---- Đi một quãng với tốc độ bánh cố định, không dùng gyro. cm < 0 = lùi ----
void rawMoveCM(double cm, double leftPct, double rightPct) {
  if (autoAborted) {
    return;
  }
  resetWheels();
  const double direction = signOf(cm);
  const double goal = fabs(cm) * 10.0 * degPerMM();
  double oldPosition[5];
  for (int i = 0; i < 5; i++) {
    oldPosition[i] = 0.0;
  }
  int index = 0;
  double leftNow = 0.0;
  double rightNow = 0.0;
  int timePassed = 0;
  const int timeLimit = 1500 + (int)(fabs(cm) * 60.0);
  while (timePassed < timeLimit && !abortNow()) {
    double position = fabs(Left.position(degrees) + Right.position(degrees)) / 2.0;
    double rate = (position - oldPosition[index]) * 1000.0 / (LOOP_MS * 5);
    oldPosition[index] = position;
    index = (index + 1) % 5;
    if (position + fmax(0.0, rate) * BIAS_COAST_S >= goal) {
      break;
    }
    leftNow = leftNow + keepInside(direction * leftPct - leftNow, DRIVE_ACCEL_STEP);
    rightNow = rightNow + keepInside(direction * rightPct - rightNow, DRIVE_ACCEL_STEP);
    setDrive(leftNow, rightNow);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();
}

void biasMoveCM(double cm)     { rawMoveCM(cm, BIAS_LEFT, BIAS_RIGHT); }
void biasForward(double cm)    { biasMoveCM(fabs(cm)); }
void biasBackward(double cm)   { biasMoveCM(-fabs(cm)); }
void biasBackwardTime(int ms)  { moveTimed(ms, -BIAS_LEFT, -BIAS_RIGHT, false); }

// ---- Chạy cong đến khi gyro quay đủ "amount" độ (- trái, + phải) ----
void arcToHeading(double amount, double leftPct, double rightPct) {
  if (autoAborted) {
    return;
  }
  const double start = heading();
  const double goal = start + amount;
  const double direction = signOf(amount);
  double oldHeading[5];
  for (int i = 0; i < 5; i++) {
    oldHeading[i] = start;
  }
  int index = 0;
  double leftNow = 0.0;
  double rightNow = 0.0;
  int timePassed = 0;
  const int timeLimit = 1500 + (int)(fabs(amount) * 40.0);
  while (timePassed < timeLimit && !abortNow()) {
    double now = heading();
    double rate = (now - oldHeading[index]) * 1000.0 / (LOOP_MS * 5);
    oldHeading[index] = now;
    index = (index + 1) % 5;
    double toGo = (goal - now) * direction;
    double slide = fmax(0.0, rate * direction) * ARC_TURN_LEAD_S;
    if (toGo <= slide + 1.0) {
      break;
    }
    leftNow = leftNow + keepInside(leftPct - leftNow, DRIVE_ACCEL_STEP);
    rightNow = rightNow + keepInside(rightPct - rightNow, DRIVE_ACCEL_STEP);
    setDrive(leftNow, rightNow);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }
  stopDrive();
  wait(DRIVE_REST_MS + 150, msec);
  Brain.Screen.setCursor(logRow, 1);
  Brain.Screen.print("ARC %4.0f got %.1f       ", amount, heading() - start);
  nextLogRow();
  targetHeading = heading();
}

// ---- Đặt gyro về 0 lần nữa (có thể hiệu chỉnh lại) ----
void resetCalibrateGyro() {
  if (autoAborted) {
    return;
  }
  autoStatus("RESET GYRO");
  stopDrive();
  if (RECAL_FULL_GYRO) {
    BrainInertial.calibrate();
    int waited = 0;
    while (BrainInertial.isCalibrating() && waited < 200 && !abortNow()) {
      wait(50, msec);
      waited = waited + 1;
    }
  }
  headingBase = headingBase + heading();
  zeroHeading();
  resetWheels();
}

void turnLeftDeg(double amount) {
  if (autoAborted) {
    return;
  }
  turnLeft(amount);
  if (RECAL_AFTER_TURN) {
    resetCalibrateGyro();
  }
}

void turnRightDeg(double amount) {
  if (autoAborted) {
    return;
  }
  turnRight(amount);
  if (RECAL_AFTER_TURN) {
    resetCalibrateGyro();
  }
}
