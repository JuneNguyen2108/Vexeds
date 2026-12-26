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
   TEAM SKYWARD  -  AUTONOMOUS PROGRAM  (easy-to-read version)
 ==============================================================================

 WHAT THIS PROGRAM DOES
   The robot drives BY ITSELF. Nobody touches the controller.

     1. Get ready          pull the shooter back, lower the arm, zero the gyro
     2. Wait               until someone touches the Touch LED
     3. Gold bag #1        it is already on the robot: put it on tower level L4
     4. Gold bags #2, #3   pick each one up and put it on the same tower
     5. Color bags #1, #2  drive along the wall, pick up, shoot into L3
     6. Repeat             forward along the wall, back, shoot ... again and again

 BEFORE STARTING
   Put the robot SQUARE to the wall. The wall is on the robot's LEFT.
   The robot remembers this direction as "0 degrees".

 STOPPING IT
   Press F Down on the controller. Everything stops.

 THE LIGHT
   Purple            getting ready
   Yellow flashing   calibrating the gyro, do not move the robot
   Green             ready, touch the light to start
   Red               running
   Red flashing      something failed (press E Up to try again), or you stopped it
   Purple flashing   finished

 HOW TO READ THIS FILE (top to bottom)
   PART 1  Settings          numbers we can change
   PART 2  Memory            things the robot remembers
   PART 3  Small helpers
   PART 4  Get ready
   PART 5  Turning           uses the gyro
   PART 6  Intake, arm, shooter
   PART 7  Driving           near the tower, and along the wall
   PART 8  Remembering where the tower is
   PART 9  THE PLAN          <-- READ THIS FIRST to understand the route
   PART 10 Start of the program (main)
   PART 11 Spare tools       NOT used by the route. You can skip it.

 IMPORTANT IDEAS
   GYRO       a sensor that tells which way the robot is pointing, in degrees.
              Turning right makes the number bigger, turning left makes it smaller.
   HEADING    the direction the robot points now.
   STEERING   if the robot points the wrong way, we make one wheel a bit faster
              and the other a bit slower. The bigger the mistake, the bigger the fix.
   LOOP       the robot checks and fixes itself every 10 milliseconds.
   TIMEOUT    a time limit, so the robot never waits forever.
 ==============================================================================
*/


// ============================================================================
// PART 1 : SETTINGS  (units: mm = millimetres, ms = milliseconds, % = percent)
// ============================================================================

// ---- Size of the robot's drive ----
const double WHEEL_TRAVEL_MM  = 200.0;  // how far the robot moves when a wheel turns once
const double DRIVE_GEAR_RATIO = 1.0;    // 1.0 = motor turns the wheel directly

// ---- Turning with the gyro ----
const double GYRO_SCALE      = 1.00;   // fix if the gyro reads wrong (real 87 shown as 90 -> 0.967)
const double TURN_MAX_SPEED  = 34.0;   // fastest turning speed
const double TURN_MIN_SPEED  = 12.0;   // slow speed close to the target
const double TURN_DECEL_GAIN = 2.0;    // how early it slows down
const double TURN_ACCEL_STEP = 3.0;    // gentle start: add at most this much speed each loop
const double KD_TURN         = 0.10;   // extra braking while turning fast
const double TURN_TOL_DEG    = 1.0;    // "close enough" when turning
const double TURN_FIX_TOL_DEG = 1.0;   // only correct again if more wrong than this
const double TURN_NUDGE_SPEED = 16.0;  // speed of a small correction
const int    TURN_NUDGES      = 2;     // at most this many small corrections
const double TURN_LEAD_INIT   = 0.08;  // seconds: stop early because the robot keeps sliding
const double TURN_LEAD_MAX    = 0.25;  // biggest "stop early" time the robot may learn
const int    TURN_REST_MS     = 120;   // rest after a turn, then measure

// ---- General driving ----
const double DRIVE_MAX_SPEED  = 85.0;  // used by the spare tools
const double DRIVE_MIN_SPEED  = 18.0;  // never slower than this until arrived
const double DRIVE_ACCEL_STEP = 4.0;   // gentle start
const int    DRIVE_REST_MS    = 100;   // rest after stopping
const double DRIVE_LEAD_INIT  = 0.06;  // seconds to stop early (straight driving, spare tools)
const double HEAD_TRIM_INIT   = 0.00;  // wheel balance start value (spare tools)

// ---- Get ready ----
const int PULL_MSEC   = 5000;  // pull the shooter back for this long
const int SETTLE_MSEC = 400;   // rest before the arm moves
const int ARM_INIT_MS = 1000;  // push the arm down for this long

