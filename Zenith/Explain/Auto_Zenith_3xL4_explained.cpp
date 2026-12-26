// ==========================================================================
//  ZENITH 8386C - CHƯƠNG TRÌNH TỰ ĐỘNG (Auto): ĐẶT 3 TÚI LÊN L4, RỒI BẮN L3 TỚI HẾT GIỜ
//  Phần sau dấu // là ghi chú cho người đọc. Robot bỏ qua phần này.
//  ★ dễ   ★★ vừa   ★★★ khó
//
//  MỤC LỤC:
//    Phần  1  ★    Thư viện và cổng cắm
//    Phần  2  ★    Bảng số cài đặt
//    Phần  3  ★    Những điều robot cần nhớ (biến)
//    Phần  4  ★    Hàm nhỏ dùng chung
//    Phần  5  ★★   Kiểm tra pin và đèn báo
//    Phần  6  ★★   Chuẩn bị trước khi chạy
//    Phần  7  ★★★  Chạy thẳng và quay đúng góc (PID)
//    Phần  8  ★    Intake và tay L4
//    Phần  9  ★★★  Shooter: bắn và kéo chun lại
//    Phần 10  ★★   Đi dọc tường và bắn
//    Phần 11  ★★   Đường chạy trên sân
//    Phần 12  ★    main: nơi chương trình bắt đầu
// ==========================================================================


// ==========================================================================
//  PHẦN 1  ★  THƯ VIỆN VÀ CỔNG CẮM
// --------------------------------------------------------------------------
// Khai báo mỗi motor cắm ở cổng nào, để các dòng lệnh phía sau gọi đúng motor.
// CẨN THẬN: Rút dây sang cổng khác thì phải sửa số cổng ở đây.
// ==========================================================================
#include <math.h>                             // Các phép tính. fabs(-5) cho ra 5
#include "vex.h"                              // Các lệnh điều khiển robot VEX IQ
using namespace vex;                          // Viết motor thay cho vex::motor

brain Brain;                                  // Brain: bộ điều khiển chính
inertial Gyro = inertial();                   // Gyro: đo robot đã quay bao nhiêu độ
controller Controller = controller();         // Tay cầm: Auto chỉ dùng nút F Down và E Up
motor LeftWheel  = motor(PORT7, true);        // Bánh trái. true = đổi chiều quay của motor này
motor RightWheel = motor(PORT12, false);      // Bánh phải
motor ShootA = motor(PORT8, false);           // Motor kéo chun thứ nhất
motor ShootB = motor(PORT11, true);           // Motor kéo chun thứ hai, lắp ngược phía nên đổi chiều
motor_group Shooter = motor_group(ShootA, ShootB); // Gộp hai motor kéo chun, ra lệnh một lần cho cả hai
motor Arm = motor(PORT6, true);               // Motor nâng tay L4
motor Intake = motor(PORT1, false);           // Motor quay băng chuyền để lấy túi
touchled Led = touchled(PORT10);              // Đèn báo, chạm vào đèn để bắt đầu chạy


// ==========================================================================
//  PHẦN 2  ★  BẢNG SỐ CÀI ĐẶT
// --------------------------------------------------------------------------
// Mỗi dòng đặt tên cho một con số. Ví dụ: DRIVE_SPEED nghĩa là 80. Muốn chỉnh robot thì
// sửa số ở đây, mọi chỗ dùng tên đó sẽ đổi theo.
// CẨN THẬN: Mỗi lần chỉ đổi MỘT số, chạy thử và ghi kết quả rồi mới đổi số khác.
// ==========================================================================
// --- Tốc độ motor (100 = nhanh nhất) ---
#define DRIVE_SPEED      80                   // Chạy thẳng khi làm phần L4
#define WALL_SPEED       90                   // Chạy dọc tường. Tường giữ hướng nên chạy nhanh hơn được
#define TURN_SPEED       34                   // Quay tại chỗ. Chậm để không quay quá góc
#define MIN_DRIVE        18                   // Tốc độ thấp nhất khi chạy. Thấp hơn thì bánh không lăn
#define MIN_TURN         12                   // Tốc độ thấp nhất khi quay. Thấp hơn thì robot không quay
#define L4_SPEED         100                  // Nâng tay L4. Phải nhanh thì túi mới văng ra khỏi lồng
#define INTAKE_SPEED     100                  // Băng chuyền lấy túi
#define SHOOTER_SPEED    100                  // Motor kéo chun

