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
  ĐỘI SKYWARD  -  CHƯƠNG TRÌNH LÁI TAY  (bản dễ đọc)
 ==============================================================================

 CHƯƠNG TRÌNH NÀY LÀM GÌ
   Một người lái robot bằng tay cầm.
   Robot giúp một tay: khi bật lên nó tự chuẩn bị, tự bắn rồi tự kéo lại,
   và nhắc đội khi pin sắp yếu.

 BỘ PHẬN CỦA ROBOT                 CỔNG      TÊN TRONG CODE
   Motor bánh trái                  7        Left
   Motor bánh phải                 12        Right
   Hai motor kéo SlingShot          8, 11    shoot  (hai motor chạy cùng nhau)
   Motor tay nâng L4                6        arm
   Motor intake                     1        intake
   Touch LED (đèn báo)             10        TouchLED10

 CÁC NÚT BẤM
   Cần trái  (AxisA)     chạy tiến / lùi
   Cần phải  (AxisC)     quay trái / phải
   L Up                  BẬT / TẮT intake
   L Down (giữ)          đảo chiều intake (nhả túi ra)
   R Up                  nâng tay
   R Down                hạ tay
   F Up                  bắn, rồi tự kéo lại
   F Down                bắn và KHÔNG kéo lại (để bảo trì).
                         Bấm F Down lần nữa để sẵn sàng trở lại.

 ĐÈN BÁO
   Nháy đỏ / vàng          đang chuẩn bị, chưa được chạm vào
   Xanh                    sẵn sàng, tay đang hạ
   Đỏ                      tay đang nâng cao
   Nháy đỏ / trắng         thay pin

 CÁCH ĐỌC FILE NÀY (từ trên xuống dưới)
   PHẦN 1  Cài đặt           các con số mình có thể chỉnh
   PHẦN 2  Bộ nhớ            những điều robot cần nhớ
   PHẦN 3  Hàm phụ nhỏ
   PHẦN 4  Chuẩn bị          chạy một lần khi bật chương trình
   PHẦN 5  Công việc         mỗi việc một hàm
   PHẦN 6  Nút nâng hạ tay
   PHẦN 7  Chỗ chương trình bắt đầu (main)

 CÁC TỪ DÙNG TRONG C++
   const      số không bao giờ đổi trong lúc chương trình chạy
   int        số nguyên                 double / float   số có phần thập phân
   bool       true (đúng) hoặc false (sai)
   void       hàm làm một việc và không trả lại gì
   &&  = VÀ        ||  = HOẶC        !  = KHÔNG        ==  = "bằng nhau"
   wait(20, msec)   đứng chờ 20 mili giây (1000 msec = 1 giây)
 ==============================================================================
*/


// ============================================================================
// PHẦN 1 : CÀI ĐẶT  (đổi các số này để tinh chỉnh robot)
// ============================================================================

// ---- Motor và lái ----
const double MAX_SPEED  = 100.0;   // tốc độ motor cao nhất, tính bằng phần trăm
const double MAX_TORQUE = 100.0;   // lực motor mạnh nhất, tính bằng phần trăm
const double DEADBAND   = 15.0;    // cần lệch nhỏ hơn mức này thì bỏ qua
const double TURN_FACTOR = 0.8;    // độ mạnh khi quay (0.8 = 80%)

// "Trim" làm một bánh chậm hơn một chút để robot chạy thẳng hơn.
const double LEFT_TRIM       = 1.0;   // bánh trái khi tiến   (100%)
const double RIGHT_TRIM      = 0.8;   // bánh phải khi tiến   ( 80%)
const double LEFT_BACK_TRIM  = 1.0;   // bánh trái khi lùi    (100%)
const double RIGHT_BACK_TRIM = 0.8;   // bánh phải khi lùi    ( 80%)