// ---- Arm (motor degrees) ----
const double ARM_UP_POS     = 470.0;   // up position for gold bag #1
const double ARM_DOWN_POS   = 0.0;
const double ARM_TOL_DEG    = 10.0;    // "close enough"
const int    ARM_UP_TIMEOUT_MS   = 4000;
const int    ARM_DOWN_TIMEOUT_MS = 6000;
const double ARM_UP_SPEED   = 100.0;

// ---- Shooter (by time) ----
const int RELEASE_MSEC    = 900;   // release = the shot
const int AFTER_SHOT_MSEC = 100;   // short rest
const int RELOAD_MSEC     = 2500;  // pull back again
const int SHOT_OUT_MS     = 200;   // time for the bag to fly out before we drive
const int NEXT_MOVE_AFTER_FIRE_MS = 100;  // small extra wait
const int BAG2_WAIT_MS    = 200;   // stand still so the intake grabs color bag #2
const bool ARM_UP_FOR_SHOOT = true;  // we only shoot with the arm up

// ---- Battery (warning only, it never stops the robot) ----
const int LOW_BATTERY_PCT   = 70;
const int BATTERY_FLASHES   = 3;
const int BATTERY_REPEAT_MS = 10000;

// ---- Gold bags on the tower (L4) ----
const double L4_DRIVE_SPEED  = 80.0;   // normal speed near the tower
const double L4_TOWER_SPEED  = 70.0;   // gentler when carrying a bag to the tower (% of normal)
const int    L4_ARM_HOLD_MS  = 500;    // arm waits at the top so the bag slides off
const int    L4_PICK_WAIT_MS = 300;    // wait so the intake grabs bag #2
const int    L4_3_PICK_WAIT_MS = 600;  // same for bag #3, longer
const double ARM_PRELIFT_DEG = 0;      // lift the arm a bit while driving (0 = off)
const int    L4_FAST_STALL_MS = 150;   // wheels blocked this long = we touched the tower
const double L4_1_FWD_MM     = 140.0;  // bag #1: forward to the tower
const double TOWER_DIST_MM   = 300.0;  // robot centre to tower centre when touching it
const double L4_3_AIM_OFF    = 3.0;    // aim correction bag #3 (+ right, - left)
const double L4_KP           = 2.5;    // steering strength near the tower
const int    L4_PAUSE_MS     = 60;     // short pause between moves
const double ARM_CLEAR_DEG   = 300.0;  // start driving once the arm is below this
const double L4_ARM_UP_POS   = 460.0;  // up position for gold bags #2 and #3
const double L4_2_EXTRA_BACK = 20.0;   // extra backing so we do not hit the tower
const double L4_2_TURN_DEG   = 19.0;   // right turn towards bag #2
const double L4_2_TOWER_DIST = 120.0;  // tower distance used after bag #1
const double L4_2_AIM_OFF    = 0.0;    // aim correction bag #2
const double L4_2_CLEAR_BACK = 20.0;   // extra backing after picking up bag #2
const double L4_2_PUSH_MM    = 40.0;   // drive a bit further so we really touch the tower
const double L4_3_TURN_DEG   = 66.0;   // right turn towards bag #3
const double L4_3_CLEAR_BACK = 40.0;   // extra backing after picking up bag #3
const double L4_3_BACK_MM    = 75.0;   // back up before turning to bag #3
const double L4_3_EXTRA_FWD_PICK = 20.0;  // extra forward to reach bag #3
const double L4_3_PUSH_MM    = 40.0;   // push against the tower
const double BAG1_EXTRA_BACK = 15.0;   // extra backing after bag #3
const int    L4_STALL_MS     = 300;    // wheels blocked this long = stop this move

// ---- Color bags: drive along the wall (wall on the LEFT) ----
const double WALL_LEAN_DEG   = 1.5;    // lean a tiny bit into the wall
const double WALL_GAP_GAIN   = 0.08;   // lean more when we think we are far from the wall
const double WALL_LEAN_MAX   = 3.0;    // never lean more than this
const double WALL_LEAN_STEP  = 0.15;   // change the lean slowly
const double WALL_IN_DEG     = 25.0;   // angle towards the wall when we approach it
const double WALL_IN_END_DEG = 4.0;    // angle left at the end of the approach
const double WALL_IN_SPEED   = 60.0;
const double WALL_IN_STEER   = 20.0;   // most steering while approaching
const double BAG1_LEFT_DEG   = 67.5;   // left turn (drivetrain degrees, real turn is about 2x)
const int    BAG1_LOAD_WAIT_MS = 800;  // wait for the bag to reach the shooter
const double BAG1_FWD_MM     = 150.0;
const double WALL_TRIM_DEG   = 0.0;    // fine tune "parallel to the wall"
const double WALL_SPEED      = 95.0;
const double WALL_STEER_MAX  = 24.0;
const double WALL_ACCEL_STEP = 4.0;
const double WALL_KP         = 4.0;    // fix in proportion to the mistake
const double WALL_KD         = 0.5;    // brake the wobble
const double WALL_KI         = 2.0;    // slowly remove a constant pull from the wall
const double WALL_I_MAX      = 8.0;
const double WALL_IN_KP      = 2.5;
const double BLOCK_TURN_SPEED = 50.0;