// --- Thời gian của Shooter (1000 ms = 1 giây) ---
#define FIRST_PULL_MS    5000                 // Lần kéo chun đầu tiên, lúc mới bật máy
#define FIRE_MS          900                  // Motor quay ngược để nhả chun. Chun nhả ra là bắn
#define AFTER_FIRE_MS    100                  // Nghỉ một chút trước khi kéo chun lại
#define RELOAD_MS        2500                 // Kéo chun lại cho lần bắn sau
#define BAG_OUT_MS       200                  // Chờ túi bay khỏi robot, sau đó robot mới chạy đi

// --- Góc của motor tay L4 (motor quay 3 độ thì tay quay 1 độ) ---
#define ARM_UP           460                  // Tay ở trên cao
#define ARM_DOWN         0                    // Tay ở dưới đáy
#define ARM_CLEAR        300                  // Tay hạ thấp hơn góc này thì robot được lùi khỏi cột
#define ARM_HOME_MS      1000                 // Lúc bật máy: hạ tay trong 1 giây cho chạm đáy

// --- Số dùng để chạy và quay chính xác (PID, xem Phần 7) ---
#define KP_DRIVE         1.2                  // P khi chạy: còn xa thì nhanh, gần tới thì chậm
#define KD_DRIVE         0.8                  // D khi chạy: đang đi nhanh thì giảm bớt tốc độ
#define KP_TURN          0.9                  // P khi quay: còn nhiều độ thì quay nhanh
#define KI_TURN          0.01                 // I khi quay: còn thiếu vài độ mà đứng yên thì tăng lực dần
#define KD_TURN          1.5                  // D khi quay: đang quay nhanh thì giảm bớt
#define KP_HEADING       2.5                  // Giữ thẳng: lệch 1 độ thì một bánh +2,5%, bánh kia -2,5%

// --- Pin, bánh xe, nhịp kiểm tra ---
#define LOW_BATTERY      70                   // Pin còn 70% trở xuống thì đèn cảnh báo
#define MM_PER_TURN      200.0                // Motor quay 1 vòng thì tính là 200 mm
#define LOOP_MS          10                   // Cứ 10 ms robot kiểm tra lại một lần (100 lần mỗi giây)


// ==========================================================================
//  PHẦN 3  ★  NHỮNG ĐIỀU ROBOT CẦN NHỚ (BIẾN)
// --------------------------------------------------------------------------
// Biến là một ô nhớ có tên. Robot ghi giá trị vào ô, khi cần thì đọc lại.
// ==========================================================================
bool aborted = false;                         // true = đã có người bấm F Down để dừng robot
double headingGoal = 0;                       // Hướng cần giữ khi chạy thẳng (độ, số dương = bên phải)

// Shooter có 4 trạng thái: đã kéo xong, đang bắn, đang nghỉ, đang kéo lại
enum ShooterState { LOADED, FIRING, PAUSING, RELOADING };
volatile ShooterState shooterState = LOADED;  // volatile: hai phần chạy cùng lúc đều dùng ô này
volatile bool fireRequest = false;            // true = đường chạy đang yêu cầu Shooter bắn


// ==========================================================================
//  PHẦN 4  ★  HÀM NHỎ DÙNG CHUNG
// --------------------------------------------------------------------------
// Hàm là một nhóm lệnh có tên. Viết một lần, sau đó gọi tên để dùng lại nhiều lần.
// ==========================================================================
double limit(double v, double low, double high) { // Giữ số v không thấp hơn low và không cao hơn high
  if (v < low)  { return low; }
  if (v > high) { return high; }
  return v;
}