// ---- SlingShot (robot này không có cảm biến, nên mình dùng THỜI GIAN) ----
const int RELOAD_MSEC     = 2500;  // thời gian kéo lại sau mỗi lần bắn
const int PULL_MSEC       = 5000;  // thời gian kéo lúc khởi động (lâu hơn, vì dây có thể đang chùng hẳn)
const int RELEASE_MSEC    = 900;   // thời gian nhả dây = lúc bắn
const int AFTER_SHOT_MSEC = 100;   // nghỉ ngắn giữa lúc bắn và lúc kéo lại
const int SETTLE_MSEC     = 400;   // lúc khởi động: kéo xong nghỉ một chút rồi mới cho tay di chuyển

// ---- Tay nâng (vị trí tính bằng độ của motor) ----
const double ARM_UP_POS   = 460.0; // vị trí cao (460 để túi trượt khỏi càng)
const double ARM_DOWN_POS = 0.0;   // vị trí thấp
const double ARM_TOL_DEG  = 10.0;  // coi là "đủ gần" vị trí cần đến
const int    ARM_UP_TIMEOUT_MS   = 4000;  // chờ quá thời gian này thì thôi
const int    ARM_DOWN_TIMEOUT_MS = 6000;
const int    ARM_INIT_MS         = 1000;  // lúc khởi động: đẩy tay xuống trong thời gian này

// Robot chỉ được bắn khi tay đã đủ cao.
const double SHOOT_MIN_ARM_POS = 300.0;  // tay thấp hơn mức này thì không bao giờ bắn
const double SHOOT_FRACTION    = 0.7;    // và phải cao hơn 70% độ cao thật của lần nâng gần nhất

// ---- Pin ----
const int BATTERY_WARN_PCT = 70;   // cảnh báo khi pin còn 70% trở xuống


// ============================================================================
// PHẦN 2 : BỘ NHỚ  (những điều robot cần nhớ)
// ============================================================================

// ---- Cần lái và intake ----
float A = 0.0;              // giá trị cần tiến / lùi
float C = 0.0;              // giá trị cần quay
bool  intakeIsOn = false;   // đổi mỗi lần bấm L Up

// ---- Khóa an toàn ----
bool controlsEnabled = false;  // false khi đang chuẩn bị: các nút không có tác dụng
bool armBusy = false;          // true khi tay đang di chuyển
bool armUp = false;            // true khi tay đang ở trên
double armUpReached = 0.0;     // độ cao thật mà tay đã đạt được lần trước
bool shootCycle = false;       // true khi đang bắn / kéo lại: khóa nút nâng hạ tay
bool maintenance = false;      // true sau khi bấm F Down: SlingShot được thả lỏng để bảo trì

// ---- Các bước bắn ----
// SlingShot đi qua các bước này theo thứ tự. "enum" đặt tên cho từng bước.
enum ShootPhase {
  SH_IDLE,      // không làm gì, chờ bấm nút
  SH_RELEASE,   // nhả dây = bắn
  SH_PAUSE,     // nghỉ một chút
  SH_PULL       // kéo về = nạp lại
};
ShootPhase shooterStep = SH_IDLE;
int shooterTicksLeft = 0;      // bước này còn lại bao nhiêu vòng lặp 20 msec

// ---- Cho phép bắn (tính lại ở mỗi vòng lặp) ----
double armDegrees = 0.0;       // tay đang ở độ cao nào
double shootMinimum = 0.0;     // tay phải cao ít nhất bằng mức này
bool armHighEnough = false;
bool readyToShoot = false;

// ---- Nút bấm: nhớ vòng lặp trước, để một lần bấm chỉ tính một lần ----
bool fUpWasPressed = false;
bool fDownWasPressed = false;

// ---- Pin ----
bool batteryLow = false;       // đã true thì giữ true cho đến khi chạy lại chương trình
bool batteryWatch = false;     // chỉ kiểm tra pin sau khi đã chuẩn bị xong
int  batteryTimer = 0;         // đếm vòng lặp, 50 vòng = 1 giây
int  batteryLowCount = 0;      // số lần đọc thấy pin yếu liên tiếp
int  batteryPercent = 100;