// ---- The plan ----
const int STEP_PAUSE_MS      = 250;
const int ARM_UP_SETTLE_MS   = 100;
const int BACK_EXTRA_1_MS    = 500;    // shot 1: keep backing this long before firing
const int BACK_EXTRA_2_MS    = 500;    // shot 2: same
const int SECOND_SHOT_FWD_MS = 300;    // small run forward before shot 2
const double SPAM_FWD_CM     = 55.0;   // repeat part: forward distance
const double SPAM_BACK_CM    = 55.0;   // repeat part: backward distance
const int SPAM_FWD_EXTRA_MS  = 300;
const int SPAM_BACK_EXTRA_MS = 200;
const int SPAM_DELAY_MS      = 80;
const int SPAM_MAX_CYCLES    = 0;      // 0 = repeat forever
const int AUTO_TIME_LIMIT_MS = 0;      // 0 = no limit (a real match is 60000)

// ---- Common ----
const int LOOP_MS       = 10;          // the robot checks itself every 10 ms
const int MOVE_PAUSE_MS = 120;
const double RAD        = 0.01745329;  // degrees x RAD = radians (needed by sin and cos)


// ============================================================================
// PART 2 : MEMORY
// ============================================================================

// ---- Running / stopped ----
bool autoRunning = false;   // the plan is running
bool autoAborted = false;   // F Down was pressed: skip everything that is left

// ---- Direction ----
double targetHeading = 0.0; // the direction we WANT to point
double headingBase = 0.0;   // only changes if a spare tool re-zeroes the gyro

// ---- What the robot learns while turning ----
double turnLead[2] = { TURN_LEAD_INIT, TURN_LEAD_INIT };     // [0] = right, [1] = left
double driveLead[2] = { DRIVE_LEAD_INIT, DRIVE_LEAD_INIT };  // [0] = forward, [1] = backward
double headTrim = HEAD_TRIM_INIT;
double turnPeakOver = 0.0;    // how far the last turn went too far
double lastStopSpeed = 0.0;   // turning speed when we cut the power
double lastStopPlace = 0.0;   // heading when we cut the power
int    turnNudges = TURN_NUDGES;  // 0 near the tower, to save time

// ---- Screen ----
int logRow = 2;
int stepNumber = 0;

// ---- Get ready ----
bool mechanicsDone = false;   // shooter and arm are prepared only once
bool shooterLoaded = false;   // there is no sensor, so we remember it

// ---- Intake, arm, shooter ----
bool intakeWanted = false;
bool armIsUp = false;
int  autoStartMs = 0;
double driveSpeedNow = DRIVE_MAX_SPEED;

// "volatile" = two tasks use this variable at the same time
volatile bool shooterRequest = false;  // "please shoot"
volatile bool shooterBusy = false;     // "I am shooting / reloading"

// ---- Driving along the wall ----
bool wallReverse = false;   // keep backing up while the shooter works
double wallLean = 0.0;      // how much we lean now
double wallGap = 15.0;      // guess: mm between robot and wall
double wallI = 0.0;         // learned steering against wall friction
double wallLastPos = 0.0;
double wallOld[5];          // last 5 headings, to measure turning speed
int    wallIndex = 0;

// ---- Where the robot and the tower are (mm) ----
double robotX = 0.0;
double robotY = 0.0;
double towerX = 0.0;
double towerY = 0.0;
double countedMM = 0.0;     // wheel distance already added to robotX / robotY
double towerDist = TOWER_DIST_MM;

// The same two motors, set up as a drivetrain (used for 3 moves before color bag #1)
drivetrain BlockDrive = drivetrain(Left, Right, 200, 173, 76, mm, 1.0);


// ============================================================================
// PART 3 : SMALL HELPERS
// ============================================================================