bool stopNow() {                              // Kiểm tra nút dừng khẩn cấp F Down
  if (Controller.ButtonFDown.pressing()) { aborted = true; }
  return aborted;
}

void pauseMs(int ms) {                        // Chờ ms mili giây. Trong lúc chờ vẫn dừng được bằng F Down
  int t = 0;
  while (t < ms && !stopNow()) { wait(LOOP_MS, msec); t += LOOP_MS; }
}

void setWheels(double left, double right) {   // Đặt tốc độ hai bánh. Số âm = chạy lùi
  LeftWheel.setVelocity(limit(left, -100, 100), percent);
  RightWheel.setVelocity(limit(right, -100, 100), percent);
  LeftWheel.spin(forward);
  RightWheel.spin(forward);
}

void stopWheels() { LeftWheel.stop(brake); RightWheel.stop(brake); }

void zeroWheels() {                           // Bắt đầu đếm quãng đường lại từ 0
  LeftWheel.setPosition(0, degrees);
  RightWheel.setPosition(0, degrees);
}

double travelMm() {                           // Cho biết robot đã đi bao nhiêu mm từ lần đếm lại gần nhất
  double turn = (LeftWheel.position(degrees) + RightWheel.position(degrees)) / 2 / 360;
  return turn * MM_PER_TURN;
}


// ==========================================================================
//  PHẦN 5  ★★  KIỂM TRA PIN VÀ ĐÈN BÁO
// --------------------------------------------------------------------------
// Pin yếu thì motor kéo chun chậm, 2,5 giây không đủ để kéo hết và túi bay thấp. Vì vậy
// robot xem pin trước khi chạy. Pin còn 70% trở xuống thì đèn chớp đỏ 3 lần.
// CẨN THẬN: Robot chỉ cảnh báo rồi vẫn chạy tiếp. Đội tự quyết định có thay pin không.
// ==========================================================================
void blink(int ms, color c) {                 // Chớp đèn màu c trong ms mili giây
  for (int t = 0; t < ms; t += 400) {
    Led.setColor(c);     wait(200, msec);
    Led.setColor(black); wait(200, msec);
  }
}

void checkBattery() {
  int pin = (int)Brain.Battery.capacity();    // Đọc phần trăm pin
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print("Battery %d%%", pin);
  if (pin <= LOW_BATTERY) { blink(1200, red); } // Pin yếu: chớp đỏ 3 lần
}


// ==========================================================================
//  PHẦN 6  ★★  CHUẨN BỊ TRƯỚC KHI CHẠY
// --------------------------------------------------------------------------
// Đèn TÍM: đang kéo chun và hạ tay. Đèn VÀNG NHÁY: đang chỉnh gyro, không chạm vào robot.
// Đèn XANH LÁ: sẵn sàng. Đèn ĐỎ NHÁY: gyro bị lỗi, bấm E Up để chỉnh lại.
// CẨN THẬN: Hướng của robot lúc này được tính là 0 độ. Đặt robot lệch thì cả bài chạy lệch.
// ==========================================================================
void prepareMechanisms() {                    // Bước 1: kéo chun và hạ tay (đèn tím)
  Led.setColor(purple);
  LeftWheel.setStopping(brake);  RightWheel.setStopping(brake);
  Shooter.setMaxTorque(100, percent);
  Shooter.setVelocity(SHOOTER_SPEED, percent);
  Shooter.spin(forward);                      // Bắt đầu kéo chun
  wait(FIRST_PULL_MS, msec);
  Shooter.stop(hold);                         // Dừng và giữ chặt để chun không bật ra
  shooterState = LOADED;

  Arm.setVelocity(100, percent);
  Arm.spin(reverse);                          // Hạ tay cho tới khi chạm đáy
  wait(ARM_HOME_MS, msec);
  Arm.stop(hold);
  Arm.setPosition(0, degrees);                // Đặt vị trí đáy là 0 độ, từ đây mọi góc tay đo từ đáy
}