// ---- Đèn và màn hình ----
int  lightTimer = 0;
bool lightIsRed = false;
int  screenTimer = 0;
bool startLightFlip = false;


// ============================================================================
// PHẦN 3 : HÀM PHỤ NHỎ
// ============================================================================

// Giữ một số nằm trong khoảng -limit đến +limit.
float keepInside(float value, float limit) {
  if (value > limit) {
    return limit;
  }
  if (value < -limit) {
    return -limit;
  }
  return value;
}

// Chờ, và nháy đèn đỏ / vàng trong lúc chờ.
void waitAndFlash(int ms) {
  int timePassed = 0;
  while (timePassed < ms) {
    if (startLightFlip) {
      TouchLED10.setColor(red);
    } else {
      TouchLED10.setColor(yellow);
    }
    startLightFlip = !startLightFlip;   // đổi màu cho lần sau

    wait(100, msec);
    timePassed = timePassed + 100;
  }
}

// Đèn xanh hoặc đỏ. Cảnh báo pin quan trọng hơn nên được ưu tiên.
void setStateLight(color newColor) {
  if (batteryLow) {
    return;
  }
  TouchLED10.setColor(newColor);
}

// Đưa tay đến vị trí và chờ cho tới nơi (hoặc hết thời gian).
void moveArmTo(double position, int timeoutMs) {
  arm.setVelocity(MAX_SPEED, percent);
  arm.spinToPosition(position, degrees, false);   // false = không đứng chờ ở dòng này

  int timePassed = 0;
  while (fabs(arm.position(degrees) - position) > ARM_TOL_DEG && timePassed < timeoutMs) {
    wait(10, msec);
    timePassed = timePassed + 10;
  }
}


// ============================================================================
// PHẦN 4 : CHUẨN BỊ  (các nút bị khóa cho đến khi xong)
// ============================================================================
void getReady() {
  controlsEnabled = false;
  batteryWatch = false;
  TouchLED10.setColor(red);

  // Bước 1: dừng mọi motor
  Left.stop();
  Right.stop();
  shoot.stop();
  intake.stop();
  arm.stop();

  // Bước 2: cài đặt giống nhau cho mọi motor
  // "brake" = dừng chắc.  "coast" = để motor trôi rồi tự dừng.
  Left.setStopping(brake);
  Right.setStopping(brake);
  shoot.setStopping(brake);
  arm.setStopping(brake);
  intake.setStopping(coast);

  Left.setMaxTorque(MAX_TORQUE, percent);
  Right.setMaxTorque(MAX_TORQUE, percent);
  shoot.setMaxTorque(MAX_TORQUE, percent);
  intake.setMaxTorque(MAX_TORQUE, percent);
  arm.setMaxTorque(MAX_TORQUE, percent);

  Left.setVelocity(MAX_SPEED, percent);
  Right.setVelocity(MAX_SPEED, percent);
  shoot.setVelocity(MAX_SPEED, percent);
  intake.setVelocity(MAX_SPEED, percent);
  arm.setVelocity(MAX_SPEED, percent);

  // Bước 3: kéo SlingShot về TRƯỚC, rồi giữ nguyên
  Brain.Screen.clearScreen();
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print("Pulling shooter back...");
  shoot.spin(forward);
  waitAndFlash(PULL_MSEC);
  shoot.stop(hold);              // "hold" = giữ đúng tại chỗ
  waitAndFlash(SETTLE_MSEC);
  Brain.Screen.setCursor(2, 1);
  Brain.Screen.print("Shooter loaded + holding");

  // Bước 4: bây giờ mới hạ tay xuống, để tay không va vào SlingShot
  arm.setPosition(0.0, degrees);
  arm.spin(reverse);
  waitAndFlash(ARM_INIT_MS);
  arm.stop(hold);
  waitAndFlash(300);

  // Kiểm tra: tay có thật sự di chuyển không?
  Brain.Screen.setCursor(3, 1);
  if (fabs(arm.position(degrees)) < 20.0) {
    Brain.Screen.print("WARNING: arm did not move!");
  } else {
    Brain.Screen.print("Arm homed (%.0f deg)", arm.position(degrees));
  }

  // Bước 5: vị trí hiện tại của motor được tính là số 0
  arm.setPosition(0.0, degrees);
  Left.setPosition(0.0, degrees);
  Right.setPosition(0.0, degrees);
  shootMotorA.setPosition(0.0, degrees);
  shootMotorB.setPosition(0.0, degrees);
  intake.setPosition(0.0, degrees);

  // Bước 6: xóa bộ nhớ
  intakeIsOn = false;
  armBusy = false;
  armUp = false;
  armUpReached = 0.0;
  shootCycle = false;
  maintenance = false;
  shooterStep = SH_IDLE;
  waitAndFlash(200);

  // Bước 7: đèn xanh, từ giờ các nút hoạt động
  TouchLED10.setColor(green);
  controlsEnabled = true;
  batteryWatch = true;
}