// Keep a number between -limit and +limit
double keepInside(double value, double limit) {
  if (value > limit) {
    return limit;
  }
  if (value < -limit) {
    return -limit;
  }
  return value;
}

// +1 for a positive number (or zero), -1 for a negative number
double signOf(double value) {
  if (value >= 0.0) {
    return 1.0;
  }
  return -1.0;
}

// Time since the program started, in milliseconds
int timeNow() {
  return (int)Brain.Timer.time(msec);
}

// Was F Down pressed? Then we must stop.
bool abortNow() {
  if (autoRunning && Controller.ButtonFDown.pressing()) {
    autoAborted = true;
  }
  return autoAborted;
}

// Which way the robot points (degrees, + = right)
double heading() {
  return BrainInertial.rotation(degrees) * GYRO_SCALE;
}

// How many motor degrees make the robot move 1 mm
double degPerMM() {
  return 360.0 * DRIVE_GEAR_RATIO / WHEEL_TRAVEL_MM;
}

// Average of the two wheel positions, in motor degrees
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

// Set both wheel speeds (+ = forward)
void setDrive(double leftSpeed, double rightSpeed) {
  // If one is over 100%, shrink BOTH by the same amount so the path keeps its shape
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

// Wait until the gyro stops changing (the robot is really still)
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

// Write what the robot has learned on screen line 7
void showLearned() {
  Brain.Screen.setCursor(7, 1);
  Brain.Screen.print("L D%.2f/%.2f T%.2f/%.2f b%.3f   ", driveLead[0], driveLead[1], turnLead[0], turnLead[1], headTrim);
}

// Lines 2 to 6 of the screen are used again and again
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

// Pause that can still be stopped with F Down
void pauseMs(int ms) {
  int timePassed = 0;
  while (timePassed < ms && !abortNow()) {
    wait(20, msec);
    timePassed = timePassed + 20;
  }
}

// Show the name of the next action on the screen (great for finding mistakes)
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
// PART 4 : GET READY
// ============================================================================
void zeroHeading() {
  BrainInertial.setRotation(0.0, degrees);
  targetHeading = 0.0;
}

// First settings for the two wheel motors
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

// Wait, and flash the light between two colors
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

// Low battery = 3 red flashes and a message. The program then carries on.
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

// Shooter and arm: get them into their start positions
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

  // Shooter first
  shoot.spin(forward);
  flashWait(PULL_MSEC, purple, black);
  shoot.stop(hold);
  wait(SETTLE_MSEC, msec);
  shooterLoaded = true;
  Brain.Screen.setCursor(2, 1);
  Brain.Screen.print("Shooter pulled back + holding");

  // Then the arm goes down to the bottom. That position is 0.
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

// Returns true only if every check passed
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

  // Set every motor angle to zero
  arm.setPosition(0.0, degrees);
  resetWheels();
  shootMotorA.setPosition(0.0, degrees);
  shootMotorB.setPosition(0.0, degrees);
  intake.setPosition(0.0, degrees);
  Left.setVelocity(0.0, percent);
  Right.setVelocity(0.0, percent);

  // Calibrate the gyro (the robot must not move)
  BrainInertial.calibrate();
  bool lightOn = false;
  int waited = 0;
  while (BrainInertial.isCalibrating() && waited < 200) {   // at most about 50 seconds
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

  // Check the results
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

// Try again until everything is OK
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
// PART 5 : TURNING WITH THE GYRO
// ============================================================================

// One try at turning to "angle". It slows down when it gets close and stops
// a little early, because a moving robot keeps sliding.
void turnPass(double angle, double maxSpeed, int timeoutMs, double lead) {
  double oldHeading[5];               // the last 5 headings
  for (int i = 0; i < 5; i++) {
    oldHeading[i] = heading();
  }
  int index = 0;
  double lastPower = 0.0;
  int timePassed = 0;
  int stuckTime = 0;
  const double direction = signOf(angle - heading());   // +1 right, -1 left

  lastStopSpeed = 0.0;
  lastStopPlace = heading();

  while (timePassed < timeoutMs) {
    if (abortNow()) {
      break;
    }
    double now = heading();
    double mistake = angle - now;

    // turning speed in degrees per second, measured over 50 ms
    double rate = (now - oldHeading[index]) * 1000.0 / (LOOP_MS * 5);
    oldHeading[index] = now;
    index = (index + 1) % 5;                  // % 5 makes it go 0,1,2,3,4,0,1...
    double approach = rate * direction;       // + = turning towards the target

    // Is something blocking the robot?
    if (timePassed > 300 && fabs(rate) < 3.0) {
      stuckTime = stuckTime + LOOP_MS;
    } else {
      stuckTime = 0;
    }
    if (turnNudges == 0 && stuckTime >= 60 && fabs(mistake) < 4.0) {
      break;                                  // close enough near the tower
    }
    if (stuckTime >= 250) {
      break;                                  // blocked: stop pushing
    }

    // How far will it still slide if we stop now?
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

    // Speed: fast when far away, slow when close (square root curve)
    double distanceLeft = fmax(0.0, fabs(mistake) - TURN_TOL_DEG);
    double speed = fmin(maxSpeed, TURN_MIN_SPEED + TURN_DECEL_GAIN * sqrt(distanceLeft));
    if (approach > 0.0) {
      speed = speed - KD_TURN * approach;     // brake a bit if turning fast
    }
    speed = fmax(fmin(TURN_MIN_SPEED, maxSpeed), speed);
    double power = direction * speed;

    // Gentle start
    if (fabs(power) > fabs(lastPower) + TURN_ACCEL_STEP) {
      power = direction * (fabs(lastPower) + TURN_ACCEL_STEP);
    }
    lastPower = power;

    setDrive(power, -power);                  // wheels go opposite ways = turn

    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }
  stopDrive();
}

// Turn to a direction. 0 = start direction, + = right, - = left.
void turnTo(double angle) {
  targetHeading = angle;
  const int startTime = timeNow();

  double firstMistake = angle - heading();
  int side = 0;                                   // 0 = turning right
  if (firstMistake < 0.0) {
    side = 1;                                     // 1 = turning left
  }
  const double direction = signOf(firstMistake);
  turnPeakOver = 0.0;

  int timeLimit = 1200 + (int)(fabs(firstMistake) * 20.0);
  turnPass(angle, TURN_MAX_SPEED, timeLimit, turnLead[side]);
  if (autoAborted) {
    return;
  }

  // turnPass saved these; keep a copy before anything else changes them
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

  // LEARN: how far did the robot slide after we cut the power?
  if (stopSpeed > 15.0) {
    double slid = (heading() - stopPlace) * direction;
    double measured = keepInside(slid / stopSpeed, TURN_LEAD_MAX);
    if (measured < 0.0) {
      measured = 0.0;
    }
    turnLead[side] = 0.4 * turnLead[side] + 0.6 * measured;
  }

  // A few small slow corrections if still wrong
  for (int i = 0; i < turnNudges; i++) {
    if (fabs(angle - heading()) <= TURN_FIX_TOL_DEG) {
      break;
    }
    turnPass(angle, TURN_NUDGE_SPEED, 250, 0.0);
    waitStill(TURN_REST_MS, 300);
  }
  logTurn(angle, angle - heading(), timeNow() - startTime);
}

// Turn right by this many degrees from where we were aiming
void turnRight(double amount) {
  turnTo(targetHeading + fabs(amount));
}


// ============================================================================
// PART 6 : INTAKE, ARM AND SHOOTER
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

// ---- Arm ----
void moveArmTo(double position, double speed, int timeoutMs) {
  arm.setVelocity(speed, percent);
  arm.spinToPosition(position, degrees, false);   // false = do not block here

  int timePassed = 0;
  while (fabs(arm.position(degrees) - position) > ARM_TOL_DEG && timePassed < timeoutMs && !abortNow()) {
    wait(10, msec);
    timePassed = timePassed + 10;
  }
}

// Up and hold (gold bag #1, and before shooting)
void armUp() {
  if (autoAborted) {
    return;
  }
  moveArmTo(ARM_UP_POS, ARM_UP_SPEED, ARM_UP_TIMEOUT_MS);
  arm.stop(hold);
  armIsUp = true;
}

// Up and hold (gold bags #2 and #3)
void armUpL4() {
  if (autoAborted) {
    return;
  }
  arm.setStopping(hold);
  moveArmTo(L4_ARM_UP_POS, 100.0, ARM_UP_TIMEOUT_MS);
  armIsUp = true;
}

// Start going down, but return as soon as the arm is out of the way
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

// Wait until the arm is all the way down
void armDownWait() {
  int timePassed = 0;
  while (arm.position(degrees) > ARM_DOWN_POS + ARM_TOL_DEG && timePassed < 3000 && !abortNow()) {
    wait(10, msec);
    timePassed = timePassed + 10;
  }
}

// Lift a little while driving to the tower (turned off: ARM_PRELIFT_DEG = 0)
void armPreLift() {
  if (autoAborted || ARM_PRELIFT_DEG <= 0.0) {
    return;
  }
  arm.setStopping(hold);
  arm.setVelocity(100.0, percent);
  arm.spinToPosition(ARM_PRELIFT_DEG, degrees, false);
}

// ---- Shooter ----
// This runs as a second TASK, at the same time as the driving.
// So the robot can drive while the shooter reloads.

// Wait, but give up if F Down is pressed
void shooterWait(int ms) {
  int timePassed = 0;
  while (timePassed < ms && !abortNow()) {
    wait(10, msec);
    timePassed = timePassed + 10;
  }
}

int shooterBackground() {
  while (!autoAborted) {
    if (!shooterRequest) {        // nobody asked for a shot yet
      wait(10, msec);
      continue;                   // go back to the top of the loop
    }
    shooterRequest = false;

    // SHOOT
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

    // RELOAD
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
// PART 7 : DRIVING
// ============================================================================

// ---------------- Where am I? (used while driving near the tower) -----------
// Add the distance driven since the last time, in the direction we point now.
void trackPosition() {
  const double drivenMM = wheelPosition() / degPerMM();
  robotX = robotX + (drivenMM - countedMM) * cos(heading() * RAD);
  robotY = robotY + (drivenMM - countedMM) * sin(heading() * RAD);
  countedMM = drivenMM;
}

// Same, then start counting from zero again
void savePosition() {
  trackPosition();
  resetWheels();
  countedMM = 0.0;
}

// ---------------- Straight move near the tower ------------------------------
// distanceMM: + = forward, - = backward. speedPct: 100 = normal.
// It also stops if the wheels are blocked (we reached the tower).
void driveNearTower(double distanceMM, double speedPct) {
  if (autoAborted) {
    return;
  }

  // Which direction to hold: the one we wanted, if we are close to it
  double holdHeading = heading();
  if (fabs(targetHeading - heading()) < 12.0) {
    holdHeading = targetHeading;
  }

  const double direction = signOf(distanceMM);
  const double goal = fabs(distanceMM) * degPerMM();
  savePosition();                            // also resets the wheel counters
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
      break;                                 // arrived
    }

    // Speed up gently, slow down near the end
    double wanted = fmin(L4_DRIVE_SPEED, DRIVE_MIN_SPEED + 3.5 * sqrt(remaining));
    wanted = fmax(DRIVE_MIN_SPEED, scale * wanted);
    power = fmin(power + 8.0 * scale, wanted);

    // Steering with the gyro
    const double steer = keepInside(L4_KP * (holdHeading - heading()), 6.0 + 0.2 * power);
    setDrive(direction * power + steer, direction * power - steer);

    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
    trackPosition();

    // Are we pushing against something?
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
void forwardToTower(double mm_)    { driveNearTower(fabs(mm_), L4_TOWER_SPEED); }  // gentle, keeps the bag in
void backwardNearTower(double mm_) { driveNearTower(-fabs(mm_), 100.0); }

// Turn right by real degrees. Gives back the direction we had before.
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

// Turn back to a direction. If the tower is in the way, back up and try again.
void gyroTurnBackTo(double direction) {
  if (autoAborted) {
    return;
  }
  savePosition();
  turnTo(direction);
  savePosition();
  if (autoAborted || fabs(direction - heading()) < 6.0) {
    return;                                  // it worked
  }
  backwardNearTower(30);
  pauseMs(100);
  if (!autoAborted) {
    turnTo(direction);
  }
  savePosition();
}

// ---------------- Three simple drivetrain moves (before color bag #1) -------
// Wait until the drivetrain has finished, or is stuck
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

// ---------------- Driving along the wall -----------------------------------
// The direction that is parallel to the wall: 90 degrees left of the start
double wallHeading() {
  return -90.0 + WALL_TRIM_DEG - headingBase;
}

// Call this before every move along the wall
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

// One small steering step (every 10 ms). direction +1 forward, -1 backward.
void wallSteer(double direction, double speed) {
  const double now = heading();
  const double position = wheelPosition();
  const double stepMM = (position - wallLastPos) / degPerMM();
  wallLastPos = position;

  // Guess the distance to the wall from how we were pointing
  wallGap = wallGap - stepMM * sin((wallHeading() - now) * RAD);
  wallGap = fmin(30.0, fmax(0.0, wallGap));

  // Lean the leading end a little towards the wall
  const double want = direction * fmin(WALL_LEAN_MAX, WALL_LEAN_DEG + WALL_GAP_GAIN * wallGap);
  wallLean = wallLean + keepInside(want - wallLean, WALL_LEAN_STEP);

  // How fast are we turning?
  const double rate = (now - wallOld[wallIndex]) * 1000.0 / (LOOP_MS * 5);
  wallOld[wallIndex] = now;
  wallIndex = (wallIndex + 1) % 5;

  // PID steering: P = mistake now, I = mistake added up, D = turning speed
  const double mistake = wallHeading() - wallLean - now;
  if (fabs(stepMM) > 0.5 && fabs(mistake) < 6.0) {
    wallI = keepInside(wallI + WALL_KI * mistake * (LOOP_MS / 1000.0), WALL_I_MAX);
  }
  double steer = WALL_KP * mistake - WALL_KD * rate + wallI;
  steer = keepInside(steer, fmin(WALL_STEER_MAX, 4.0 + 0.25 * speed));

  // Steer by slowing ONE side (the motors cannot go faster)
  double leftSpeed = direction * speed + steer;
  double rightSpeed = direction * speed - steer;
  leftSpeed = leftSpeed - direction * fabs(steer);
  rightSpeed = rightSpeed - direction * fabs(steer);
  setDrive(leftSpeed, rightSpeed);
}

// Move along the wall. If distanceMM > 0 we go that far, otherwise for "ms" time.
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
    speed = fmin(speed + WALL_ACCEL_STEP, WALL_SPEED);   // gentle start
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
      break;                                             // blocked
    }
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();
}

void wallForward(double mm_)  { wallMove(1.0, mm_, 0); }
void wallBackward(double mm_) { wallMove(-1.0, mm_, 0); }
void wallForwardTime(int ms)  { wallMove(1.0, 0.0, ms); }

// Turn right, but stop a bit before parallel (nose still towards the wall)
void turnRightToWall() {
  if (autoAborted) {
    return;
  }
  const double aim = wallHeading() - WALL_IN_DEG;
  turnTo(aim);
  if (!autoAborted && fabs(aim - heading()) > 6.0) {
    turnTo(aim);                          // try once more
  }
}

// Drive onto the wall: start at an angle, end almost parallel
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
    const double partLeft = 1.0 - keepInside(position / goal, 1.0);   // 1 at start, 0 at end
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

// ---------------- Shooting -------------------------------------------------
// While we wait for the shooter, keep backing along the wall if asked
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

  // Wait until the shooter is loaded and free
  while ((shooterBusy || !shooterLoaded) && !abortNow()) {
    keepBackingIfNeeded();
    wait(10, msec);
  }
  if (autoAborted) {
    return;
  }

  // Ask the shooter task to fire
  shooterBusy = true;
  intake.stop();
  shooterRequest = true;

  // Give the bag time to fly out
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

// Back along the wall a distance, then a bit longer, and shoot while still moving
void backAndShoot(double distanceCM, int extraMs) {
  if (autoAborted) {
    return;
  }
  wallStart();
  double speed = 0.0;
  const double goal = fabs(distanceCM) * 10.0 * degPerMM();    // 1 cm = 10 mm
  const int timeLimit = 1500 + (int)(fabs(distanceCM) * 60.0);
  int timePassed = 0;

  // Part A: the distance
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
  if (abortNow() || timePassed >= timeLimit) {    // something is wrong: stop
    autoAborted = true;
    stopDrive();
    return;
  }

  // Part B: the extra time
  timePassed = 0;
  while (!abortNow() && timePassed < extraMs) {
    speed = fmin(speed + WALL_ACCEL_STEP, WALL_SPEED);
    wallSteer(-1.0, speed);
    wait(LOOP_MS, msec);
    timePassed = timePassed + LOOP_MS;
  }

  // Part C: shoot while still backing
  wallReverse = true;
  if (!autoAborted) {
    shootAndReload();
  }
  wallReverse = false;
  stopDrive();
  targetHeading = heading();
}


// ============================================================================
// PART 8 : REMEMBERING WHERE THE TOWER IS
// ============================================================================
// When the robot touches the tower we save its spot. Later we can aim at it.

void rememberTower(double distanceMM) {
  savePosition();
  towerDist = distanceMM;
  towerX = robotX + distanceMM * cos(heading() * RAD);
  towerY = robotY + distanceMM * sin(heading() * RAD);
}

// Which direction is the tower? (atan2 gives the angle to a point)
double towerHeading() {
  return atan2(towerY - robotY, towerX - robotX) / RAD;
}

// How many mm until we touch it? (Pythagoras: a*a + b*b = c*c)
double towerGap() {
  const double dx = towerX - robotX;
  const double dy = towerY - robotY;
  return sqrt(dx * dx + dy * dy) - towerDist;
}


// ============================================================================
// PART 9 : THE PLAN   <-- the whole route, step by step
// ============================================================================

// ---- Gold bag #1: it starts on the robot ----
void placeGoldBag1() {
  stepPause("P1 fwd 10cm", 0);
  forwardNearTower(92);
  pauseMs(L4_PAUSE_MS);

  turnNudges = 0;                          // no slow corrections: save time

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

// ---- Gold bag #2 ----
void placeGoldBag2() {
  rememberTower(L4_2_TOWER_DIST);          // we are touching the tower now

  stepPause("L4#1 arm DOWN", L4_PAUSE_MS);
  armDownStart();

  stepPause("L4#2 back 30+", 0);
  backwardNearTower(30 + L4_2_EXTRA_BACK);
  if (!autoAborted) {
    intakeOn();                            // first time the intake runs
  }
  pauseMs(L4_PAUSE_MS);

  stepPause("L4#2 RIGHT gyro", 0);
  const double towerSideHeading = gyroTurnRight(L4_2_TURN_DEG);
  armDownWait();

  stepPause("L4#2 fwd 120+ pick", 0);      // drive into the bag
  forwardNearTower(120 + L4_2_EXTRA_BACK);
  pauseMs(L4_PICK_WAIT_MS);

  stepPause("L4#2 back 130+", 0);
  backwardNearTower(130 + L4_2_EXTRA_BACK + L4_2_CLEAR_BACK);
  pauseMs(L4_PAUSE_MS);

  // Aim at the tower, but never more than 20 degrees from the old direction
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
  pauseMs(L4_ARM_HOLD_MS);                 // let the bag slide off

  stepPause("L4#2 arm DOWN", 0);
  armDownStart();
}

// ---- Gold bag #3 ----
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

// ---- Go to the wall and collect color bag #1 (the arm stays UP) ----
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
  turnNudges = TURN_NUDGES;                // corrections back on
}

// ---- Shoot color bag #1, then collect and shoot color bag #2 ----
void shootColorBags1and2() {
  stepPause("P2 extra back+fire1", 0);
  backAndShoot(0, BACK_EXTRA_1_MS);

  stepPause("P2 fwd 40cm", 0);
  wallForward(400);                        // pick up color bag #2
  stepPause("P2 wait bag 2", BAG2_WAIT_MS);

  stepPause("P2 fwd 300 before #2", 0);    // a little extra run-up
  wallForwardTime(SECOND_SHOT_FWD_MS);

  stepPause("P2 back40 + fire2", 0);
  backAndShoot(40, BACK_EXTRA_2_MS);
}

// ---- Keep collecting and shooting until stopped ----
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
  // ---- set up the memory ----
  autoRunning = true;
  autoAborted = false;
  autoStartMs = timeNow();
  shooterRequest = false;
  shooterBusy = false;
  task shooterThread(shooterBackground);   // start the shooter task
  TouchLED10.setColor(red);
  Brain.Screen.clearScreen();
  logRow = 2;
  stepNumber = 0;
  zeroHeading();
  headingBase = 0.0;
  driveSpeedNow = DRIVE_MAX_SPEED;
  intakeOff();                             // off until gold bag #1 is placed

  // ---- THE ROUTE ----
  placeGoldBag1();
  placeGoldBag2();
  placeGoldBag3();
  collectColorBag1();
  shootColorBags1and2();
  repeatShooting();

  // ---- finished (or stopped) ----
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

  // Flash forever: red = stopped, purple = done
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
// PART 10 : THE PROGRAM STARTS HERE
// ============================================================================
int main() {
  vexcodeInit();
  TouchLED10.setColor(purple);
  initDrive();
  batteryWarn(purple);
  startupUntilReady();          // ends with a GREEN light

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
  while (TouchLED10.pressing()) {   // start when the hand lifts off
    wait(20, msec);
  }
  autoRoutine();
  return 0;
}


// ============================================================================
// PART 11 : SPARE TOOLS  -  NOT USED BY THE ROUTE (you can skip this part)
// Older or extra ways of moving, kept so no code is lost. main() never calls them.
// ============================================================================

// ---- extra settings for the spare tools ----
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

// ---- Straight driving with a learned "stop early" time ----
// One try. It saves the speed and place where it stopped.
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

// ---- Timed move. holdHeading = true: the gyro keeps it straight ----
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

// ---- Curved move until the wheels have travelled "cm" ----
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

// ---- Distance move with fixed wheel speeds, no gyro. cm < 0 = backward ----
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

// ---- Curve until the gyro has turned "amount" degrees (- left, + right) ----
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

// ---- Zero the gyro again (and optionally recalibrate) ----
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