bool calibrateGyro() {                        // Bước 2: chỉnh gyro (đèn vàng nháy)
  blink(800, yellow);                         // Chờ 0,8 giây cho robot đứng yên hẳn
  Gyro.calibrate();
  int t = 0;
  while (Gyro.isCalibrating() && t < 10000) { blink(400, yellow); t += 400; }
  Gyro.setRotation(0, degrees);               // Đặt hướng hiện tại là 0 độ
  headingGoal = 0;
  wait(200, msec);
  return t < 10000 && fabs(Gyro.rotation(degrees)) < 0.5; // Robot đứng yên mà góc vẫn đổi thì gyro lỗi
}

void startUp() {                              // Làm lần lượt bước 1 và bước 2
  prepareMechanisms();
  while (!calibrateGyro()) {                  // Gyro lỗi: nháy đỏ, chờ bấm E Up rồi chỉnh lại
    while (!Controller.ButtonEUp.pressing()) { blink(400, red); }
  }
  Led.setColor(green);                        // Đèn xanh: robot đã sẵn sàng
}


// ==========================================================================
//  PHẦN 7  ★★★  CHẠY THẲNG VÀ QUAY ĐÚNG GÓC (PID)
// --------------------------------------------------------------------------
// Muốn dừng đúng chỗ thì phải giảm tốc trước khi tới. PID giúp robot tự chọn tốc độ:
// P: còn xa thì đi nhanh, gần tới thì đi chậm. D: đang đi quá nhanh thì giảm bớt.
// I: còn thiếu một chút mà robot đứng yên thì tăng lực dần cho tới khi nhích được.
// CẨN THẬN: P quá lớn thì robot chạy quá đích. I quá lớn thì robot lắc qua lắc lại.
// ==========================================================================
// Chạy thẳng mm mi-li-mét, số âm = lùi. Bánh đứng yên 150 ms thì hiểu là đã chạm cột
void driveMm(double mm, double topSpeed) {
  if (aborted) { return; }
  zeroWheels();
  double power = 0, last = 0;
  int stuck = 0;
  int timeLimit = 800 + (int)(fabs(mm) * 8);  // Thời gian tối đa, để robot không đẩy cột mãi
  for (int t = 0; t < timeLimit && !stopNow(); t += LOOP_MS) {
    double done = travelMm();
    double left = mm - done;                  // Còn phải đi bao nhiêu mm
    double step = done - last;                // Trong 10 ms vừa rồi đi được bao nhiêu mm
    if (fabs(left) < 3) { break; }            // Còn dưới 3 mm: coi như đã tới

    double want = KP_DRIVE * left - KD_DRIVE * step;               // Tốc độ = phần P trừ phần D
    if (left > 0) { want = limit(want, MIN_DRIVE, topSpeed); }
    else          { want = limit(want, -topSpeed, -MIN_DRIVE); }
    power = limit(want, power - 8, power + 8); // Mỗi lần chỉ đổi tối đa 8% để bánh không trượt

    double turn = limit(KP_HEADING * (headingGoal - Gyro.rotation(degrees)), -20, 20);
    setWheels(power + turn, power - turn);    // Robot lệch trái thì bánh trái chạy nhanh hơn để về thẳng

    if (fabs(step) < 0.15) { stuck += LOOP_MS; } else { stuck = 0; }
    if (t > 200 && stuck >= 150) { break; }   // Bánh không lăn nữa: đã chạm cột, dừng lại
    last = done;
    wait(LOOP_MS, msec);
  }
  stopWheels();
  pauseMs(60);
}