// ============================================================================
// PHẦN 5 : CÔNG VIỆC  (vòng lặp chính gọi các hàm này liên tục)
// ============================================================================

// ---- VIỆC 1: LÁI ----
void driveRobot() {
  A = Controller.AxisA.position();
  C = Controller.AxisC.position();

  // Cần gần ở giữa thì tính là 0
  if (fabs(A) < DEADBAND) {
    A = 0.0;
  }
  if (fabs(C) < DEADBAND) {
    C = 0.0;
  }

  // Chọn trim cho chiều tiến hoặc chiều lùi
  float leftTrim;
  float rightTrim;
  if (A >= 0) {
    leftTrim = LEFT_TRIM;
    rightTrim = RIGHT_TRIM;
  } else {
    leftTrim = LEFT_BACK_TRIM;
    rightTrim = RIGHT_BACK_TRIM;
  }

  // Quay: cộng vào bánh trái, trừ ở bánh phải
  float leftSpeed  = A * leftTrim  + C * TURN_FACTOR;
  float rightSpeed = A * rightTrim - C * TURN_FACTOR;

  Left.setVelocity(keepInside(leftSpeed, MAX_SPEED), percent);
  Right.setVelocity(keepInside(rightSpeed, MAX_SPEED), percent);
  Left.spin(forward);
  Right.spin(forward);
}

// ---- VIỆC 2: INTAKE ----
// Giữ L Down được ưu tiên nhất. Sau đó mới đến công tắc BẬT / TẮT.
// Việc bắn không bao giờ làm dừng intake.
void runIntake() {
  if (Controller.ButtonLDown.pressing() && controlsEnabled) {
    intake.spin(reverse);
  } else if (intakeIsOn) {
    intake.spin(forward);
  } else {
    intake.stop();
  }
}

// ---- VIỆC 3: BÂY GIỜ CÓ ĐƯỢC BẮN KHÔNG? ----
void checkIfReadyToShoot() {
  armDegrees = arm.position(degrees);

  // Tay phải cao hơn 70% độ cao thật khi "nâng", và không bao giờ dưới 300
  shootMinimum = armUpReached * SHOOT_FRACTION;
  if (shootMinimum < SHOOT_MIN_ARM_POS) {
    shootMinimum = SHOOT_MIN_ARM_POS;
  }

  armHighEnough = !armBusy && armDegrees >= shootMinimum;
  readyToShoot = controlsEnabled && shooterStep == SH_IDLE && armHighEnough && !maintenance;
}

// Bắt đầu một lần bắn. Các bước sau diễn ra trong runShooterSteps().
void startShot() {
  shootCycle = true;                     // khóa nút nâng hạ tay
  shoot.setVelocity(MAX_SPEED, percent);
  shoot.spin(reverse);                   // nhả dây = BẮN
  shooterStep = SH_RELEASE;
  shooterTicksLeft = RELEASE_MSEC / 20;  // một nhịp = một vòng lặp = 20 msec
}