// Quay tới góc angle, tính từ hướng lúc xuất phát. Số dương = phải, số âm = trái
void turnTo(double angle) {
  if (aborted) { return; }
  headingGoal = angle;
  double sum = 0, last = Gyro.rotation(degrees);
  for (int t = 0; t < 2500 && !stopNow(); t += LOOP_MS) {
    double now = Gyro.rotation(degrees);
    double left = angle - now;                // Còn phải quay bao nhiêu độ
    double step = now - last;                 // Trong 10 ms vừa rồi quay được bao nhiêu độ
    if (fabs(left) < 1 && fabs(step) < 0.1) { break; } // Đúng góc và đã đứng yên: xong

    if (fabs(left) < 10) { sum += left; }     // Chỉ cộng I khi còn dưới 10 độ
    double power = KP_TURN * left + KI_TURN * sum - KD_TURN * step;  // Lực quay = P + I - D
    if (left > 1)       { power = limit(power, MIN_TURN, TURN_SPEED); }
    else if (left < -1) { power = limit(power, -TURN_SPEED, -MIN_TURN); }
    else                { power = 0; }
    setWheels(power, -power);                 // Hai bánh quay ngược chiều nhau thì robot quay tại chỗ
    last = now;
    wait(LOOP_MS, msec);
  }
  stopWheels();
  pauseMs(60);
}


// ==========================================================================
//  PHẦN 8  ★  INTAKE VÀ TAY L4
// --------------------------------------------------------------------------
// Intake chỉ có hai lệnh: bật và tắt. Tay L4 có ba lệnh: nâng lên, hạ xuống, và chờ cho
// tay xuống hẳn.
// ==========================================================================
void intakeOn()  { Intake.setVelocity(INTAKE_SPEED, percent); Intake.spin(forward); }
void intakeOff() { Intake.stop(); }

void armUp(int holdMs) {                      // Nâng tay để túi văng lên L4, rồi giữ tay trên cao holdMs
  if (aborted) { return; }
  Arm.setStopping(hold);
  Arm.setVelocity(L4_SPEED, percent);
  Arm.spinToPosition(ARM_UP, degrees, false); // false = ra lệnh xong thì đọc tiếp dòng dưới, không đứng chờ
  for (int t = 0; t < 4000 && Arm.position(degrees) < ARM_UP - 10 && !stopNow(); t += LOOP_MS) { wait(LOOP_MS, msec); }
  pauseMs(holdMs);                            // Giữ tay trên cao để túi ra hết
}

void armDown() {                              // Hạ tay. Tay xuống dưới 300 độ là robot được chạy tiếp
  if (aborted) { return; }
  Arm.spinToPosition(ARM_DOWN, degrees, false);
  for (int t = 0; t < 1500 && Arm.position(degrees) > ARM_CLEAR && !stopNow(); t += LOOP_MS) { wait(LOOP_MS, msec); }
}

void waitArmDown() {                          // Chờ tay xuống tới đáy, vì tay ở đáy mới đón được túi mới
  for (int t = 0; t < 3000 && Arm.position(degrees) > 10 && !stopNow(); t += LOOP_MS) { wait(LOOP_MS, msec); }
}