// ---- VIỆC 4: F UP = bắn rồi kéo lại ----
void checkShootButton() {
  bool fUp = Controller.ButtonFUp.pressing();

  // "đang bấm VÀ vòng trước chưa bấm" = một lần bấm mới
  if (fUp && !fUpWasPressed && readyToShoot) {
    startShot();
  }
  fUpWasPressed = fUp;
}

// ---- VIỆC 5: F DOWN = bắn không kéo lại, hoặc sẵn sàng trở lại ----
void checkRepairButton() {
  bool fDown = Controller.ButtonFDown.pressing();

  if (fDown && !fDownWasPressed && controlsEnabled) {
    if (maintenance) {
      // bấm lần hai: chuẩn bị lại, giống như lúc mới bật
      if (shooterStep == SH_IDLE && !armBusy) {
        getReady();
      }
    } else if (readyToShoot) {
      // bấm lần đầu: bắn và để SlingShot thả lỏng
      maintenance = true;
      startShot();
    }
  }
  fDownWasPressed = fDown;
}

// ---- VIỆC 6: HẾT GIỜ THÌ CHUYỂN SLINGSHOT SANG BƯỚC TIẾP THEO ----
// Mình đếm vòng lặp thay vì đứng chờ, nên đội VẪN LÁI ĐƯỢC trong lúc kéo lại.
void runShooterSteps() {
  if (shooterStep == SH_IDLE) {
    return;                              // không có gì để làm
  }

  shooterTicksLeft = shooterTicksLeft - 1;
  if (shooterTicksLeft > 0) {
    return;                              // bước này chưa xong
  }

  if (shooterStep == SH_RELEASE) {
    // bắn xong: thả lỏng motor
    shoot.stop(coast);
    shooterStep = SH_PAUSE;
    shooterTicksLeft = AFTER_SHOT_MSEC / 20;

  } else if (shooterStep == SH_PAUSE) {
    if (maintenance) {
      // bắn để bảo trì: không kéo lại
      shooterStep = SH_IDLE;
      shootCycle = false;
    } else {
      // bắn bình thường: kéo về lại
      shoot.spin(forward);
      shooterStep = SH_PULL;
      shooterTicksLeft = RELOAD_MSEC / 20;
    }

  } else {
    // kéo xong: giữ dây, sẵn sàng cho lần bắn sau
    shoot.stop(hold);
    shooterStep = SH_IDLE;
    shootCycle = false;                  // mở khóa nút nâng hạ tay
  }
}

// ---- VIỆC 7: CẢNH BÁO PIN ----
void checkBattery() {
  // Đọc mức pin mỗi giây một lần
  batteryTimer = batteryTimer + 1;
  if (batteryTimer >= 50) {
    batteryTimer = 0;
    batteryPercent = Brain.Battery.capacity();

    if (batteryWatch && !batteryLow) {
      if (batteryPercent <= BATTERY_WARN_PCT) {
        batteryLowCount = batteryLowCount + 1;
      } else {
        batteryLowCount = 0;
      }
      // Phải 3 lần thấp liên tiếp, để một lần tụt thoáng qua không tính
      if (batteryLowCount >= 3) {
        batteryLow = true;
      }
    }
  }

  // Nháy đỏ / trắng mỗi 200 msec
  if (batteryLow && batteryWatch) {
    lightTimer = lightTimer + 1;
    if (lightTimer >= 10) {
      lightTimer = 0;
      lightIsRed = !lightIsRed;
      if (lightIsRed) {
        TouchLED10.setColor(red);
      } else {
        TouchLED10.setColor(white);
      }
    }
  }
}

// ---- VIỆC 8: GHI LÊN MÀN HÌNH BRAIN (5 lần mỗi giây) ----
void showStatus() {
  screenTimer = screenTimer + 1;
  if (screenTimer < 10) {
    return;
  }
  screenTimer = 0;

  // Dòng 1: độ cao tay hiện tại / độ cao cần để bắn
  Brain.Screen.setCursor(1, 1);
  if (armHighEnough) {
    Brain.Screen.print("Arm %4.0f/%.0f %s   ", armDegrees, shootMinimum, "OK");
  } else {
    Brain.Screen.print("Arm %4.0f/%.0f %s   ", armDegrees, shootMinimum, "LOW");
  }

  // Dòng 2: SlingShot đang làm gì
  Brain.Screen.setCursor(2, 1);
  if (maintenance && shooterStep == SH_IDLE) {
    Brain.Screen.print("MAINT: FDown=revalidate  ");
  } else if (shooterStep == SH_IDLE && readyToShoot) {
    Brain.Screen.print("SHOOT %s   ", "READY");
  } else if (shooterStep == SH_IDLE) {
    Brain.Screen.print("SHOOT %s   ", "BLOCKED");
  } else if (shooterStep == SH_PULL) {
    Brain.Screen.print("SHOOT %s   ", "RELOADING");
  } else {
    Brain.Screen.print("SHOOT %s   ", "FIRING");
  }

  // Dòng 3: pin
  Brain.Screen.setCursor(3, 1);
  if (batteryLow) {
    Brain.Screen.print("Battery %d%% %s   ", batteryPercent, "CHANGE!");
  } else {
    Brain.Screen.print("Battery %d%% %s   ", batteryPercent, "");
  }
}

// VÒNG LẶP CHÍNH: làm từng việc, nghỉ 20 msec, lặp lại mãi.
void driverLoop() {
  while (true) {
    driveRobot();
    runIntake();
    checkIfReadyToShoot();
    checkShootButton();
    checkRepairButton();
    runShooterSteps();
    checkBattery();
    showStatus();
    wait(20, msec);
  }
}


// ============================================================================
// PHẦN 6 : NÚT NÂNG HẠ TAY VÀ INTAKE
// Brain tự chạy các hàm này khi có nút được bấm.
// Vẫn lái được trong lúc tay đang di chuyển.
// ============================================================================

// L Up: intake BẬT <-> TẮT
void whenLUpPressed() {
  if (!controlsEnabled) {
    return;
  }
  intakeIsOn = !intakeIsOn;
}

// R Up: nâng tay
void whenRUpPressed() {
  // không cho phép khi: đang chuẩn bị, đang bắn, tay đang chạy, hoặc đã ở trên
  if (!controlsEnabled || shootCycle || armBusy || armUp) {
    return;
  }

  armBusy = true;
  moveArmTo(ARM_UP_POS, ARM_UP_TIMEOUT_MS);
  arm.stop(hold);
  armUpReached = arm.position(degrees);   // nhớ độ cao thật
  armUp = true;
  setStateLight(red);
  armBusy = false;
}

// R Down: hạ tay
void whenRDownPressed() {
  // chỉ có tác dụng khi tay đang ở trên
  if (!controlsEnabled || shootCycle || armBusy || !armUp) {
    return;
  }

  armBusy = true;
  moveArmTo(ARM_DOWN_POS, ARM_DOWN_TIMEOUT_MS);
  arm.stop(hold);
  arm.setVelocity(MAX_SPEED, percent);
  armUp = false;
  setStateLight(green);
  armBusy = false;
}


// ============================================================================
// PHẦN 7 : CHƯƠNG TRÌNH BẮT ĐẦU TỪ ĐÂY
// ============================================================================
int main() {
  // Khởi tạo cấu hình robot. KHÔNG ĐƯỢC XÓA!
  vexcodeInit();

  getReady();   // robot chờ ở đây cho đến khi sẵn sàng

  // Chỉ nối các nút SAU KHI robot đã sẵn sàng
  Controller.ButtonLUp.pressed(whenLUpPressed);
  Controller.ButtonRUp.pressed(whenRUpPressed);
  Controller.ButtonRDown.pressed(whenRDownPressed);

  wait(15, msec);
  driverLoop();   // chạy mãi mãi
}