// ==========================================================================
//  PHẦN 9  ★★★  SHOOTER: BẮN VÀ KÉO CHUN LẠI
// --------------------------------------------------------------------------
// Thứ tự luôn là: đã kéo xong -> bắn -> nghỉ -> kéo lại -> đã kéo xong. Hàm này chạy
// cùng lúc với đường chạy, nên robot vừa kéo chun vừa đi lấy túi được.
// CẨN THẬN: Chỉ bắn khi đã kéo xong (LOADED). Bắn lúc đang kéo làm bánh răng bị trượt.
// ==========================================================================
int shooterTask() {
  int t = 0;                                  // Đã ở trạng thái hiện tại bao lâu (ms)
  while (!aborted) {
    if (shooterState == LOADED && fireRequest) {              // Đã kéo xong và có yêu cầu bắn
      fireRequest = false;
      Shooter.setVelocity(SHOOTER_SPEED, percent);
      Shooter.spin(reverse);                  // Quay ngược để nhả chun: túi bay đi
      shooterState = FIRING;  t = 0;
    } else if (shooterState == FIRING && t >= FIRE_MS) {      // Nhả đủ 0,9 giây
      Shooter.stop(coast);
      shooterState = PAUSING;  t = 0;
    } else if (shooterState == PAUSING && t >= AFTER_FIRE_MS) { // Nghỉ đủ 0,1 giây
      Shooter.spin(forward);                  // Quay thuận để kéo chun lại
      shooterState = RELOADING;  t = 0;
    } else if (shooterState == RELOADING && t >= RELOAD_MS) { // Kéo đủ 2,5 giây
      Shooter.stop(hold);
      shooterState = LOADED;  t = 0;
    }
    wait(LOOP_MS, msec);
    t += LOOP_MS;
  }
  Shooter.stop(hold);
  return 0;
}


// ==========================================================================
//  PHẦN 10  ★★  ĐI DỌC TƯỜNG VÀ BẮN
// --------------------------------------------------------------------------
// Tường nằm ở hướng -90 độ. Robot chạy hơi chếch vào tường để thân luôn áp sát tường.
// Nhờ vậy lần nào robot cũng đi trên cùng một đường và bắn từ cùng một chỗ.
// ==========================================================================
void wallStep(double dir) {                   // Chạy dọc tường trong 10 ms. dir: 1 = tiến, -1 = lùi
  double goal = -90;
  if (dir > 0) { goal = -94; }                // Khi tiến: chếch thêm 4 độ để áp vào tường
  else         { goal = -88; }                // Khi lùi: chếch 2 độ để áp vào tường
  double turn = limit(KP_HEADING * (goal - Gyro.rotation(degrees)), -10, 10);
  setWheels(dir * WALL_SPEED + turn, dir * WALL_SPEED - turn);
  wait(LOOP_MS, msec);
}

void wallRun(double dir, double mm, int extraMs) { // Chạy dọc tường mm mi-li-mét, rồi chạy thêm extraMs
  zeroWheels();
  for (int t = 0; t < 3500 && fabs(travelMm()) < mm && !stopNow(); t += LOOP_MS) { wallStep(dir); }
  for (int t = 0; t < extraMs && !stopNow(); t += LOOP_MS) { wallStep(dir); }
}

void backAndShoot(double mm, int extraMs) {   // Lùi tới khi chạm rào vàng, rồi bắn
  if (aborted) { return; }
  wallRun(-1, mm, extraMs);
  while (shooterState != LOADED && !stopNow()) { wallStep(-1); } // Chun chưa kéo xong thì chờ, vẫn áp vào rào
  intakeOff();                                // Tắt intake để túi khác không vào lúc đang bắn
  fireRequest = true;                         // Yêu cầu Shooter bắn (Phần 9 sẽ làm)
  for (int t = 0; t < BAG_OUT_MS && !stopNow(); t += LOOP_MS) { wallStep(-1); }
  stopWheels();
  pauseMs(100);
  intakeOn();
}


// ==========================================================================
//  PHẦN 11  ★★  ĐƯỜNG CHẠY TRÊN SÂN
// --------------------------------------------------------------------------
// Mỗi dòng dưới đây là một việc robot làm trên sân, đọc từ trên xuống. Số mm tính theo
// vòng quay của motor. Bánh xe quay nhanh gấp đôi motor nên robot đi xa hơn số đã ghi.
// THỬ ĐỔI: Góc -21 hoặc 29: Tăng 2 độ -> Robot lệch sang phải so với túi khi đi lấy
// ==========================================================================
void takeThreeL4() {
  // --- Túi vàng 1: có sẵn trong robot từ lúc xuất phát ---
  intakeOn();
  driveMm(92, DRIVE_SPEED);                   // Tiến ra khỏi vị trí xuất phát
  turnTo(-40);                                // Quay trái 40 độ, hướng về cột L4
  driveMm(140, DRIVE_SPEED * 0.8);            // Tiến chậm tới khi chạm cột
  armUp(0);                                   // Đặt túi 1: được 16 điểm. Hạ tay ngay để lấy túi 2
  armDown();

  // --- Túi vàng 2 ---
  driveMm(-50, DRIVE_SPEED);                  // Lùi ra trước khi quay để tay không chạm cột
  turnTo(-21);                                // Quay phải 19 độ, hướng về túi 2
  waitArmDown();
  driveMm(140, DRIVE_SPEED);  pauseMs(300);   // Tiến tới túi, chờ 0,3 giây cho intake lấy túi
  driveMm(-170, DRIVE_SPEED);
  turnTo(-37);                                // Quay lại hướng cột L4
  driveMm(120, DRIVE_SPEED * 0.8);
  intakeOff();
  armUp(500);                                 // Đặt túi 2: tổng 32 điểm
  armDown();

  // --- Túi vàng 3 ---
  intakeOn();
  driveMm(-75, DRIVE_SPEED);
  turnTo(29);                                 // Quay phải 66 độ, hướng về túi 3
  waitArmDown();
  driveMm(100, DRIVE_SPEED);  pauseMs(600);   // Túi 3 ở xa hơn nên chờ 0,6 giây
  driveMm(-140, DRIVE_SPEED);
  turnTo(-29);
  driveMm(135, DRIVE_SPEED * 0.8);
  intakeOff();
  armUp(500);                                 // Đặt túi 3: tổng 48 điểm. Giữ tay trên cao để Shooter bắn được
}

void goToWall() {                             // Đi từ cột L4 tới tường bên trái
  intakeOn();
  driveMm(-95, DRIVE_SPEED);
  turnTo(-159);
  driveMm(130, DRIVE_SPEED);
  turnTo(-115);                               // Hướng gần song song với tường, còn chếch 25 độ
  headingGoal = -100;                         // Vừa đi vừa xoay dần cho song song với tường
  driveMm(150, 60);                           // Lấy túi màu 1
}

void autoRoutine() {
  Gyro.setRotation(0, degrees);               // Hướng xuất phát = 0 độ
  task shooterThread(shooterTask);            // Cho phần Shooter chạy cùng lúc với đường chạy
  Led.setColor(red);                          // Đèn đỏ: robot đang tự chạy, không chạm vào
  takeThreeL4();
  goToWall();
  backAndShoot(200, 900);                     // Lùi về rào vàng, bắn túi màu 1
  wallRun(1, 400, 300);                       // Tiến lấy túi màu 2
  backAndShoot(400, 900);                     // Lùi về rào vàng, bắn túi màu 2
  while (!stopNow()) {                        // Lặp lại tới khi hết giờ hoặc bấm F Down
    wallRun(1, 550, 300);                     // Tiến lấy túi mới
    stopWheels();
    pauseMs(80);
    backAndShoot(550, 350);                   // Lùi về rào vàng và bắn
  }
  stopWheels();  Intake.stop();  Arm.stop(hold);  Shooter.stop(hold); // Bấm F Down: dừng tất cả motor
}


// ==========================================================================
//  PHẦN 12  ★  MAIN: NƠI CHƯƠNG TRÌNH BẮT ĐẦU
// --------------------------------------------------------------------------
// Robot đọc từ dòng đầu tới dòng cuối của main, làm xong dòng này mới sang dòng sau.
// ==========================================================================
int main() {
  checkBattery();                             // 1. Xem pin còn đủ không
  startUp();                                  // 2. Kéo chun, hạ tay, chỉnh gyro
  while (!Led.pressing()) { wait(20, msec); } // 3. Chờ người chơi chạm vào đèn
  while (Led.pressing())  { wait(20, msec); } //    Chờ người chơi nhấc tay ra
  autoRoutine();                              // 4. Chạy
  return 0;
}
